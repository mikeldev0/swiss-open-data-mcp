import { baselDatasetApi, baselParkingDatasetId, baselRhineDatasetId } from '@/constants/providers';
import { z } from 'zod';
import { DataNotice } from '@/mcp/result';
import { SourceUnavailableError, type Api, type Params } from '@/mcp/http';
import { coords } from '@/mcp/schema';
import { metresBetween, optionalPoint, type Point } from '@/mcp/sources/distance';
import { operation } from '@/mcp/sources/operation';

const records = (dataset: string) => `${baselDatasetApi}/${dataset}/records`;
const coverage = 'Basel-Stadt only (Basel, Riehen, Bettingen)';
const minuteMs = 60_000;
// BAFU publishes 5-minute readings with a delay of about 20 minutes.
const rhineStaleAfterMs = 60 * minuteMs;
// The car park guidance system updates every minute.
const parkingFreshMinutes = 30;

const rhineDataset = `https://data.bs.ch/explore/dataset/${baselRhineDatasetId}/`;
const rhineReading = z.object({
  timestamp: z.iso.datetime({ offset: true }),
  abfluss: z.number().nullable(),
  pegelhoehe: z.number().nullable(),
  pegel: z.number().nullable(),
});

const rhineSeries = z.object({ results: z.array(rhineReading) });

async function rhineRows(api: Api, params: Params) {
  return rhineSeries.parse(await api(records(baselRhineDatasetId), params)).results;
}

interface CarPark {
  title: string;
  name: string | null;
  address: string | null;
  status: string | null;
  /** Declared by the provider, but not guaranteed: read it with `publication()`. */
  published: string | null;
  free: number | null;
  total: number | null;
  link: string | null;
  geo_point_2d: Point | null;
}

function reading({ timestamp, abfluss, pegelhoehe, pegel }: z.infer<typeof rhineReading>) {
  if (Date.parse(timestamp) > Date.now())
    throw new SourceUnavailableError(
      'The provider returned a future measurement time.',
      rhineDataset,
    );
  return {
    time_utc: new Date(timestamp).toISOString(),
    discharge_m3_s: abfluss,
    gauge_cm: pegelhoehe === null ? null : Math.round(pegelhoehe * 10) / 10,
    water_level_m_asl: pegel,
  };
}

const ageOf = (time: string) => Date.now() - Date.parse(time);

/** Top-of-the-hour readings. A whole-hour cutoff keeps the URL the same, so the edge can cache it. */
function hourlyReadings(api: Api, hours: number) {
  const hourMs = 60 * minuteMs;
  const since = new Date((Math.floor(Date.now() / hourMs) - hours) * hourMs).toISOString();
  return rhineRows(api, {
    where: `timestamp >= date'${since}' and minute(timestamp) = 0`,
    order_by: 'timestamp desc',
    limit: hours,
  });
}

const rhineLevel = operation(
  {
    tool: 'swiss_basel_rhine_level',
    example: { hours: 3 },
    description:
      'Latest Rhine discharge, gauge and water level at Basel (5-minute BAFU readings), optionally with hourly readings for the last hours.',
    coverage: 'Rhine at Basel, Rheinhalle gauging station (BAFU 2289)',
    freshness: 'live',
    citation: rhineDataset,
    attribution:
      'Bundesamt für Umwelt BAFU, Hydrologische Daten und Vorhersagen, via Open Data Basel-Stadt (CC0 1.0). Fields renamed; gauge_cm is the water level above 240 m a.s.l.',
  },
  {
    hours: z
      .number()
      .int()
      .min(1)
      .max(72)
      .optional()
      .describe('Also return one reading per hour for this many past hours'),
  },
  async (api, { hours }) => {
    const [latest, history] = await Promise.all([
      rhineRows(api, {
        order_by: 'timestamp desc',
        limit: 1,
      }),
      hours === undefined ? undefined : hourlyReadings(api, hours),
    ]);
    const [last] = latest;
    if (last === undefined)
      throw new SourceUnavailableError('No Rhine reading is available.', rhineDataset);
    const measured = reading(last);
    if (
      measured.discharge_m3_s === null &&
      measured.gauge_cm === null &&
      measured.water_level_m_asl === null
    )
      throw new SourceUnavailableError(
        'No Rhine measurements are available in the latest reading.',
        rhineDataset,
      );
    const data = {
      station: 'Rhein - Basel, Rheinhalle',
      latest: measured,
      ...(history && { hourly: history.map(reading) }),
    };
    const ageMs = ageOf(measured.time_utc);
    if (ageMs <= rhineStaleAfterMs) return data;
    return new DataNotice(
      data,
      `The latest reading is ${Math.floor(ageMs / minuteMs)} minutes old. Do not describe it as the current level.`,
      ageMs,
    );
  },
);

/** Share of free spaces to two decimals; null while the provider reports no capacity. */
function shareFree({ free, total }: CarPark) {
  return free !== null && total ? Math.round((free / total) * 100) / 100 : null;
}

interface Position {
  latitude: number | null;
  longitude: number | null;
  distance_m?: number;
}

function position(p: Point | null, here: Point | undefined): Position {
  if (!p) return { latitude: null, longitude: null };
  const distance = here && { distance_m: Math.round(metresBetween(here, p)) };
  return { latitude: p.lat, longitude: p.lon, ...distance };
}

/** Without a readable publication time a count cannot be shown to be current, so it is stale. */
function publication(published: string | null) {
  const time = Date.parse(published ?? '');
  if (!Number.isFinite(time)) return { published_utc: null, stale: true };
  return {
    published_utc: new Date(time).toISOString(),
    stale: Date.now() - time > parkingFreshMinutes * minuteMs,
  };
}

function carPark(park: CarPark, here: Point | undefined) {
  return {
    name: park.name ?? park.title,
    address: park.address,
    status: park.status,
    free: park.free,
    total: park.total,
    share_free: shareFree(park),
    ...publication(park.published),
    link: park.link,
    ...position(park.geo_point_2d, here),
  };
}

type CarParkRow = ReturnType<typeof carPark>;

function nearestFirst(parks: CarParkRow[]) {
  return parks
    .flatMap(({ distance_m, ...park }) =>
      distance_m === undefined ? [] : [{ ...park, distance_m }],
    )
    .toSorted((a, b) => a.distance_m - b.distance_m);
}

const parking = operation(
  {
    tool: 'swiss_basel_parking',
    example: { latitude: 47.5547, longitude: 7.5903, limit: 3 },
    description:
      'Free spaces in Basel public car parks (Parkhäuser) now, optionally nearest to a point; car parks without a recent update are flagged stale.',
    coverage,
    freshness: 'live',
    citation: `https://data.bs.ch/explore/dataset/${baselParkingDatasetId}/`,
    attribution:
      'Parkhäuser Basel-Stadt, Parkleitsystem Basel, via Open Data Basel-Stadt (CC BY 4.0: https://creativecommons.org/licenses/by/4.0/). Fields selected and renamed; stale flag added by this server.',
  },
  {
    latitude: coords.latitude.optional(),
    longitude: coords.longitude.optional(),
    limit: z.number().int().min(1).max(20).default(20),
  },
  async (api, { latitude, longitude, limit }) => {
    const here = optionalPoint(latitude, longitude);
    const { results } = await api<{ results: CarPark[] }>(records(baselParkingDatasetId), {
      order_by: 'title',
      limit: 100,
    });
    const all = results.map((park) => carPark(park, here));
    const matching = here ? nearestFirst(all) : all;
    const car_parks = matching.slice(0, limit);
    const current = all.filter((park) => !park.stale).length;
    const data = {
      total_matching_records: matching.length,
      current_car_parks: current,
      returned: car_parks.length,
      car_parks,
    };
    if (current) return data;
    return new DataNotice(
      data,
      `No car park has published an update in the last ${parkingFreshMinutes} minutes. Do not describe these counts as current.`,
    );
  },
);

/** Live Basel feeds from data.bs.ch; spread into the `basel` source. */
export const baselLive = { rhine_level: rhineLevel, parking };
