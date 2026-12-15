import { z } from 'zod';
import { geoAdmin } from '@/mcp/geo';
import { coords } from '@/mcp/schema';
import { operation } from '@/mcp/sources/operation';

/** geo.admin labels pack DE##FR##IT##EN##RM; keep the English one. */
const english = (text: string) => text.split('##')[3] ?? text;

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

// Keep the layer allowlist server-side: never pass through an arbitrary technical ID or filter.
export const pointLayerOperation = operation(
  {
    tool: 'swiss_map_layer_at_point',
    description:
      'Read a federal map layer at a point: radon probability, solar roof suitability or building zone.',
    coverage: 'Switzerland',
    freshness: 'estimated',
  },
  { layer: z.enum(layerNames), ...coords },
  async (api, { layer, latitude, longitude }) => {
    const halfExtent = 0.002;
    const selected = layers[layer];
    const { results } = await api<{ results: { attributes: unknown }[] }>(
      `${geoAdmin}/ech/MapServer/identify`,
      {
        geometry: `${longitude},${latitude}`,
        geometryType: 'esriGeometryPoint',
        layers: `all:${selected.id}`,
        sr: 4326,
        tolerance: 0,
        mapExtent: [
          longitude - halfExtent,
          latitude - halfExtent,
          longitude + halfExtent,
          latitude + halfExtent,
        ].join(','),
        imageDisplay: '200,200,96',
        returnGeometry: false,
        limit: 3,
      },
    );
    // Attributes are validated per layer, so a renamed provider field fails loudly.
    return results.map((r) => selected.read(r.attributes));
  },
);
