import { z } from 'zod';
import { geoAdmin } from '@/mcp/geo';
import { coords } from '@/mcp/schema';
import { operation } from '@/mcp/sources/operation';

/** geo.admin labels pack DE##FR##IT##EN##RM; keep the English one. */
const english = (text: string) => text.split('##')[3] ?? text;

interface LayerSource {
  id: string;
  citation: string;
  attribution: string;
}

/** A map layer: its provenance and a validated, compact view of its attributes. */
function mapLayer<Schema extends z.ZodType>(
  source: LayerSource,
  attributes: Schema,
  pick: (a: z.output<Schema>) => object,
) {
  return { ...source, read: (raw: unknown) => pick(attributes.parse(raw)) };
}

const layers = {
  radon: mapLayer(
    {
      id: 'ch.bag.radonkarte',
      citation: 'https://data.geo.admin.ch/api/stac/v0.9/collections/ch.bag.radonkarte',
      attribution:
        'Federal Office of Public Health FOPH, Radon map. This estimates the probability of exceeding 300 Bq/m³, not the concentration in a specific building. Commercial use requires prior permission from FOPH.',
    },
    z.object({ probability_prozent: z.number() }),
    (a) => ({ radon_probability_percent: a.probability_prozent }),
  ),
  solar_roof: mapLayer(
    {
      id: 'ch.bfe.solarenergie-eignung-daecher',
      citation:
        'https://opendata.swiss/en/dataset/eignung-von-hausdachern-fur-die-nutzung-von-sonnenenergie',
      attribution:
        'Swiss Federal Office of Energy SFOE, Suitability of roofs for the use of solar energy. Modelled results per roof surface, not a whole-building total or expected production from an installed system.',
    },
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
    {
      id: 'ch.are.bauzonen',
      citation: 'https://opendata.swiss/en/dataset/bauzonen-schweiz-harmonisiert',
      attribution:
        'Federal Office for Spatial Development ARE, Building zones Switzerland (harmonized). A national summary, not current parcel-level legal zoning; verify with the canton or municipality.',
    },
    z.object({ name: z.string(), kt_kz: z.string(), ch_bez_d: z.string(), ch_bez_f: z.string() }),
    (a) => ({ municipality: a.name, canton: a.kt_kz, zone_de: a.ch_bez_d, zone_fr: a.ch_bez_f }),
  ),
};
const openLayers = ['solar_roof', 'building_zone'] as const;
const layerNames = ['radon', ...openLayers] as const;

function layerSource({ layer }: Record<string, unknown>) {
  const matched = layerNames.find((name) => name === layer);
  return matched ? layers[matched] : undefined;
}

// Keep the layer allowlist server-side: never pass through an arbitrary technical ID or filter.
export const pointLayerOperation = operation(
  {
    tool: 'swiss_map_layer_at_point',
    description:
      'Read a federal map layer at a point: radon probability, solar roof suitability or building zone.',
    coverage: 'Switzerland',
    freshness: 'estimated',
    citationFor: (params) => layerSource(params)?.citation,
    attribution: (params) => layerSource(params)?.attribution ?? '',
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

// Not registered by either directory profile until the two modes are approved.
export const directoryPointLayerOperation = {
  ...pointLayerOperation,
  description:
    'Look up modelled solar roof suitability or harmonized building zones at a Swiss point.',
  input: pointLayerOperation.input.extend({ layer: z.enum(openLayers) }),
};
