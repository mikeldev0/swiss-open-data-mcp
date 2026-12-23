import { swissCoordinates } from '@/constants/swiss';
import { z } from 'zod';
import { geoAdmin } from '@/mcp/geo';
import { InputError, ProviderHttpError, type Api } from '@/mcp/http';
import { operation } from '@/mcp/sources/operation';

const swisstopo = 'Federal Office of Topography swisstopo';
const attribution = `Height service: ${swisstopo}. Outside Switzerland, the service uses a combined model from neighbouring mapping agencies.`;
const {
  latitude: latRange,
  longitude: lonRange,
  easting: east,
  northing: north,
} = swissCoordinates;
const outsideSwitzerland = `Use a point in Switzerland: WGS84 latitude ${latRange.min} to ${latRange.max} and longitude ${lonRange.min} to ${lonRange.max}, or LV95 easting ${east.min} to ${east.max} and northing ${north.min} to ${north.max}.`;

const lv95East = z.number().min(east.min, outsideSwitzerland).max(east.max, outsideSwitzerland);
const lv95North = z.number().min(north.min, outsideSwitzerland).max(north.max, outsideSwitzerland);
const latitude = z
  .number()
  .min(latRange.min, outsideSwitzerland)
  .max(latRange.max, outsideSwitzerland);
const longitude = z
  .number()
  .min(lonRange.min, outsideSwitzerland)
  .max(lonRange.max, outsideSwitzerland);
// Keep the original value and units; the provider also returns heights as decimal strings.
const height = z
  .object({ height: z.union([z.number(), z.string().regex(/^[+-]?\d+(?:\.\d+)?$/)]) })
  .catchall(z.json());

type Lv95 = {
  easting: number;
  northing: number;
};

/**
 * swisstopo's approximate WGS84 → LV95 formula. Against REFRAME (geodesy.geo.admin.ch) it stayed
 * within 0.35 m at nine points across Switzerland on 2026-12-21, below the height model's grid,
 * so it saves a second request per call.
 */
export function wgs84ToLv95(lat: number, lon: number): Lv95 {
  const phi = (lat * 3600 - 169_028.66) / 10_000;
  const lambda = (lon * 3600 - 26_782.5) / 10_000;
  const easting =
    2_600_072.37 +
    211_455.93 * lambda -
    10_938.51 * lambda * phi -
    0.36 * lambda * phi ** 2 -
    44.54 * lambda ** 3;
  const northing =
    1_200_147.07 +
    308_807.95 * phi +
    3_745.25 * lambda ** 2 +
    76.63 * phi ** 2 -
    194.56 * lambda ** 2 * phi +
    119.79 * phi ** 3;
  return { easting: decimetres(easting), northing: decimetres(northing) };
}

const decimetres = (metres: number) => Math.round(metres * 10) / 10;

/** The geoportal answers 400 for a valid request only when the geometry has no height data. */
async function inHeightModel<T>(request: Promise<T>, message: string): Promise<T> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ProviderHttpError && error.status === 400) throw new InputError(message);
    throw error;
  }
}

function readHeight(api: Api, { easting, northing }: Lv95) {
  const request = api(`${geoAdmin}/height`, { easting, northing, sr: 2056 });
  return inHeightModel(request, `The point has no height data. ${outsideSwitzerland}`);
}

const pointInfo = {
  tool: 'swiss_elevation',
  example: { easting: 2600000, northing: 1200000 },
  attribution,
  coverage: 'Switzerland',
  freshness: 'published',
  citation: 'https://docs.geo.admin.ch/access-data/get-point-height.html',
} as const;

/** The reviewed LV95-only contract that the OpenAI and Claude directories keep. */
export const directoryElevation = operation(
  {
    ...pointInfo,
    description:
      'Get ground elevation in metres at Swiss LV95 (EPSG:2056) coordinates from the federal geoportal.',
  },
  { easting: lv95East, northing: lv95North },
  async (api, point) => height.parse(await readHeight(api, point)),
);

type PointParams = Partial<
  Record<'latitude' | 'longitude' | 'easting' | 'northing', number | undefined>
>;

function pointFrom({ latitude: lat, longitude: lon, easting, northing }: PointParams): Lv95 {
  const noLv95 = easting === undefined && northing === undefined;
  const noWgs84 = lat === undefined && lon === undefined;
  if (noLv95 && lat !== undefined && lon !== undefined) return wgs84ToLv95(lat, lon);
  if (noWgs84 && easting !== undefined && northing !== undefined) return { easting, northing };
  throw new InputError('Provide latitude and longitude (WGS84) or easting and northing (LV95).');
}

export const pointElevation = operation(
  {
    ...pointInfo,
    description:
      'Get ground elevation in metres at a Swiss point, as WGS84 latitude/longitude or LV95 (EPSG:2056) easting/northing.',
  },
  {
    latitude: latitude.optional().describe('WGS84; use with longitude instead of LV95'),
    longitude: longitude.optional(),
    easting: lv95East.optional().describe('LV95 metres; use with northing instead of WGS84'),
    northing: lv95North.optional(),
  },
  async (api, params) => {
    const point = pointFrom(params);
    const result = height.parse(await readHeight(api, point));
    // LV95 callers keep the original response; WGS84 callers also see the converted point.
    return params.latitude === undefined ? result : { ...result, lv95: point };
  },
);

const profilePoint = z.union([
  z.object({ latitude, longitude }).strict(),
  z.object({ easting: lv95East, northing: lv95North }).strict(),
]);

interface ProfileSample {
  alts: { COMB?: number; DTM2?: number; DTM25?: number };
  dist: number;
  easting: number;
  northing: number;
}

/** Enough samples for a useful ascent along a hike while keeping the response small. */
const profileSamples = 200;
const round = (metres: number) => Math.round(metres);

function climb(heights: number[]) {
  let ascent = 0;
  let descent = 0;
  for (let i = 1; i < heights.length; i++) {
    const step = heights[i]! - heights[i - 1]!;
    if (step > 0) ascent += step;
    else descent -= step;
  }
  return { ascent_m: round(ascent), descent_m: round(descent) };
}

/** Evenly spaced samples that always keep the start and the end. */
function thin<T>(items: T[], count: number): T[] {
  if (items.length <= count) return items;
  const step = (items.length - 1) / (count - 1);
  return Array.from({ length: count }, (_, i) => items[Math.round(i * step)]!);
}

function summarize(samples: ProfileSample[], points: number) {
  const measured = samples.flatMap((sample) => {
    const elevation = sample.alts.COMB ?? sample.alts.DTM2 ?? sample.alts.DTM25;
    return elevation === undefined ? [] : [{ ...sample, elevation }];
  });
  if (measured.length < 2)
    throw new InputError(`The line has no height data. ${outsideSwitzerland}`);
  const heights = measured.map(({ elevation }) => elevation);
  return {
    distance_m: round(measured.at(-1)!.dist),
    ...climb(heights),
    start_m: heights[0],
    end_m: heights.at(-1),
    min_m: Math.min(...heights),
    max_m: Math.max(...heights),
    sampled: measured.length,
    points: thin(measured, points).map((sample) => ({
      distance_m: round(sample.dist),
      elevation_m: sample.elevation,
      easting: sample.easting,
      northing: sample.northing,
    })),
  };
}

export const elevationProfile = operation(
  {
    tool: 'swiss_elevation_profile',
    example: {
      points: [
        { latitude: 46.62476, longitude: 8.02884 },
        { latitude: 46.58469, longitude: 7.96068 },
      ],
      samples: 5,
    },
    attribution,
    description:
      'Get distance, ascent, descent and min/max elevation along a Swiss line of WGS84 or LV95 points, such as a hike or route.',
    coverage: 'Switzerland',
    freshness: 'published',
    citation: 'https://docs.geo.admin.ch/access-data/get-elevation-profile.html',
  },
  {
    points: z
      .array(profilePoint)
      .min(2)
      .max(100)
      .describe(
        'Ordered points along the route, each {latitude, longitude} or {easting, northing}. Straight segments join them, so follow the trail for trail figures.',
      ),
    samples: z
      .number()
      .int()
      .min(2)
      .max(50)
      .default(20)
      .describe('How many evenly spaced profile points to return'),
  },
  async (api, { points, samples }) => {
    const line = points.map((point) =>
      'latitude' in point ? wgs84ToLv95(point.latitude, point.longitude) : point,
    );
    const geom = JSON.stringify({
      type: 'LineString',
      coordinates: line.map(({ easting, northing }) => [easting, northing]),
    });
    const request = api<ProfileSample[]>(`${geoAdmin}/profile.json`, {
      geom,
      sr: 2056,
      nb_points: profileSamples,
    });
    const profile = await inHeightModel(
      request,
      `Use at least two distinct points with height data. ${outsideSwitzerland}`,
    );
    const summary = summarize(profile, samples);
    return {
      notice: `Heights come from ${summary.sampled} samples along straight lines between the given points. Ascent and descent describe that line, not a trail, unless the points follow it.`,
      ...summary,
    };
  },
);
