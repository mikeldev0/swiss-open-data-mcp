import { z } from 'zod';
import { stripTags } from '../../lib/text';
import { geoAdmin } from '../geo';
import { InputError } from '../http';
import { coords, resultLimit, term } from '../schema';
import { operation, type SourceOperations } from './operation';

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

/** geo.admin labels pack DE##FR##IT##EN##RM; keep the English one. */
const english = (text: string) => text.split('##')[3] ?? text;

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

/** A map layer: its geo.admin id and a validated, compact view of its attributes. */
function mapLayer<Schema extends z.ZodType>(
  id: string,
  attributes: Schema,
  pick: (a: z.output<Schema>) => object,
) {
  return { id, read: (raw: unknown) => pick(attributes.parse(raw)) };
}

const layers = {
  radon: mapLayer('ch.bag.radonkarte', z.object({ probability_prozent: z.number() }), (a) => ({
    radon_probability_percent: a.probability_prozent,
  })),
  solar_roof: mapLayer(
    'ch.bfe.solarenergie-eignung-daecher',
    z.object({
      klasse_text: z.string(),
      flaeche: z.number(),
      stromertrag: z.number(),
      ausrichtung: z.number(),
      neigung: z.number(),
    }),
    (a) => ({
      suitability: english(a.klasse_text),
      roof_area_m2: Math.round(a.flaeche),
      electricity_kwh_per_year: a.stromertrag,
      orientation_deg: a.ausrichtung,
      tilt_deg: a.neigung,
    }),
  ),
  building_zone: mapLayer(
    'ch.are.bauzonen',
    z.object({ name: z.string(), kt_kz: z.string(), ch_bez_d: z.string(), ch_bez_f: z.string() }),
    (a) => ({ municipality: a.name, canton: a.kt_kz, zone_de: a.ch_bez_d, zone_fr: a.ch_bez_f }),
  ),
};
type Layer = keyof typeof layers;
const layerNames = Object.keys(layers) as [Layer, ...Layer[]];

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
    at_point: operation(
      {
        tool: 'swiss_map_layer_at_point',
        description:
          'Read a federal map layer at a point: radon probability, solar roof suitability or building zone.',
        coverage: 'Switzerland',
        freshness: 'estimated',
      },
      { layer: z.enum(layerNames), ...coords },
      async (api, { layer, latitude, longitude }) => {
        const d = 0.002;
        const { results } = await api<{ results: { attributes: unknown }[] }>(
          `${geoAdmin}/ech/MapServer/identify`,
          {
            geometry: `${longitude},${latitude}`,
            geometryType: 'esriGeometryPoint',
            layers: `all:${layers[layer].id}`,
            sr: 4326,
            tolerance: 5,
            mapExtent: [longitude - d, latitude - d, longitude + d, latitude + d].join(','),
            imageDisplay: '200,200,96',
            returnGeometry: false,
            limit: 3,
          },
        );
        // Attributes are validated per layer, so a renamed provider field fails loudly.
        return results.map((r) => layers[layer].read(r.attributes));
      },
    ),
  },
};
