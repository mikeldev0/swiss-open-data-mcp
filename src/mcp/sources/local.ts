import { metresBetween, type Point } from '@/mcp/sources/distance';
import { z } from 'zod';
import { ProviderBodyError, ProviderHttpError, SourceUnavailableError, type Api } from '@/mcp/http';
import { coords, resultLimit } from '@/mcp/schema';
import { operation, type SourceOperations } from '@/mcp/sources/operation';

const basel = 'https://data.bs.ch/api/explore/v2.1/catalog/datasets';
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

/**
 * Records of one Basel dataset within `radius_m` of a point, nearest first. The filter is built
 * only from validated numbers and fixed field names, never from free text.
 */
async function nearby<Row extends Nearby>(
  api: Api,
  dataset: string,
  near: { latitude: number; longitude: number; radius_m: number; limit: number },
  filter: string,
): Promise<Row[]> {
  const point = `geom'POINT(${near.longitude} ${near.latitude})'`;
  const { results } = await api<{ results: Row[] }>(`${basel}/${dataset}/records`, {
    where: `within_distance(geo_point_2d, ${point}, ${near.radius_m}m) and ${filter}`,
    order_by: `distance(geo_point_2d, ${point})`,
    select: `*, distance(geo_point_2d, ${point}) as distance_m`,
    limit: near.limit,
  });
  // Some places carry two identical signs; keep one per position.
  const seen = new Set<string>();
  return results.filter(({ geo_point_2d: p }) => {
    const key = `${p.lat.toFixed(5)},${p.lon.toFixed(5)}`;
    return !seen.has(key) && Boolean(seen.add(key));
  });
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
const zurichWc = 'https://www.ogd.stadt-zuerich.ch/wfs/geoportal/Zueri_WC';
// Layers split toilets by kind and wheelchair access (from the service's GetCapabilities).
const zurichLayers = {
  accessible: 'poi_zueriwc_rs_view,poi_zueriwc_mobil_rs_view',
  all: 'poi_zueriwc_view,poi_zueriwc_rs_view,poi_zueriwc_mobil_view,poi_zueriwc_mobil_rs_view',
};
interface ZurichToilet {
  geometry: { coordinates: [number, number] };
  properties: {
    name: string;
    adresse: string | null;
    kategorie: string;
    gebuehren: string | null;
    oeffnungsz: string | null;
  };
}

type ZurichFailure = 'timeout' | 'network' | 'invalid_data';

function zurichUnavailable(reason: ZurichFailure) {
  return new SourceUnavailableError(
    `Zürich toilet data unavailable (${reason}).`,
    zurichToiletSource,
  );
}

function zurichProviderFailure(error: unknown) {
  if (error instanceof ProviderHttpError)
    return new SourceUnavailableError(`Provider HTTP ${error.status}.`, zurichToiletSource);
  if (error instanceof ProviderBodyError && error.kind === 'too_large')
    return new SourceUnavailableError('Provider response exceeds size limit.', zurichToiletSource);
  if (error instanceof SyntaxError || error instanceof ProviderBodyError)
    return zurichUnavailable('invalid_data');
  // An untyped workerd fetch or stream failure is not proof of a deadline.
  if (error instanceof Error && error.name === 'TimeoutError') return zurichUnavailable('timeout');
  return zurichUnavailable('network');
}

function nearbyZurichToilets(
  { features }: { features: ZurichToilet[] },
  here: Point,
  radiusM: number,
  limit: number,
) {
  return features
    .map((toilet) => {
      const [lon, lat] = toilet.geometry.coordinates;
      const geo_point_2d = { lat, lon };
      return { toilet, geo_point_2d, distance_m: metresBetween(here, geo_point_2d) };
    })
    .filter((near) => near.distance_m <= radiusM)
    .toSorted((a, b) => a.distance_m - b.distance_m)
    .slice(0, limit)
    .map(({ toilet: { properties: p }, ...near }) => ({
      name: p.name,
      address: p.adresse,
      wheelchair_accessible: !p.kategorie.includes('nicht rollstuhlgängig'),
      type: p.kategorie,
      fee: p.gebuehren,
      opening_hours: p.oeffnungsz,
      ...place(near),
    }));
}

export const local: Record<string, SourceOperations> = {
  zurich: {
    toilets_nearby: operation(
      {
        tool: 'swiss_zurich_toilets',
        description:
          'Find public toilets near a point in Zürich city, wheelchair-accessible by default.',
        coverage: 'City of Zürich only',
        freshness: 'published',
        citation: zurichToiletSource,
      },
      toiletInput,
      async (api, { latitude, longitude, radius_m, accessible_only, limit }) => {
        // The city publishes about 140 toilets, so distance is computed here.
        const response = await api<{ features: ZurichToilet[] }>(zurichWc, {
          SERVICE: 'WFS',
          VERSION: '1.1.0',
          REQUEST: 'GetFeature',
          TYPENAME: zurichLayers[accessible_only ? 'accessible' : 'all'],
          OUTPUTFORMAT: 'GeoJSON',
          SRSNAME: 'EPSG:4326',
        }).catch((error: unknown) => {
          throw zurichProviderFailure(error);
        });
        try {
          return nearbyZurichToilets(response, { lat: latitude, lon: longitude }, radius_m, limit);
        } catch (error) {
          if (error instanceof TypeError) throw zurichUnavailable('invalid_data');
          throw error;
        }
      },
    ),
  },
  basel: {
    toilets_nearby: operation(
      {
        tool: 'swiss_basel_toilets',
        description: 'Find public toilets near a point in Basel, wheelchair-accessible by default.',
        coverage,
        freshness: 'published',
        citation: 'https://data.bs.ch/explore/dataset/100031/',
      },
      { ...toiletInput, eurokey_only: z.boolean().default(false) },
      async (api, { accessible_only, eurokey_only, ...near }) =>
        (
          await nearby<Toilet>(
            api,
            '100031',
            near,
            (accessible_only ? "typ = 'rollstuhlgängig'" : "typ != 'Dusche'") +
              (eurokey_only ? ' and eurokey = true' : ''),
          )
        ).map((t) => ({
          name: t.bezeichnung,
          wheelchair_accessible: t.typ === 'rollstuhlgängig',
          type: t.typ,
          status: t.status,
          fee: t.gebuehr,
          eurokey: t.eurokey,
          ...place(t),
        })),
    ),
    dog_areas: operation(
      {
        tool: 'swiss_basel_dog_areas',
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
      async (api, { rule, ...near }) =>
        (await nearby<DogSign>(api, '100023', near, dogRules[rule])).map((d) => ({
          rule: d.hs_beschreibung,
          period: d.hs_beschraenkung,
          note: d.hs_bemerkung,
          ...place(d),
        })),
    ),
  },
};
