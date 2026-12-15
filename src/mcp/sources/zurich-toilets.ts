import { z } from 'zod';
import { ProviderBodyError, ProviderHttpError, SourceUnavailableError, type Api } from '@/mcp/http';
import { coords } from '@/mcp/schema';
import { metresBetween } from '@/mcp/sources/distance';

export const zurichToiletSource = 'https://data.stadt-zuerich.ch/dataset/geo_zueri_wc';
const wfs = 'https://www.ogd.stadt-zuerich.ch/wfs/geoportal/Zueri_WC';
// The city separates permanent/mobile toilets and wheelchair access into four layers.
const layers = {
  accessible: 'poi_zueriwc_rs_view,poi_zueriwc_mobil_rs_view',
  all: 'poi_zueriwc_view,poi_zueriwc_rs_view,poi_zueriwc_mobil_view,poi_zueriwc_mobil_rs_view',
};
const collection = z.object({
  type: z.literal('FeatureCollection'),
  features: z.array(z.unknown()),
});
const toilet = z.object({
  geometry: z.object({
    type: z.literal('Point'),
    coordinates: z.tuple([coords.longitude, coords.latitude]),
  }),
  properties: z.object({
    name: z.string().min(1),
    kategorie: z.string().regex(/\((?:nicht )?rollstuhlgängig\)$/iu),
    adresse: z.string().nullish(),
    gebuehren: z.string().nullish(),
    oeffnungsz: z.string().nullish(),
  }),
});

type UnavailableReason = 'timeout' | 'network' | 'invalid_data';

function unavailable(reason: UnavailableReason) {
  return new SourceUnavailableError(
    `Zürich toilet data unavailable (${reason}).`,
    zurichToiletSource,
  );
}

function providerFailure(error: unknown) {
  if (error instanceof ProviderHttpError)
    return new SourceUnavailableError(`Provider HTTP ${error.status}.`, zurichToiletSource);
  if (error instanceof ProviderBodyError && error.kind === 'too_large')
    return new SourceUnavailableError('Provider response exceeds size limit.', zurichToiletSource);
  if (error instanceof SyntaxError || error instanceof ProviderBodyError)
    return unavailable('invalid_data');
  if (error instanceof Error && error.name === 'TimeoutError') return unavailable('timeout');
  // The remaining failures from the fixed request are egress or stream errors.
  return unavailable('network');
}

async function features(api: Api, onlyAccessible: boolean) {
  const response = await api<unknown>(wfs, {
    SERVICE: 'WFS',
    VERSION: '1.1.0',
    REQUEST: 'GetFeature',
    TYPENAME: layers[onlyAccessible ? 'accessible' : 'all'],
    OUTPUTFORMAT: 'GeoJSON',
    SRSNAME: 'EPSG:4326',
  }).catch((error: unknown) => {
    throw providerFailure(error);
  });
  const parsed = collection.safeParse(response);
  if (!parsed.success) throw unavailable('invalid_data');
  return parsed.data.features;
}

function readToilet(feature: unknown, onlyAccessible: boolean) {
  const parsed = toilet.safeParse(feature);
  if (!parsed.success) return [];
  const {
    geometry: {
      coordinates: [longitude, latitude],
    },
    properties: p,
  } = parsed.data;
  const wheelchair_accessible = !/\(nicht rollstuhlgängig\)$/iu.test(p.kategorie);
  if (onlyAccessible && !wheelchair_accessible) return [];
  return [
    {
      name: p.name,
      address: p.adresse,
      wheelchair_accessible,
      type: p.kategorie,
      fee: p.gebuehren,
      opening_hours: p.oeffnungsz,
      latitude,
      longitude,
    },
  ];
}

export async function zurichToilets(
  api: Api,
  query: {
    latitude: number;
    longitude: number;
    radius_m: number;
    accessible_only: boolean;
    limit: number;
  },
) {
  // For this small published dataset, distance filtering is local and coordinates stay private.
  const rows = await features(api, query.accessible_only);
  const toilets = rows.flatMap((feature) => readToilet(feature, query.accessible_only));
  if (rows.length > 0 && toilets.length === 0) throw unavailable('invalid_data');
  const here = { lat: query.latitude, lon: query.longitude };
  return toilets
    .map((t) => ({ ...t, distance_m: metresBetween(here, { lat: t.latitude, lon: t.longitude }) }))
    .filter((t) => t.distance_m <= query.radius_m)
    .toSorted((a, b) => a.distance_m - b.distance_m)
    .slice(0, query.limit)
    .map((t) => ({ ...t, distance_m: Math.round(t.distance_m) }));
}
