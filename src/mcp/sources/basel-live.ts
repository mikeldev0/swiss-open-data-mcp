import { z } from 'zod';
import { DataNotice, InputError, type Api } from '@/mcp/http';
import { coords } from '@/mcp/schema';
import { metresBetween, type Point } from '@/mcp/sources/distance';
import { operation } from '@/mcp/sources/operation';

const records = (dataset: string) =>
  `https://data.bs.ch/api/explore/v2.1/catalog/datasets/${dataset}/records`;
const coverage = 'Basel-Stadt only (Basel, Riehen, Bettingen)';
const minuteMs = 60_000;
// BAFU publishes 5-minute readings with a delay of about 20 minutes.
const rhineStaleAfterMs = 60 * minuteMs;
// The car park guidance system updates every minute.
const parkingStaleAfterMs = 30 * minuteMs;

interface RhineReading {
  timestamp: string;
  abfluss: number | null;
  pegelhoehe: number | null;
  pegel: number | null;
}

interface CarPark {
  title: string;
  name: string | null;
  address: string | null;
  status: string | null;
  published: string;
  free: number | null;
  total: number | null;
  link: string | null;
  geo_point_2d: Point | null;
}

const reading = (r: RhineReading) => ({
  time_utc: new Date(r.timestamp).toISOString(),
  discharge_m3_s: r.abfluss,
  gauge_cm: r.pegelhoehe === null ? null : Math.round(r.pegelhoehe * 10) / 10,
  water_level_m_asl: r.pegel,
});

const ageOf = (time: string) => Date.now() - Date.parse(time);

/** Top-of-the-hour readings since a cutoff computed here, so the filter holds only a fixed date. */
function hourlyReadings(api: Api, hours: number) {
  const since = new Date(Date.now() - hours * 60 * minuteMs).toISOString();
  return api<{ results: RhineReading[] }>(records('100089'), {
    where: `timestamp >= date'${since}' and minute(timestamp) = 0`,
    order_by: 'timestamp desc',
    limit: hours,
  });
}

const rhineLevel = operation(
  {
    tool: 'swiss_basel_rhine_level',
    description:
      'Latest Rhine discharge, gauge and water level at Basel (5-minute BAFU readings), optionally with hourly readings for the last hours.',
    coverage: 'Rhine at Basel, Rheinhalle gauging station (BAFU 2289)',
    freshness: 'live',
    citation: 'https://data.bs.ch/explore/dataset/100089/',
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
      api<{ results: RhineReading[] }>(records('100089'), {
        order_by: 'timestamp desc',
        limit: 1,
      }),
      hours === undefined ? undefined : hourlyReadings(api, hours),
    ]);
    const [last] = latest.results;
    if (!last) throw new Error('No Rhine reading published for Basel');
    const data = {
      station: 'Rhein - Basel, Rheinhalle',
      latest: reading(last),
      ...(history && { hourly: history.results.map(reading) }),
    };
    const ageMs = ageOf(last.timestamp);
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

function carPark(park: CarPark, here: Point | undefined) {
  return {
    name: park.name ?? park.title,
    address: park.address,
    status: park.status,
    free: park.free,
    total: park.total,
    share_free: shareFree(park),
    published_utc: new Date(park.published).toISOString(),
    stale: ageOf(park.published) > parkingStaleAfterMs,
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
    description:
      'Free spaces in Basel public car parks (Parkhäuser) now, optionally nearest to a point; car parks without a recent update are flagged stale.',
    coverage,
    freshness: 'live',
    citation: 'https://data.bs.ch/explore/dataset/100088/',
    attribution:
      'Parkhäuser Basel-Stadt, Parkleitsystem Basel, via Open Data Basel-Stadt (CC BY 4.0: https://creativecommons.org/licenses/by/4.0/). Fields selected and renamed; stale flag added by this server.',
  },
  {
    latitude: coords.latitude.optional(),
    longitude: coords.longitude.optional(),
    limit: z.number().int().min(1).max(20).default(20),
  },
  async (api, { latitude, longitude, limit }) => {
    if ((latitude === undefined) !== (longitude === undefined))
      throw new InputError('Give both latitude and longitude, or neither.');
    const here =
      latitude === undefined || longitude === undefined
        ? undefined
        : { lat: latitude, lon: longitude };
    const { results } = await api<{ results: CarPark[] }>(records('100088'), {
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
      'No car park has published an update in the last 30 minutes. Do not describe these counts as current.',
    );
  },
);

/** Live Basel feeds from data.bs.ch; spread into the `basel` source. */
export const baselLive = { rhine_level: rhineLevel, parking };
