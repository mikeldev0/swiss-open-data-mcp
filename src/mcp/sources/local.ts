import { baselDatasetApi } from '@/constants/providers';
import { baselLive } from '@/mcp/sources/basel-live';
import { metresBetween, type Point } from '@/mcp/sources/distance';
import { z } from 'zod';
import { zurichFeed, type ZurichToilet } from '@/mcp/sources/zurich-wc';
import { CachedData } from '@/mcp/result';
import {
  isProviderTimeout,
  ProviderBodyError,
  ProviderHttpError,
  SourceUnavailableError,
  type Api,
} from '@/mcp/http';
import { coords, resultLimit } from '@/mcp/schema';
import { operation, type SourceOperations } from '@/mcp/sources/operation';

const coverage = 'Basel-Stadt only (Basel, Riehen, Bettingen)';
const radius = z.number().int().min(100).max(5000).default(1000);
const toiletInput = {
  ...coords,
  radius_m: radius,
  accessible_only: z.boolean().default(true),
  limit: resultLimit,
};

interface Nearby {
  geo_point_2d: Point;
  distance_m: number;
}

/** The most records Opendatasoft returns in one page. */
const nearbyPageSize = 100;

/**
 * Records of one Basel dataset within `radius_m` of a point, nearest first. The filter is built
 * only from validated numbers and fixed field names, never from free text.
 */
async function nearby<Row extends Nearby>(
  api: Api,
  dataset: string,
  near: { latitude: number; longitude: number; radius_m: number; limit: number },
  filter: string,
): Promise<{ rows: Row[]; total: number | null }> {
  const point = `geom'POINT(${near.longitude} ${near.latitude})'`;
  const { results, total_count } = await api<{ results: Row[]; total_count?: number }>(
    `${baselDatasetApi}/${dataset}/records`,
    {
      where: `within_distance(geo_point_2d, ${point}, ${near.radius_m}m) and ${filter}`,
      order_by: `distance(geo_point_2d, ${point})`,
      select: `*, distance(geo_point_2d, ${point}) as distance_m`,
      limit: nearbyPageSize,
    },
  );
  // Some places carry two identical signs; keep one per position.
  const seen = new Set<string>();
  const places = results.filter(({ geo_point_2d: p }) => {
    const key = `${p.lat.toFixed(5)},${p.lon.toFixed(5)}`;
    return !seen.has(key) && Boolean(seen.add(key));
  });
  // The total counts places, so it is only known when every matching record was fetched.
  const complete =
    total_count === undefined ? results.length < nearbyPageSize : total_count <= results.length;
  return { rows: places.slice(0, near.limit), total: complete ? places.length : null };
}

const place = ({ geo_point_2d: p, distance_m }: Nearby) => ({
  latitude: p.lat,
  longitude: p.lon,
  distance_m: Math.round(distance_m),
});

interface Toilet extends Nearby {
  bezeichnung: string;
  typ: string;
  status: string;
  gebuehr: string;
  eurokey: boolean;
}
interface DogSign extends Nearby {
  hs_beschreibung: string;
  hs_beschraenkung: string | null;
  hs_bemerkung: string | null;
}

const dogRules = {
  off_leash: "hs_beschreibung like '%Freilauf%'",
  leash_required: "hs_beschreibung = 'Leinenpflicht'",
  dogs_banned: "hs_beschreibung = 'Hundeverbot'",
};
type DogRule = keyof typeof dogRules;

const zurichToiletSource = 'https://data.stadt-zuerich.ch/dataset/geo_zueri_wc';
type ZurichFailure = 'timeout' | 'network' | 'invalid_data';

function zurichUnavailable(reason: ZurichFailure) {
  return new SourceUnavailableError(
    `Zürich toilet data unavailable (${reason}).`,
    zurichToiletSource,
  );
}

async function readZurichFeed(api: Api, accessibleOnly: boolean) {
  try {
    return await zurichFeed(api, accessibleOnly);
  } catch (error) {
    if (error instanceof ProviderHttpError)
      throw new SourceUnavailableError(`Provider HTTP ${error.status}.`, zurichToiletSource);
    if (error instanceof ProviderBodyError && error.kind === 'too_large')
      throw new SourceUnavailableError('Provider response exceeds size limit.', zurichToiletSource);
    if (
      error instanceof SyntaxError ||
      error instanceof ProviderBodyError ||
      error instanceof z.ZodError
    )
      throw zurichUnavailable('invalid_data');
    // An untyped workerd fetch or stream failure is not proof of a deadline.
    if (isProviderTimeout(error)) throw zurichUnavailable('timeout');
    throw zurichUnavailable('network');
  }
}

function nearbyZurichToilets(
  { features }: { features: ZurichToilet[] },
  here: Point,
  radiusM: number,
  limit: number,
) {
  const matching = features
    .map((toilet) => {
      const [lon, lat] = toilet.geometry.coordinates;
      const geo_point_2d = { lat, lon };
      return { toilet, geo_point_2d, distance_m: metresBetween(here, geo_point_2d) };
    })
    .filter((near) => near.distance_m <= radiusM)
    .toSorted((a, b) => a.distance_m - b.distance_m);
  const toilets = matching.slice(0, limit).map(({ toilet: { properties: p }, ...near }) => ({
    name: p.name,
    address: p.adresse,
    wheelchair_accessible: !p.kategorie.includes('nicht rollstuhlgängig'),
    type: p.kategorie,
    fee: p.gebuehren,
    opening_hours: p.oeffnungsz,
    ...place(near),
  }));
  return { total_matching_records: matching.length, returned: toilets.length, toilets };
}

export const zurichOperations = {
  toilets_nearby: operation(
    {
      tool: 'swiss_zurich_toilets',
      example: { latitude: 47.378177, longitude: 8.540192, radius_m: 1000, limit: 2 },
      description:
        'Find public toilets near a point in Zürich city, wheelchair-accessible by default.',
      coverage: 'City of Zürich only',
      freshness: 'published',
      citation: zurichToiletSource,
    },
    toiletInput,
    async (api, { latitude, longitude, radius_m, accessible_only, limit }) => {
      const { feed, fetchedAt, stale } = await readZurichFeed(api, accessible_only);
      const rows = nearbyZurichToilets(feed, { lat: latitude, lon: longitude }, radius_m, limit);
      if (fetchedAt === undefined) return rows;
      const warning = stale
        ? 'City feed temporarily unavailable. These cached listings are not current. Check the city map: https://www.stadt-zuerich.ch/zueriwc'
        : undefined;
      return new CachedData(rows, fetchedAt, warning);
    },
  ),
} satisfies SourceOperations;

export const baselOperations = {
  toilets_nearby: operation(
    {
      tool: 'swiss_basel_toilets',
      example: { latitude: 47.5547, longitude: 7.5903, radius_m: 1500, limit: 2 },
      description:
        'Find public toilets near a point in Basel, wheelchair-accessible by default, with the total number matching the filters.',
      coverage,
      freshness: 'published',
      citation: 'https://data.bs.ch/explore/dataset/100031/',
      attribution:
        'Geodaten Kanton Basel-Stadt, Tiefbauamt, Sanitäre Anlagen (CC BY 4.0: https://creativecommons.org/licenses/by/4.0/). Filtered places and renamed fields.',
    },
    { ...toiletInput, eurokey_only: z.boolean().default(false) },
    async (api, { accessible_only, eurokey_only, ...near }) => {
      const { rows, total } = await nearby<Toilet>(
        api,
        '100031',
        near,
        (accessible_only ? "typ = 'rollstuhlgängig'" : "typ != 'Dusche'") +
          (eurokey_only ? ' and eurokey = true' : ''),
      );
      const toilets = rows.map((t) => ({
        name: t.bezeichnung,
        wheelchair_accessible: t.typ === 'rollstuhlgängig',
        type: t.typ,
        status: t.status,
        fee: t.gebuehr,
        eurokey: t.eurokey,
        ...place(t),
      }));
      return { total_matching_records: total, returned: toilets.length, toilets };
    },
  ),
  dog_areas: operation(
    {
      tool: 'swiss_basel_dog_areas',
      example: {
        latitude: 47.5547,
        longitude: 7.5903,
        radius_m: 3000,
        rule: 'off_leash',
        limit: 2,
      },
      description:
        'Find signed dog areas near a point in Basel: off-leash areas, leash zones or bans.',
      coverage,
      freshness: 'published',
      citation: 'https://data.bs.ch/explore/dataset/100023/',
      attribution:
        'Geodaten Kanton Basel-Stadt, Kantonales Veterinäramt, Hundesignalisation: Orte mit Leinenpflicht oder Hundeverbot (CC BY 4.0: https://creativecommons.org/licenses/by/4.0/). Filtered sign locations and renamed fields.',
    },
    {
      ...coords,
      radius_m: radius,
      rule: z.enum(Object.keys(dogRules) as [DogRule, ...DogRule[]]).default('off_leash'),
      limit: resultLimit,
    },
    async (api, { rule, ...near }) => {
      const { rows, total } = await nearby<DogSign>(api, '100023', near, dogRules[rule]);
      const dog_areas = rows.map((d) => ({
        rule: d.hs_beschreibung,
        period: d.hs_beschraenkung,
        note: d.hs_bemerkung,
        ...place(d),
      }));
      return { total_matching_records: total, returned: dog_areas.length, dog_areas };
    },
  ),
  ...baselLive,
} satisfies SourceOperations;
