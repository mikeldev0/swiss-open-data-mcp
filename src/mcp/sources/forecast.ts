import { z } from 'zod';
import { coords, isoDate } from '@/mcp/schema';
import { InputError } from '@/mcp/http';
import { searchLocations } from '@/mcp/sources/location-search';
import { operation } from '@/mcp/sources/operation';
import { todayInZurich } from '@/mcp/sources/swiss-date';

const timezone = 'Europe/Zurich';
const civilTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: timezone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
});
const localKey = (time: string) => civilTime.format(new Date(time));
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

export const hourlyForecast = operation(
  {
    tool: 'swiss_weather_forecast',
    description:
      'Forecast temperature, wind and next-hour rain for a Swiss municipality at a local date and hour, not a current station observation.',
    coverage: 'Swiss municipality centres; global MET Norway forecast, not MeteoSwiss observations',
    freshness: 'estimated',
    citation: 'https://api.met.no/weatherapi/locationforecast/2.0/documentation',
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
      .describe('Swiss civil date YYYY-MM-DD. Defaults to today in Europe/Zurich.'),
    hour: z.number().int().min(0).max(23).describe('Local clock hour 0–23 in Europe/Zurich.'),
  },
  async (api, { locality, date, hour }) => {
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
      return { status: 'choose_locality', options: options.map((p) => p.label).filter(Boolean) };
    const place = matches[0]!;
    if (!z.object(coords).safeParse(place).success)
      throw new InputError('Location is outside Swiss coverage.');
    const { properties } = await api.forecast(
      roundCoord(place.latitude),
      roundCoord(place.longitude),
    );
    const key = when + ' ' + String(hour).padStart(2, '0');
    const now = Date.now();
    const future = properties.timeseries.filter((s) => Date.parse(s.time) >= now);
    const slots = future.filter((s) => localKey(s.time) === key).map(projectSlot);
    return {
      status: slots.length ? 'forecast' : 'no_exact_forecast',
      locality: place.label,
      timezone,
      date: when,
      hour,
      provider: 'Norwegian Meteorological Institute (MET Norway) / Locationforecast',
      license: 'https://creativecommons.org/licenses/by/4.0/',
      provider_updated_at: properties.meta.updated_at,
      slots,
      ...(!slots.length && {
        available_utc_on_date: future
          .filter((s) => localKey(s.time).startsWith(when))
          .map((s) => s.time),
      }),
    };
  },
);
