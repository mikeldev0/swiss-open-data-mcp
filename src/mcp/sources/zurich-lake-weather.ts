import { zurichLakeWeatherBase } from '@/constants/providers';
import { type JsonValue } from '@/lib/json';
import { z } from 'zod';
import { DataNotice } from '@/mcp/result';
import { SourceUnavailableError } from '@/mcp/http';
import { operation } from '@/mcp/sources/operation';

const dataset = 'https://data.stadt-zuerich.ch/dataset/sid_wapo_wetterstationen';
/** The 10-minute values arrive in batches; the newest was 62 to 95 minutes old on 2026-12-21. */
const lakeFreshHours = 3;
const staleAfterMs = lakeFreshHours * 60 * 60_000;

const stations = {
  mythenquai: { name: 'Mythenquai', shore: 'west shore, Hafen Enge' },
  tiefenbrunnen: { name: 'Tiefenbrunnen', shore: 'east shore, Wasserschutzpolizei' },
} as const;
type Station = keyof typeof stations;

// Provider field → output name. Values that were not measured (null) or not "ok" are left out.
const fields = {
  water_temperature: 'water_temperature_c',
  air_temperature: 'air_temperature_c',
  windchill: 'windchill_c',
  wind_speed_avg_10min: 'wind_speed_avg_ms',
  wind_gust_max_10min: 'wind_gust_max_ms',
  wind_force_avg_10min: 'wind_force_bft',
  wind_direction: 'wind_direction_deg',
  barometric_pressure_qfe: 'pressure_station_hpa',
  humidity: 'humidity_percent',
  dew_point: 'dew_point_c',
  precipitation: 'precipitation_mm',
  global_radiation: 'global_radiation_wm2',
  water_level: 'water_level_m_asl',
} as const;

const reading = z.object({
  value: z.json().optional(),
  status: z.string().optional(),
});
const measurements = z.object({
  ok: z.literal(true),
  result: z
    .array(
      z.object({
        station: z.enum(Object.keys(stations) as [Station, ...Station[]]),
        timestamp: z.iso.datetime({ offset: true }),
        values: z.record(z.string(), reading),
      }),
    )
    .min(1),
});

type SensorField = (typeof fields)[keyof typeof fields];
type Observation = Partial<Record<SensorField, number>> & {
  station: (typeof stations)[Station]['name'];
  location: (typeof stations)[Station]['shore'];
  measured_at: string;
  stale: boolean;
};

async function latest(
  call: (url: string) => Promise<JsonValue>,
  station: Station,
): Promise<Observation> {
  const [row] = measurements.parse(await call(`${zurichLakeWeatherBase}/${station}`)).result;
  if (row?.station !== station) throw new Error('Unexpected station');
  const measured = Date.parse(row.timestamp);
  if (measured > Date.now())
    throw new SourceUnavailableError('The provider returned a future measurement time.', dataset);
  const observation: Observation = {
    station: stations[station].name,
    location: stations[station].shore,
    measured_at: new Date(measured).toISOString(),
    stale: Date.now() - measured > staleAfterMs,
  };
  for (const [field, label] of Object.entries(fields)) {
    const { value, status } = row.values[field] ?? {};
    if (typeof value === 'number' && status === 'ok')
      // Drop floating-point noise such as 982.0999999999999.
      observation[label] = Number(value.toFixed(3));
  }
  return observation;
}

export const zurichLakeWeather = {
  latest: operation(
    {
      tool: 'swiss_zurich_lake_weather',
      example: {},
      description:
        'Latest Lake Zürich water and air temperature, wind and pressure at Mythenquai and Tiefenbrunnen, published one to two hours late.',
      coverage: 'Lake Zürich, City of Zürich shore stations',
      freshness: 'live',
      citation: dataset,
      attribution:
        'Stadtpolizei Zürich, Wasserschutzpolizei weather stations, via Open Data Zürich (CC0) and the tecdottir API by metaodi. Fields selected and renamed by this server. Pressure is at station level (QFE).',
    },
    {
      station: z
        .enum(['both', 'mythenquai', 'tiefenbrunnen'])
        .default('both')
        .describe('Mythenquai (west shore) or Tiefenbrunnen (east shore)'),
    },
    async (callApi, { station }) => {
      const selected: Station[] = station === 'both' ? ['mythenquai', 'tiefenbrunnen'] : [station];
      const call = (url: string) => callApi(url, { sort: 'timestamp_cet desc', limit: 1 });
      const observations = await Promise.all(selected.map((s) => latest(call, s)));
      const data = { observations };
      if (!observations.some((o) => Object.values(fields).some((field) => field in o)))
        throw new SourceUnavailableError(
          'No valid measurements were reported by the selected stations.',
          dataset,
        );
      return observations.some((o) => o.stale)
        ? new DataNotice(
            data,
            `At least one station reading is more than ${lakeFreshHours} hours old. Do not describe it as current conditions.`,
          )
        : data;
    },
  ),
};
