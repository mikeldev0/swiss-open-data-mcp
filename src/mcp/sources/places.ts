import { z } from 'zod';
import { stripTags } from '@/lib/text';
import { geoAdmin } from '@/mcp/geo';
import { InputError } from '@/mcp/http';
import { coords, resultLimit, term } from '@/mcp/schema';
import { pointLayerOperation } from '@/mcp/sources/point-layer';
import { operation, type SourceOperations } from '@/mcp/sources/operation';

const origins = {
  localities: 'gg25',
  addresses: 'address',
  postal_codes: 'zipcode',
  place_names: 'gazetteer',
  districts: 'district',
  cantons: 'kantone',
} as const;
const lv95East = z.number().min(2_385_000).max(2_935_000);
const lv95North = z.number().min(974_000).max(1_404_000);
const searchBounds = z
  .tuple([lv95East, lv95North, lv95East, lv95North])
  .refine(([w, s, e, n]) => w < e && s < n, 'Use west,south,east,north in Swiss LV95 metres.');
const bounds = z
  .tuple([coords.longitude, coords.latitude, coords.longitude, coords.latitude])
  .refine(
    ([w, s, e, n]) => w < e && s < n,
    'Use west,south,east,north in Swiss WGS84 coordinates.',
  );

interface Locality {
  postalCode: string;
  name: string;
}
interface SearchHit {
  attrs: { label?: string; lat: number; lon: number; detail: string };
}
interface GazetteerHit {
  attrs: { label: string; objectclass: string; lat: number; lon: number };
}

export const places: Record<string, SourceOperations> = {
  openplz: {
    localities: operation(
      {
        tool: 'swiss_postal_codes',
        description: 'Find Swiss localities by postcode and/or name.',
        coverage: 'Switzerland',
        freshness: 'published',
      },
      {
        postcode: z
          .string()
          .regex(/^\d{4}$/)
          .optional(),
        locality: term.optional(),
        page: z.number().int().min(1).max(1000).optional(),
        limit: resultLimit,
      },
      async (api, { postcode, locality, page, limit }) => {
        if (!postcode && !locality) throw new InputError('Enter a postcode or locality.');
        const localities = await api<Locality[]>('https://openplzapi.org/ch/Localities', {
          postalCode: postcode,
          name: locality,
          pageSize: limit,
          page,
        });
        return localities.slice(0, limit);
      },
    ),
  },
  'geo-admin': {
    search: operation(
      {
        tool: 'swiss_geo_search',
        description:
          'Search Swiss localities and addresses on the federal geoportal, without personal lookups.',
        coverage: 'Switzerland',
        freshness: 'published',
      },
      {
        query: term,
        kind: z
          .enum(Object.keys(origins) as [keyof typeof origins, ...(keyof typeof origins)[]])
          .default('localities'),
        language: z
          .enum(['de', 'fr', 'it', 'rm', 'en'])
          .optional()
          .describe('Language for label descriptors; official place names are not translated.'),
        bbox_lv95: searchBounds.optional(),
        limit: resultLimit,
      },
      async (api, { query, kind, limit, language, bbox_lv95 }) => {
        const { results } = await api<{ results: SearchHit[] }>(`${geoAdmin}/ech/SearchServer`, {
          type: 'locations',
          searchText: query,
          origins: origins[kind],
          lang: language,
          bbox: bbox_lv95?.join(','),
          sr: bbox_lv95 ? 2056 : undefined,
          limit,
        });
        return results.map(({ attrs: a }) => ({
          label: a.label && stripTags(a.label),
          latitude: a.lat,
          longitude: a.lon,
          detail: a.detail,
        }));
      },
    ),
    elevation: operation(
      {
        tool: 'swiss_elevation',
        description:
          'Get ground elevation in metres at Swiss LV95 (EPSG:2056) coordinates from the federal geoportal.',
        coverage: 'Switzerland',
        freshness: 'published',
        citation: 'https://docs.geo.admin.ch/access-data/get-point-height.html',
      },
      {
        easting: lv95East,
        northing: lv95North,
      },
      async (api, { easting, northing }) =>
        api<{ height: string }>(`${geoAdmin}/height`, { easting, northing, sr: 2056 }),
    ),
  },
  ortsnamen: {
    search: operation(
      {
        tool: 'swiss_place_names',
        description:
          'Find Swiss place names, including hamlets, fields and landmarks (swisstopo gazetteer).',
        coverage: 'Switzerland',
        freshness: 'published',
      },
      { query: term, limit: resultLimit },
      async (api, { query, limit }) =>
        (
          await api<{ results: GazetteerHit[] }>(`${geoAdmin}/ech/SearchServer`, {
            type: 'locations',
            origins: 'gazetteer',
            searchText: query,
            limit,
          })
        ).results.map(({ attrs: a }) => ({
          label: stripTags(a.label),
          kind: a.objectclass,
          latitude: a.lat,
          longitude: a.lon,
        })),
    ),
  },
  'geo-layers': {
    trail_closures: operation(
      {
        tool: 'swiss_trail_closures',
        description:
          'Find published hiking trail closures and diversions intersecting a Swiss map area.',
        coverage: 'Switzerland, reported hiking trail notices only',
        freshness: 'published',
        citation:
          'https://opendata.swiss/de/dataset/sperrungen-umleitungen-wanderwege-und-wanderland',
      },
      {
        bbox: bounds.refine(
          ([w, s, e, n]) => e - w <= 0.5 && n - s <= 0.5,
          'Search an area no larger than half a degree per side.',
        ),
        language: z.enum(['de', 'fr', 'it', 'en']).default('en'),
        limit: resultLimit,
      },
      async (api, { bbox, language, limit }) => {
        const { results } = await api<{
          results: { featureId: string | number; attributes: Record<string, string | null> }[];
        }>(`${geoAdmin}/ech/MapServer/identify`, {
          geometry: bbox.join(','),
          geometryType: 'esriGeometryEnvelope',
          layers: 'all:ch.astra.wanderland-sperrungen_umleitungen',
          sr: 4326,
          tolerance: 0,
          returnGeometry: false,
          limit,
        });
        return {
          notice: 'Coverage is incomplete. An absent notice does not mean a trail is open or safe.',
          notices: results.slice(0, limit).map(({ featureId, attributes: a }) => ({
            id: featureId,
            type: a.sperrungen_type,
            title: a[`title_${language}`],
            reason: a[`reason_${language}`],
            period: a[`duration_${language}`],
            details: a[`abstract_${language}`],
          })),
        };
      },
    ),
    at_point: pointLayerOperation,
  },
};
