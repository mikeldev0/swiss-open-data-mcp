import { forecastExample } from '@/constants/examples';
import { swissTimeZone } from '@/constants/swiss';
import { z } from 'zod';
import { coords, isoDate } from '@/mcp/schema';
import { DataNotice } from '@/mcp/result';
import { InputError, SourceUnavailableError } from '@/mcp/http';
import { searchLocations } from '@/mcp/sources/location-search';
import { geoSearchDocs } from '@/mcp/geo';
import { operation } from '@/mcp/sources/operation';
import { todayInZurich } from '@/mcp/sources/swiss-date';

const civilTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: swissTimeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
});
const clockHour = z.number().int().min(0).max(23);
const normalize = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
const forecastSlot = z.object({
  time: z.iso.datetime(),
  data: z.object({
    instant: z.object({
      details: z.object({ air_temperature: z.number(), wind_speed: z.number().optional() }),
    }),
    next_1_hours: z
      .object({
        details: z.object({ precipitation_amount: z.number().optional() }),
        summary: z.object({ symbol_code: z.string() }).optional(),
      })
      .optional(),
  }),
});
export const forecastModel = z.object({
  properties: z.object({
    meta: z.object({
      updated_at: z.iso.datetime(),
      units: z.object({
        air_temperature: z.literal('celsius'),
        wind_speed: z.literal('m/s'),
        precipitation_amount: z.literal('mm'),
      }),
    }),
    timeseries: z.array(forecastSlot).min(1),
  }),
});
export type Forecast = z.infer<typeof forecastModel>;
export type ForecastRead = Forecast | 'non-authoritative';
const roundCoord = (coordinate: number) => Math.trunc(coordinate * 10000) / 10000;

function projectSlot(slot: z.infer<typeof forecastSlot>) {
  const { instant, next_1_hours: next } = slot.data;
  return {
    valid_at_utc: slot.time,
    temperature_c: instant.details.air_temperature,
    wind_m_s: instant.details.wind_speed,
    precipitation_mm_next_hour: next?.details.precipitation_amount,
    weather_symbol_next_hour: next?.summary?.symbol_code,
  };
}

/** Match Swiss clock labels, not elapsed hours: a label can occur twice or not at all. */
export function selectHours(
  series: Forecast['properties']['timeseries'],
  date: string,
  hour: number,
  endHour?: number,
) {
  const now = Date.now();
  const isRange = endHour !== undefined;
  const last = endHour ?? hour;
  const missing = new Set(Array.from({ length: last - hour + 1 }, (_, i) => hour + i));
  const available: string[] = [];
  const slots = [];
  for (const slot of series) {
    const instant = Date.parse(slot.time);
    if (instant < now) continue;
    const [day, clock] = civilTime.format(instant).split(' ');
    if (day !== date) continue;
    available.push(slot.time);
    const localHour = Number(clock);
    if (localHour < hour || localHour > last) continue;
    missing.delete(localHour);
    slots.push({ ...projectSlot(slot), ...(isRange && { local_hour: localHour }) });
  }
  return {
    ...(slots.length
      ? { status: 'forecast' }
      : { status: 'no_exact_forecast', available_utc_on_date: available }),
    slots,
    ...(isRange && { end_hour: endHour, missing_hours: [...missing] }),
  };
}

export const hourlyForecast = operation(
  {
    tool: 'swiss_weather_forecast',
    example: forecastExample,
    description:
      'Forecast temperature, wind and next-hour rain in a Swiss municipality for one local hour or a same-day range, not station observations.',
    coverage: 'Swiss municipality centres; global MET Norway forecast, not MeteoSwiss observations',
    freshness: 'estimated',
    citation: 'https://api.met.no/weatherapi/locationforecast/2.0/documentation',
    attribution: `Norwegian Meteorological Institute (MET Norway), Locationforecast 2.0 (CC BY 4.0: https://creativecommons.org/licenses/by/4.0/); municipality coordinates from the Federal Office of Topography swisstopo (${geoSearchDocs}).`,
  },
  {
    locality: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .describe(
        'Municipality name, optionally with canton as returned by the geocoder, e.g. Zürich (ZH).',
      ),
    date: isoDate
      .optional()
      .describe(`Swiss civil date YYYY-MM-DD. Defaults to today in ${swissTimeZone}.`),
    hour: clockHour.describe(`Local clock hour in ${swissTimeZone}.`),
    end_hour: clockHour
      .optional()
      .describe('Last local hour, inclusive, on the same date. Omit for a single hour.'),
  },
  async (api, { locality, date, hour, end_hour }) => {
    if (end_hour !== undefined && end_hour < hour)
      throw new InputError('Choose an end_hour at or after hour on the same date.');
    const when = date ?? todayInZurich();
    const query = locality.replace(/\s*\([A-Z]{2}\)\s*$/i, '');
    const options = await searchLocations(api, { query, kind: 'localities', limit: 10 });
    const matches = options.filter(
      (p) =>
        p.label &&
        [p.label, p.label.replace(/\s*\([A-Z]{2}\)$/, '')].some(
          (s) => normalize(s) === normalize(locality),
        ),
    );
    if (matches.length !== 1)
      return DataNotice.fromSource(
        {
          status: 'choose_locality',
          options: options.flatMap(({ label }) => (label ? [label] : [])),
        },
        geoSearchDocs,
        {
          coverage: 'Swiss municipalities',
          freshness: 'published',
          attribution:
            'Swiss municipality names from the Federal Office of Topography swisstopo (swissBOUNDARIES3D).',
        },
      );
    const place = matches[0]!;
    if (!z.object(coords).safeParse(place).success)
      throw new InputError('Location is outside Swiss coverage.');
    const forecast = await api.forecast(roundCoord(place.latitude), roundCoord(place.longitude));
    if (forecast === 'non-authoritative')
      throw new SourceUnavailableError(
        'MET Norway marked this forecast product version as deprecated or beta (HTTP 203). No forecast returned.',
        'https://docs.api.met.no/doc/StatusCodes',
      );
    const { properties } = forecast;
    return {
      ...selectHours(properties.timeseries, when, hour, end_hour),
      locality: place.label,
      timezone: swissTimeZone,
      date: when,
      hour,
      provider: 'Norwegian Meteorological Institute (MET Norway) / Locationforecast',
      license: 'https://creativecommons.org/licenses/by/4.0/',
      provider_updated_at: properties.meta.updated_at,
    };
  },
);
