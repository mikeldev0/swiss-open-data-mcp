import { z } from 'zod';
import { stripTags } from '../../lib/text';
import { geoAdmin } from '../geo';
import { coords, resultLimit, term } from '../schema';
import { operation, type SourceOperations } from './operation';

/** geo.admin labels pack DE##FR##IT##EN##RM; keep the English one. */
const english = (text: string) => text.split('##')[3] ?? text;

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
  ortsnamen: {
    search: operation(
      'Find Swiss place names, including hamlets, fields and landmarks (swisstopo gazetteer).',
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
    at_point: operation(
      'Read a federal map layer at a point: radon probability, solar roof suitability or building zone.',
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
