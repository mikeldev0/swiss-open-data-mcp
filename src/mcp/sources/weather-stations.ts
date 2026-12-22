import { z } from 'zod';
import { coords, resultLimit } from '@/mcp/schema';
import { metresBetween, type Point } from '@/mcp/sources/distance';
import { operation } from '@/mcp/sources/operation';

/** A row of a MeteoSwiss OGD station metadata file (`ogd-*_meta_stations.csv`). */
export interface StationMeta {
  station: string;
  name: string;
  canton: string;
  point: Point;
}
export const meteoSwissCredit =
  'Source: MeteoSwiss (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/).';
const stationUrl = 'https://data.geo.admin.ch/ch.meteoschweiz.ogd-smn/ogd-smn_meta_stations.csv';

/** Reads the semicolon metadata CSV shared by MeteoSwiss OGD networks; skips rows without a position. */
export function readStationMeta(csv: string): StationMeta[] {
  const [header = '', ...rows] = csv.trim().split(/\r?\n/);
  const fields = [
    'station_abbr',
    'station_name',
    'station_canton',
    'station_coordinates_wgs84_lat',
    'station_coordinates_wgs84_lon',
  ];
  const names = header.split(';');
  const indices = fields.map((field) => names.indexOf(field));
  if (indices.includes(-1)) throw new Error('Station metadata columns unavailable');
  const stations: StationMeta[] = [];
  for (const row of rows) {
    const cells = row.split(';');
    const [station, name, canton, lat = '', lon = ''] = indices.map((i) => cells[i]?.trim() ?? '');
    if (!(station && name && canton)) continue;
    const point = { lat: Number.parseFloat(lat), lon: Number.parseFloat(lon) };
    if (!Object.values(point).every(Number.isFinite)) continue;
    stations.push({ station, name, canton, point });
  }
  return stations;
}
export const nearestStations = operation(
  {
    tool: 'swiss_weather_stations_nearby',
    example: { latitude: 46.94655, longitude: 7.4442, canton: 'BE', limit: 2 },
    description:
      'Find the nearest MeteoSwiss automatic weather stations and codes to use for observations.',
    coverage: 'Switzerland, MeteoSwiss automatic station catalogue',
    freshness: 'published',
    attribution: `${meteoSwissCredit} Station metadata (ogd-smn_meta_stations.csv). Distances calculated by this server. Not all stations report current observations.`,
  },
  {
    ...coords,
    canton: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .optional(),
    limit: resultLimit,
  },
  async (api, { latitude, longitude, canton, limit }) => {
    const csv = await api(stationUrl, {}, 'text-latin1');
    const location = { lat: latitude, lon: longitude };
    return readStationMeta(csv)
      .filter((s) => !canton || s.canton === canton)
      .map(({ point, ...s }) => ({ ...s, distance_m: Math.round(metresBetween(location, point)) }))
      .toSorted((a, b) => a.distance_m - b.distance_m)
      .slice(0, limit);
  },
);
