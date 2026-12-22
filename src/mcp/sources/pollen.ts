import { pollenFilesBase } from '@/constants/providers';
import { z } from 'zod';
import { DataNotice } from '@/mcp/result';
import { InputError, type Api } from '@/mcp/http';
import { coords } from '@/mcp/schema';
import { metresBetween, type Point } from '@/mcp/sources/distance';
import { operation } from '@/mcp/sources/operation';
import {
  meteoSwissCredit,
  readStationMeta,
  type StationMeta,
} from '@/mcp/sources/weather-stations';

const stationUrl = `${pollenFilesBase}/ogd-pollen_meta_stations.csv`;
/** The hourly network publishes about 20 minutes after each hour; allow a few missed runs. */
const staleAfterMs = 3 * 60 * 60_000;

/** Hourly mean concentration columns (`h0`) of the automatic network, in grains per m³. */
const species = {
  kaalnuh0: ['alder', 'Alnus'],
  kafraxh0: ['ash', 'Fraxinus'],
  kafaguh0: ['beech', 'Fagus'],
  kabetuh0: ['birch', 'Betula'],
  khpoach0: ['grasses', 'Poaceae'],
  kacoryh0: ['hazel', 'Corylus'],
  kaquerh0: ['oak', 'Quercus'],
} as const;
type Column = keyof typeof species;

interface Reading {
  time_utc: string;
  values: Map<Column, number>;
}

const fold = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

function findStation(stations: StationMeta[], query: string): StationMeta {
  const wanted = fold(query);
  const match =
    stations.find((s) => s.station.toLowerCase() === wanted) ??
    stations.find((s) => fold(s.name) === wanted) ??
    stations.find((s) => fold(s.name).split(' ').includes(wanted)) ??
    (wanted ? stations.find((s) => fold(s.name).startsWith(wanted)) : undefined);
  if (match) return match;
  const known = stations.map((s) => `${s.station} (${s.name})`).join(', ');
  throw new InputError(`No MeteoSwiss pollen station matches this name. Stations: ${known}.`);
}

function nearestStation(stations: StationMeta[], location: Point) {
  const ranked = stations
    .map((s) => ({ ...s, distance_m: Math.round(metresBetween(location, s.point)) }))
    .toSorted((a, b) => a.distance_m - b.distance_m);
  const nearest = ranked[0];
  if (!nearest) throw new Error('Pollen station metadata is empty');
  return nearest;
}

interface StationChoice {
  station?: string | undefined;
  latitude?: number | undefined;
  longitude?: number | undefined;
}

function chooseStation(stations: StationMeta[], { station, latitude, longitude }: StationChoice) {
  const noPoint = latitude === undefined && longitude === undefined;
  if (station && noPoint) return findStation(stations, station);
  if (!station && latitude !== undefined && longitude !== undefined)
    return nearestStation(stations, { lat: latitude, lon: longitude });
  throw new InputError('Give either station, or both latitude and longitude.');
}

/** `21.12.2026 13:00` (UTC, end of the hourly interval) to ISO 8601. */
function isoTime(raw: string) {
  const parts = /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2})$/.exec(raw);
  if (!parts) throw new Error('Unrecognized MeteoSwiss pollen timestamp');
  const [, day, month, year, hour, minute] = parts;
  return `${year}-${month}-${day}T${hour}:${minute}:00Z`;
}

function readHourly(csv: string, code: string): Reading[] {
  const [header = '', ...rows] = csv.trim().split(/\r?\n/);
  const names = header.split(';');
  if (names[0] !== 'station_abbr' || names[1] !== 'reference_timestamp')
    throw new Error('Unrecognized MeteoSwiss pollen file');
  const readings: Reading[] = [];
  for (const row of rows) {
    const cells = row.split(';');
    if (cells[0]?.trim() !== code) continue;
    const values = new Map<Column, number>();
    names.forEach((name, i) => {
      const raw = cells[i]?.trim();
      if (!Object.hasOwn(species, name) || !raw) return;
      const value = Number(raw);
      if (Number.isFinite(value)) values.set(name as Column, value);
    });
    if (values.size) readings.push({ time_utc: isoTime(cells[1]?.trim() ?? ''), values });
  }
  return readings.toSorted((a, b) => a.time_utc.localeCompare(b.time_utc));
}

function summarize(readings: Reading[]) {
  const latest = readings.at(-1);
  if (!latest) return undefined;
  const pollen = Object.entries(species).map(([column, [name, genus]]) => {
    const series = readings.flatMap((r) => r.values.get(column as Column) ?? []);
    return {
      species: name,
      genus,
      latest: latest.values.get(column as Column) ?? null,
      mean: series.length
        ? Math.round(series.reduce((sum, v) => sum + v, 0) / series.length)
        : null,
      max: series.length ? Math.max(...series) : null,
    };
  });
  return {
    latest_time_utc: latest.time_utc,
    window_start_utc: readings[0]?.time_utc ?? latest.time_utc,
    hours: readings.length,
    pollen: pollen.toSorted((a, b) => (b.latest ?? -1) - (a.latest ?? -1)),
  };
}

function staleness(latestTime: string) {
  const ageMs = Date.now() - Date.parse(latestTime);
  if (ageMs <= staleAfterMs) return undefined;
  return {
    ageMs,
    reason: `The latest pollen reading is ${Math.floor(ageMs / 3_600_000)} hours old. Do not describe it as current pollen levels.`,
  };
}

async function stationPollen(api: Api, station: StationMeta & { distance_m?: number }) {
  const code = station.station.toLowerCase();
  if (!/^[a-z]{3}$/.test(code)) throw new Error('Unexpected MeteoSwiss pollen station code');
  const csv = await api(`${pollenFilesBase}/${code}/ogd-pollen_${code}_h_now.csv`, {}, 'text');
  const summary = summarize(readHourly(csv, station.station));
  const { point, ...identity } = station;
  const meta = {
    station: { ...identity, latitude: point.lat, longitude: point.lon },
    unit: 'grains/m³ (hourly mean)',
  };
  if (!summary)
    return new DataNotice(
      { ...meta, pollen: [] },
      'This station has published no hourly pollen reading since yesterday. Try a nearby station.',
    );
  const data = { ...meta, ...summary };
  const stale = staleness(summary.latest_time_utc);
  return stale ? new DataNotice(data, stale.reason, stale.ageMs) : data;
}

export const pollen = operation(
  {
    tool: 'swiss_pollen',
    example: { station: 'Zürich' },
    description:
      'Latest hourly pollen counts by species (birch, grasses, ash, …) at a MeteoSwiss pollen station, by station name or nearest to a point.',
    coverage: 'Switzerland, 15 MeteoSwiss automatic pollen stations',
    freshness: 'live',
    citation: 'https://opendatadocs.meteoswiss.ch/a-data-groundbased/a7-pollen-stations',
    attribution: `${meteoSwissCredit} Automatic pollen network (ogd-pollen, hourly values since yesterday). Measured concentrations, not a forecast. Mean and max are calculated by this server over the returned hours. Check latest_time_utc.`,
  },
  {
    station: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .optional()
      .describe('Pollen station code or name, e.g. PZH, Zürich, Lugano, Davos'),
    latitude: coords.latitude.optional(),
    longitude: coords.longitude.optional(),
  },
  async (api, params) => {
    const stations = readStationMeta(await api(stationUrl, {}, 'text-latin1'));
    return stationPollen(api, chooseStation(stations, params));
  },
);
