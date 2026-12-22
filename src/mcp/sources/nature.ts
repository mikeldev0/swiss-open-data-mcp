import { swissTimeZone } from '@/constants/swiss';
import { z } from 'zod';
import { avalancheBulletin } from '@/mcp/sources/avalanche';
import { pollen } from '@/mcp/sources/pollen';
import { meteoSwissCredit, nearestStations } from '@/mcp/sources/weather-stations';
import { DataNotice } from '@/mcp/result';
import { InputError, type Api } from '@/mcp/http';
import { coords, isoDate, resultLimit, term } from '@/mcp/schema';
import { operation, type SourceOperations } from '@/mcp/sources/operation';

const hydro = 'https://api.existenz.ch/apiv1/hydro';
const stationCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{3}$/)
  .describe('MeteoSwiss station code, e.g. SMA (Zürich), BER (Bern), GVE (Geneva), LUG (Lugano)');
const meteoVariable = z.enum({
  tre200s0: 'temperature_c',
  rre150z0: 'precipitation_mm_10min',
  ure200s0: 'humidity_percent',
  fu3010z0: 'wind_kmh',
  fu3010z1: 'gust_kmh',
  sre000z0: 'sunshine_min_10min',
});
const meteoColumns: Readonly<Record<string, string>> = meteoVariable.enum;

/** Picks one station row from the MeteoSwiss semicolon CSV and names its columns. */
export function meteoRow(csv: string, code: string, fields?: readonly string[]) {
  const [header = '', ...rows] = csv.trim().split(/\r?\n/);
  const columns = header.split(';');
  if (
    !header.startsWith('Station/Location;Date;') ||
    !columns.some((name) => Object.hasOwn(meteoColumns, name))
  ) {
    throw new Error('Unrecognized MeteoSwiss response');
  }
  const row = rows.find((line) => line.startsWith(`${code};`));
  if (!row) {
    if (!rows.some((line) => /^[A-Z0-9]{3};\d{12};/.test(line)))
      throw new Error('Empty MeteoSwiss feed');
    throw new InputError('No current observation for this station. Try a nearby station.');
  }
  const values = row.split(';');
  const time = values[1]?.trim() ?? '';
  if (!/^\d{12}$/.test(time)) throw new Error('Missing observation time');
  const measurements: Record<string, number> = {};
  columns.forEach((name, i) => {
    const label = meteoColumns[name];
    const raw = values[i]?.trim();
    if (!label || !raw || (fields && !fields.includes(label))) return;
    const value = Number(raw);
    if (Number.isFinite(value)) measurements[label] = value;
  });
  if (!Object.keys(measurements).length)
    throw new InputError('No current measurements for the selected variables at this station.');
  return { station: code, time_utc: time, ...measurements };
}

function observationWarning(time: string) {
  const iso = time.replace(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})$/, '$1-$2-$3T$4:$5:00Z');
  if (!z.iso.datetime().safeParse(iso).success)
    throw new Error('Invalid MeteoSwiss observation time');
  const ageMs = Date.now() - Date.parse(iso);
  if (ageMs < -10 * 60_000)
    return {
      ageMs,
      reason:
        'The observation timestamp is in the future. Do not describe this as current conditions.',
    };
  if (ageMs > 30 * 60_000)
    return {
      ageMs,
      reason: `This observation is ${Math.floor(ageMs / 60_000)} minutes old. Do not describe it as current conditions.`,
    };
  return undefined;
}

interface HydroStation {
  details: { id: string; name: string; 'water-body-name': string };
}
const hydroParameter = z.enum(['temperature', 'flow', 'height']);
type HydroParameter = z.infer<typeof hydroParameter>;

const hydroUnits = {
  temperature: '°C',
  flow: 'm³/s',
  height: 'm above sea level',
} as const;

// FOEN and the Existenz relay publish on a 10-minute cycle. Allow three cycles
// for publication and relay lag; this is a local freshness limit, not a provider SLA.
// https://www.bafu.admin.ch/en/receive-the-latest-hydrological-data
// https://api.existenz.ch/#hydro
const hydroFreshMinutes = 3 * 10;
const hydroReading = z.object({
  par: hydroParameter,
  val: z.number(),
  timestamp: z.int().positive(),
});
const hydroLatest = z.object({ payload: z.array(z.json()) });

const occurrenceSummary = z.object({ count: z.int().nonnegative() });
const sunTimes = z.object({
  status: z.literal('OK'),
  results: z.object({ sunrise: z.string().min(1) }).catchall(z.json()),
});

async function latestRiverReadings(api: Api, station: string, requested: HydroParameter[]) {
  const { payload } = hydroLatest.parse(
    await api(`${hydro}/latest`, { locations: station, parameters: requested.join(',') }),
  );
  const now = Date.now();
  const readings = payload.flatMap((row) => {
    const { data: reading } = hydroReading.safeParse(row);
    if (!reading || !requested.includes(reading.par)) return [];
    const timestamp = reading.timestamp * 1000;
    if (timestamp > now) return [];
    return [
      {
        parameter: reading.par,
        value: reading.val,
        unit: hydroUnits[reading.par],
        time: new Date(timestamp).toISOString(),
        ...(now - timestamp > hydroFreshMinutes * 60_000 && { stale: true }),
      },
    ];
  });
  // Many stations lack a sensor, so a missing parameter alone does not make fresh readings stale.
  const missing = requested.filter(
    (parameter) => !readings.some((row) => row.parameter === parameter),
  );
  const data = [
    ...readings,
    ...missing.map((parameter) => ({
      parameter,
      value: null,
      unit: hydroUnits[parameter],
      time: null,
    })),
  ];
  const stale = readings.filter((row) => row.stale).map((row) => row.parameter);
  if (readings.length && !stale.length) return data;
  const notices = [
    stale.length &&
      `Older than ${hydroFreshMinutes} minutes; do not present as current: ${stale.join(', ')}.`,
    missing.length &&
      `No valid observation (missing, invalid or future-dated): ${missing.join(', ')}.`,
  ].filter(Boolean);
  return new DataNotice(data, notices.join(' '));
}

export const meteoSwissOperations = {
  nearest_stations: nearestStations,
  pollen,
  current: operation(
    {
      tool: 'swiss_weather_now',
      example: { station: 'SMA', variables: ['temperature_c', 'humidity_percent'] },
      attribution: `${meteoSwissCredit} Latest available observations (VQHA80.csv), not forecasts. Fields selected and renamed by this server. Check time_utc.`,
      description:
        'Fetch the latest available 10-minute MeteoSwiss observation; time_utc is when it was measured, not fetched.',
      coverage: 'Switzerland, MeteoSwiss automatic stations',
      freshness: 'live',
    },
    {
      station: stationCode,
      variables: z.array(meteoVariable).min(1).max(meteoVariable.options.length).optional(),
    },
    async (api, { station, variables }) => {
      const csv = await api(
        'https://data.geo.admin.ch/ch.meteoschweiz.messwerte-aktuell/VQHA80.csv',
        {},
        'text',
      );
      const observation = meteoRow(csv, station, variables);
      const notice = observationWarning(observation.time_utc);
      return notice ? new DataNotice(observation, notice.reason, notice.ageMs) : observation;
    },
  ),
} satisfies SourceOperations;

export const slfOperations = { bulletin: avalancheBulletin } satisfies SourceOperations;

export const riverOperations = {
  stations: operation(
    {
      tool: 'swiss_river_stations',
      example: { query: 'Aare', limit: 2 },
      description: 'Find FOEN river and lake gauging stations by name or water body.',
      coverage: 'Switzerland, FOEN gauging stations',
      freshness: 'published',
    },
    { query: term, limit: resultLimit },
    async (api, { query, limit }) => {
      const q = query.toLowerCase();
      const { payload } = await api<{ payload: Record<string, HydroStation> }>(
        `${hydro}/locations`,
      );
      const matching = Object.values(payload)
        .map(({ details: d }) => ({ id: d.id, name: d.name, water: d['water-body-name'] }))
        .filter((s) => `${s.name} ${s.water}`.toLowerCase().includes(q));
      const stations = matching.slice(0, limit);
      return { total_matching_records: matching.length, returned: stations.length, stations };
    },
  ),
  latest: operation(
    {
      tool: 'swiss_river_latest',
      example: { station: '2091' },
      attribution:
        'Federal Office for the Environment (FOEN/BAFU), Hydrological Data and Forecasts (https://www.hydrodaten.admin.ch/en). Via the unofficial Existenz.ch relay, offered for public, non-commercial use.',
      description:
        'Latest available water temperature, flow and level at a FOEN gauging station; old and missing measurements are reported.',
      coverage: 'Switzerland, FOEN gauging stations',
      freshness: 'live',
    },
    {
      station: z
        .string()
        .regex(/^\d{4}$/)
        .describe('Station id from rivers.stations'),
      parameters: z.array(hydroParameter).min(1).max(3).optional(),
    },
    (api, { station, parameters }) =>
      latestRiverReadings(api, station, [...new Set(parameters ?? hydroParameter.options)]),
  ),
} satisfies SourceOperations;

export const gbifOperations = {
  species_count: operation(
    {
      tool: 'swiss_species_count',
      example: { taxon_key: 212 },
      description:
        'Count GBIF observations in Switzerland for a taxon key, without specimen coordinates.',
      coverage: 'Switzerland',
      freshness: 'published',
    },
    {
      taxon_key: z.number().int().positive().max(999_999_999),
      from: isoDate.optional(),
      to: isoDate.optional(),
    },
    async (api, { taxon_key, from, to }) => {
      if (Boolean(from) !== Boolean(to) || (from && to && from > to))
        throw new InputError('Use both from and to in chronological order.');
      const response = await api('https://api.gbif.org/v1/occurrence/search', {
        country: 'CH',
        taxonKey: taxon_key,
        eventDate: from && to ? [from, to].join(',') : undefined,
        limit: 0,
      });
      const { count } = occurrenceSummary.parse(response);
      return { taxon_key, country: 'CH', count };
    },
  ),
} satisfies SourceOperations;

export const sunOperations = {
  times: operation(
    {
      tool: 'swiss_sun_times',
      example: { latitude: 46.94655, longitude: 7.4442, timezone: swissTimeZone },
      citation: 'https://sunrise-sunset.org/',
      attribution:
        'Sun data by Sunrise-Sunset.org (https://sunrise-sunset.org/). Calculated times, not observations.',
      description:
        'Sunrise and sunset for Swiss coordinates, in UTC by default or Swiss local time.',
      coverage: 'Switzerland',
      freshness: 'estimated',
    },
    {
      ...coords,
      date: isoDate.optional(),
      timezone: z.enum(['UTC', swissTimeZone]).optional(),
    },
    async (api, { latitude, longitude, date, timezone }) => {
      const response = await api('https://api.sunrise-sunset.org/json', {
        lat: latitude,
        lng: longitude,
        date,
        formatted: 0,
        tzid: timezone,
      });
      return sunTimes.parse(response).results;
    },
  ),
} satisfies SourceOperations;
