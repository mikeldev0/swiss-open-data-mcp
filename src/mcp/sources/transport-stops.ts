import { swissTimeZone } from '@/constants/swiss';
import { departuresExample } from '@/constants/examples';
import { z } from 'zod';
import type { JsonValue } from '@/lib/json';
import { InputError } from '@/mcp/http';
import { departuresTool } from '@/mcp/names';
import { coords, isoDate, resultLimit, term } from '@/mcp/schema';
import { operation, type SourceOperations } from '@/mcp/sources/operation';
import { transportBase, transportModes } from '@/mcp/sources/transport-options';

const localDatetime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2} (?:[01]\d|2[0-3]):[0-5]\d$/)
  .refine((value) => isoDate.safeParse(value.slice(0, 10)).success, 'Use a valid calendar date')
  .describe(`${swissTimeZone} local time, YYYY-MM-DD HH:mm (no UTC offset)`)
  .optional();
const stopNameHint =
  'Stop name. City trams and buses often have their own stop, e.g. Bern, Bahnhof instead of Bern.';
const boardOptions = {
  datetime: localDatetime,
  transportations: transportModes,
  limit: resultLimit,
};

const nullableString = z.string().nullish();
const nullableNumber = z.number().nullish();
const station = z.object({ id: nullableString, name: nullableString });
const stop = z.object({
  station: station.nullish(),
  departure: nullableString,
  arrival: nullableString,
  platform: nullableString,
  delay: nullableNumber,
  prognosis: z
    .object({ arrival: nullableString, departure: nullableString, platform: nullableString })
    .nullish(),
});
const board = z.object({
  station: station.nullish(),
  stationboard: z.array(
    z.object({
      to: nullableString,
      number: nullableString,
      category: nullableString,
      operator: nullableString,
      cancelled: z.boolean().optional(),
      stop: stop.nullish(),
      trip: z.object({ id: z.string(), date: isoDate }).nullish(),
    }),
  ),
});
const locations = z.object({
  stations: z.array(
    station.extend({
      type: z.enum(['station', 'poi', 'address', 'refine']).nullish(),
      score: nullableNumber,
      distance: nullableNumber,
      coordinate: z.object({ x: nullableNumber, y: nullableNumber }).nullish(),
    }),
  ),
});

const stationSummary = (value?: z.output<typeof station> | null) => ({
  id: value?.id,
  name: value?.name,
});

/** The provider answers an unknown stop with a null station and no rows. */
function parseBoard(raw: JsonValue) {
  const result = board.parse(raw);
  if (!result.station && !result.stationboard.length)
    throw new InputError('No public transport stop matches. Check the stop name or ID.');
  return result;
}

type BoardEntry = z.output<typeof board>['stationboard'][number];
const eventType = z.enum(['departure', 'arrival']);
type EventType = z.output<typeof eventType>;

function eventTime(type: EventType, values: Pick<z.output<typeof stop>, EventType>) {
  // Arrival boards may put the board time in the stop's departure field.
  return type === 'arrival' ? (values.arrival ?? values.departure) : values.departure;
}

function eventSummary(entry: BoardEntry, type: EventType) {
  const s = entry.stop ?? {};
  const prognosis = s.prognosis ?? {};
  // On the legacy arrival board, a prognosis without a scheduled arrival is based on request time.
  const placeholderArrival = type === 'arrival' && s.arrival == null && prognosis.arrival != null;
  return {
    station: stationSummary(s.station),
    time: eventTime(type, s),
    predicted_time: placeholderArrival ? null : eventTime(type, prognosis),
    platform: s.platform,
    predicted_platform: prognosis.platform,
    delay: s.delay,
    number: entry.number,
    category: entry.category,
    operator: entry.operator,
    destination: type === 'departure' ? entry.to : undefined,
    cancelled: entry.cancelled,
    trip: entry.trip,
  };
}

export const stopOperations = {
  departures: operation(
    {
      tool: departuresTool,
      example: departuresExample,
      description: 'Get upcoming public transport departures from a Swiss station.',
      coverage: 'Switzerland',
      freshness: 'live',
    },
    { station: term.describe(stopNameHint), ...boardOptions },
    async (api, { station: name, limit, datetime, transportations }) => {
      const result = parseBoard(
        await api(`${transportBase}/stationboard`, {
          station: name,
          limit,
          datetime,
          'transportations[]': transportations,
        }),
      );
      return {
        station: stationSummary(result.station),
        // The provider may return extra rows when several services have the same timestamp.
        departures: result.stationboard.slice(0, limit).map((d) => ({
          to: d.to,
          number: d.number,
          category: d.category,
          station: stationSummary(d.stop?.station),
          departure: d.stop?.departure,
          arrival: d.stop?.arrival,
          platform: d.stop?.platform,
          delay: d.stop?.delay,
        })),
      };
    },
  ),
  station_events: operation(
    {
      tool: 'swiss_station_events',
      example: { station: 'Bern', type: 'arrival', transportations: ['train'], limit: 2 },
      description: 'Get the arrival or departure board for a Swiss public transport stop.',
      coverage: 'Switzerland',
      freshness: 'live',
    },
    {
      station: term.describe(`${stopNameHint} Supply exactly one of station or id.`).optional(),
      id: term.describe('Exact stop ID from transport locations').optional(),
      type: eventType,
      show_cancelled: z.boolean().optional(),
      ...boardOptions,
    },
    async (api, { station: name, id, type, show_cancelled, limit, datetime, transportations }) => {
      if ((name !== undefined) === (id !== undefined)) {
        throw new InputError('Supply exactly one of station or id.');
      }
      const result = parseBoard(
        await api(`${transportBase}/stationboard`, {
          station: name,
          id,
          type,
          showCancelled: show_cancelled ? 1 : undefined,
          limit,
          datetime,
          'transportations[]': transportations,
        }),
      );
      return {
        station: stationSummary(result.station),
        type,
        events: result.stationboard.slice(0, limit).map((entry) => eventSummary(entry, type)),
      };
    },
  ),
  locations: operation(
    {
      tool: 'swiss_transport_locations',
      example: { query: 'Lausanne', type: 'station', limit: 2 },
      description:
        'Find Swiss public transport stops, addresses or points of interest by name or location.',
      coverage: 'Switzerland',
      freshness: 'published',
    },
    {
      query: term.describe('Search text; do not combine with coordinates').optional(),
      latitude: coords.latitude.optional(),
      longitude: coords.longitude.optional(),
      type: z
        .enum(['all', 'station', 'poi', 'address'])
        .default('all')
        .describe(
          'For coordinate searches, station returns stops only; use all to include nearby addresses',
        ),
      limit: resultLimit,
    },
    async (api, { query, latitude, longitude, type, limit }) => {
      const hasCoords = latitude !== undefined && longitude !== undefined;
      if (query === undefined ? !hasCoords : latitude !== undefined || longitude !== undefined) {
        throw new InputError('Provide query alone or both latitude and longitude.');
      }
      if (hasCoords && type !== 'all' && type !== 'station') {
        throw new InputError('Coordinate search accepts type all or station only.');
      }
      const result = locations.parse(
        await api(`${transportBase}/locations`, { query, x: latitude, y: longitude, type }),
      );
      return result.stations.slice(0, limit).map((location) => ({
        ...stationSummary(location),
        type: location.type,
        score: location.score,
        latitude: location.coordinate?.x,
        longitude: location.coordinate?.y,
        distance_m: location.distance == null ? location.distance : Math.round(location.distance),
      }));
    },
  ),
} satisfies SourceOperations;
