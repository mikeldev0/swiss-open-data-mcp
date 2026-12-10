import { z } from 'zod';
import type { Api } from '../http';
import { coords, resultLimit } from '../schema';
import { operation, type SourceOperations } from './operation';

const basel = 'https://data.bs.ch/api/explore/v2.1/catalog/datasets';
const coverage = 'Basel-Stadt only (Basel, Riehen, Bettingen)';
const radius = z.number().int().min(100).max(5000).default(1000);

interface Point {
  lat: number;
  lon: number;
}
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

/** Great-circle distance in metres. */
function metresBetween(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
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
        citation: 'https://data.stadt-zuerich.ch/dataset/geo_zueri_wc',
      },
      {
        ...coords,
        radius_m: radius,
        accessible_only: z.boolean().default(true),
        limit: resultLimit,
      },
      async (api, { latitude, longitude, radius_m, accessible_only, limit }) => {
        // The city publishes about 140 toilets, so distance is computed here.
        const { features } = await api<{ features: ZurichToilet[] }>(zurichWc, {
          SERVICE: 'WFS',
          VERSION: '1.1.0',
          REQUEST: 'GetFeature',
          TYPENAME: zurichLayers[accessible_only ? 'accessible' : 'all'],
          OUTPUTFORMAT: 'GeoJSON',
          SRSNAME: 'EPSG:4326',
        });
        const here = { lat: latitude, lon: longitude };
        return features
          .map(
            ({
              geometry: {
                coordinates: [lon, lat],
              },
              properties: p,
            }) => ({
              name: p.name,
              address: p.adresse,
              wheelchair_accessible: !p.kategorie.includes('nicht rollstuhlgängig'),
              kind: p.kategorie,
              fee: p.gebuehren,
              opening_hours: p.oeffnungsz,
              latitude: lat,
              longitude: lon,
              distance_m: Math.round(metresBetween(here, { lat, lon })),
            }),
          )
          .filter((t) => t.distance_m <= radius_m)
          .toSorted((a, b) => a.distance_m - b.distance_m)
          .slice(0, limit);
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
      {
        ...coords,
        radius_m: radius,
        accessible_only: z.boolean().default(true),
        limit: resultLimit,
      },
      async (api, { accessible_only, ...near }) =>
        (
          await nearby<Toilet>(
            api,
            '100031',
            near,
            accessible_only ? "typ = 'rollstuhlgängig'" : "typ != 'Dusche'",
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
