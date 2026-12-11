import { z } from 'zod';
import { coords, isoDate, resultLimit, term } from '../schema';
import { operation, type SourceOperations } from './operation';

const hydro = 'https://api.existenz.ch/apiv1/hydro';
const stationCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{3}$/)
  .describe('MeteoSwiss station code, e.g. SMA (Zürich), BER (Bern), GVE (Geneva), LUG (Lugano)');
const meteoColumns: Record<string, string> = {
  tre200s0: 'temperature_c',
  rre150z0: 'precipitation_mm_10min',
  ure200s0: 'humidity_percent',
  fu3010z0: 'wind_kmh',
  fu3010z1: 'gust_kmh',
  sre000z0: 'sunshine_min_10min',
};

/** Picks one station row from the MeteoSwiss semicolon CSV and names its columns. */
export function meteoRow(csv: string, code: string): Record<string, string | number> | null {
  const [header = '', ...rows] = csv.trim().split(/\r?\n/);
  const row = rows.find((line) => line.startsWith(`${code};`));
  if (!row) return null;
  const values = row.split(';');
  const out: Record<string, string | number> = { station: code, time_utc: values[1]?.trim() ?? '' };
  header.split(';').forEach((name, i) => {
    const label = meteoColumns[name];
    const raw = values[i]?.trim();
    if (!label || !raw) return;
    const value = Number(raw);
    if (Number.isFinite(value)) out[label] = value;
  });
  return out;
}

interface HydroStation {
  details: { id: string; name: string; 'water-body-name': string };
}
interface HydroValue {
  par: string;
  val: number;
  timestamp: number;
}
interface SunTimes {
  status: string;
  results: Record<string, string | number>;
}

export const nature: Record<string, SourceOperations> = {
  meteoswiss: {
    current: operation(
      {
        tool: 'swiss_weather_now',
        description: 'Latest 10-minute weather measurements at a MeteoSwiss station.',
        coverage: 'Switzerland, MeteoSwiss automatic stations',
        freshness: 'live',
      },
      { station: stationCode },
      async (api, { station }) =>
        meteoRow(
          await api(
            'https://data.geo.admin.ch/ch.meteoschweiz.messwerte-aktuell/VQHA80.csv',
            {},
            'text',
          ),
          station,
        ) ?? { error: 'Unknown station code' },
    ),
  },
  rivers: {
    stations: operation(
      {
        tool: 'swiss_river_stations',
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
        return Object.values(payload)
          .map(({ details: d }) => ({ id: d.id, name: d.name, water: d['water-body-name'] }))
          .filter((s) => `${s.name} ${s.water}`.toLowerCase().includes(q))
          .slice(0, limit);
      },
    ),
    latest: operation(
      {
        tool: 'swiss_river_latest',
        description: 'Latest water temperature, flow and level at a FOEN gauging station.',
        coverage: 'Switzerland, FOEN gauging stations',
        freshness: 'live',
      },
      {
        station: z
          .string()
          .regex(/^\d{4}$/)
          .describe('Station id from rivers.stations'),
      },
      async (api, { station }) =>
        (
          await api<{ payload: HydroValue[] }>(`${hydro}/latest`, {
            locations: station,
            parameters: 'temperature,flow,height',
          })
        ).payload.map((p) => ({
          parameter: p.par,
          value: p.val,
          time: new Date(p.timestamp * 1000).toISOString(),
        })),
    ),
  },
  gbif: {
    species_count: operation(
      {
        tool: 'swiss_species_count',
        description:
          'Count GBIF observations in Switzerland for a taxon key, without specimen coordinates.',
        coverage: 'Switzerland',
        freshness: 'published',
      },
      { taxon_key: z.number().int().positive().max(999_999_999) },
      async (api, { taxon_key }) => {
        const { count } = await api<{ count: number }>(
          'https://api.gbif.org/v1/occurrence/search',
          {
            country: 'CH',
            taxonKey: taxon_key,
            limit: 0,
          },
        );
        return { taxon_key, country: 'CH', count };
      },
    ),
  },
  sun: {
    times: operation(
      {
        tool: 'swiss_sun_times',
        description: 'Sunrise and sunset in UTC for Swiss coordinates.',
        coverage: 'Switzerland',
        freshness: 'estimated',
      },
      { ...coords, date: isoDate.optional() },
      async (api, { latitude, longitude, date }) => {
        const x = await api<SunTimes>('https://api.sunrise-sunset.org/json', {
          lat: latitude,
          lng: longitude,
          date,
          formatted: 0,
        });
        if (x.status !== 'OK') throw new Error('Sun provider error');
        return x.results;
      },
    ),
  },
};
