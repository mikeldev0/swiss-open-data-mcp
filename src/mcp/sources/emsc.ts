import { z } from 'zod';
import { InputError, ProviderHttpError } from '@/mcp/http';
import { isoDate, resultLimit } from '@/mcp/schema';
import type { Action } from '@/mcp/sources';
import { operation } from '@/mcp/sources/operation';
import { checkRange } from '@/mcp/sources/society-filters';

const maxDays = 31;
const bounds = { minlatitude: 45.8, minlongitude: 5.9, maxlatitude: 47.9, maxlongitude: 10.6 };

const event = z.object({
  type: z.literal('Feature'),
  id: z.string().min(1).max(64),
  properties: z.object({
    time: z.iso.datetime(),
    lat: z.number().min(bounds.minlatitude).max(bounds.maxlatitude),
    lon: z.number().min(bounds.minlongitude).max(bounds.maxlongitude),
    depth: z.number().nullable(),
    mag: z.number(),
    magtype: z.string().min(1).max(24),
    evtype: z.string().min(1).max(20),
  }),
});

const catalogue = z.object({
  type: z.literal('FeatureCollection'),
  metadata: z.object({ count: z.int().nonnegative() }),
  features: z.array(event).max(10),
});

const emscEvents = operation(
  {
    tool: 'swiss_emsc_seismic_events',
    description: `Find recent EMSC seismic events in and around Switzerland by UTC dates (up to ${maxDays} days) and minimum magnitude. Not the Swiss SED catalogue or an alert service.`,
    coverage: `EMSC catalogue, WGS84 box ${bounds.minlatitude}–${bounds.maxlatitude}°N, ${bounds.minlongitude}–${bounds.maxlongitude}°E. Includes neighbouring countries; not exhaustive.`,
    freshness: 'published',
    citation: 'https://www.seismicportal.eu/fdsn-wsevent.html',
    attribution:
      'EMSC-CSEM SeismicPortal, FDSN Earthquake Parameters (CC BY 4.0: https://creativecommons.org/licenses/by/4.0/). Filtered and reformatted.',
  },
  {
    from_date: isoDate.describe('First UTC date, inclusive.'),
    to_date: isoDate.describe('Last UTC date, inclusive. No future dates.'),
    min_magnitude: z.number().min(0).max(10).default(2),
    limit: resultLimit.describe('Maximum events, newest first.'),
  },
  async (api, { from_date, to_date, min_magnitude, limit }) => {
    checkRange(from_date, to_date, maxDays);
    if (to_date > new Date().toISOString().slice(0, 10))
      throw new InputError('Use past or current UTC dates.');
    const query = {
      format: 'json',
      starttime: from_date,
      endtime: to_date + 'T23:59:59.999999',
      ...bounds,
      minmagnitude: min_magnitude,
      limit,
      orderby: 'time',
      nodata: 204,
    };
    try {
      const { data } = await api(
        'https://www.seismicportal.eu/fdsnws/event/1/query',
        query,
        'publication',
      );
      const { metadata, features } = catalogue.parse(data);
      if (metadata.count !== features.length || features.length > limit)
        throw new Error('Invalid EMSC event count.');
      return features.map(({ id, properties }) => {
        const date = properties.time.slice(0, 10);
        if (date < from_date || date > to_date || properties.mag < min_magnitude)
          throw new Error('EMSC event outside requested range.');
        return {
          id,
          time_utc: properties.time,
          latitude: properties.lat,
          longitude: properties.lon,
          // EMSC geometry stores elevation; the signed depth field has the opposite sign.
          depth_km: properties.depth,
          magnitude: properties.mag,
          magnitude_type: properties.magtype,
          event_type_code: properties.evtype,
        };
      });
    } catch (error) {
      // The shared publication reader rejects non-200 responses, including FDSN no-data.
      if (error instanceof ProviderHttpError && error.status === 204) return [];
      throw error;
    }
  },
);

export const directoryEmsc: { title: string; action: Action } = {
  title: 'Find EMSC seismic events near Switzerland',
  action: { ...emscEvents, source: 'emsc', operation: 'events' },
};
