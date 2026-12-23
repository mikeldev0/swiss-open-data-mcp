import { connectionDefaultLimit } from '@/constants/providers';
import { commuteInput } from '@/constants/examples';
import type { JsonValue } from '@/lib/json';
import { z } from 'zod';
import {
  InputError,
  isProviderTimeout,
  ProviderHttpError,
  type Api,
  type Params,
} from '@/mcp/http';
import { isoDate, term } from '@/mcp/schema';
import { operation, type SourceOperations } from '@/mcp/sources/operation';
import { transportBase, transportModes } from '@/mcp/sources/transport-options';

const itineraryNumber = z.number().int().min(1).max(6);
const tripParams = {
  from: term.describe(
    'Origin: prefer a public stop name or ID. Also accepts an address or WGS84 latitude,longitude.',
  ),
  to: term.describe(
    'Destination: prefer a public stop name or ID. Also accepts an address or WGS84 latitude,longitude.',
  ),
  via: z.array(term).max(2).optional().describe('Intermediate public stops, in order'),
  date: isoDate.optional().describe('Swiss local date (YYYY-MM-DD); supply with time'),
  time: z
    .string()
    .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
    .optional()
    .describe('Swiss local time (HH:mm); supply with date'),
  arrive_by: z.boolean().optional().describe('Treat date and time as the latest arrival'),
  transportations: transportModes.describe('Allowed modes'),
  walking_speed_kmh: z.number().min(2).max(10).optional(),
  min_transfer_minutes: z.number().int().min(0).max(60).optional(),
  page: z
    .number()
    .int()
    .min(-10)
    .max(10)
    .optional()
    .describe('0 is the first page; negative is earlier'),
};
type TripParams = z.output<z.ZodObject<typeof tripParams>>;

type Stop = {
  station?: { id?: string; name?: string };
  departure?: string;
  arrival?: string;
  platform?: string;
  delay?: number;
};
type Connection = {
  from: Stop;
  to: Stop;
  duration: string;
  transfers: number;
  products: string[];
  // Keep the entire provider object for the fare API, but do not expose sections to callers.
  sections?: {
    departure?: Stop;
    arrival?: Stop;
    journey?: {
      trip?: { id: string; date: string };
      name?: string;
      category?: string;
      number?: string;
      operator?: string;
    } | null;
  }[];
};

const stop = (x?: Stop) => ({
  station: { id: x?.station?.id, name: x?.station?.name },
  departure: x?.departure,
  arrival: x?.arrival,
  platform: x?.platform,
  delay: x?.delay,
});

function checkpoint(value?: Stop) {
  return [value?.station?.id ?? value?.station?.name, value?.departure, value?.arrival];
}

async function summarize({ from, to, duration, transfers, products, sections }: Connection) {
  // Tie the quote to scheduled legs, not to mutable platform, delay or occupancy data.
  const legs = sections?.map(({ departure, arrival, journey }) => [
    checkpoint(departure),
    checkpoint(arrival),
    journey?.trip?.id,
    journey?.trip?.date,
    journey?.name,
    journey?.number,
    journey?.category,
    journey?.operator,
  ]);
  const identity = JSON.stringify([checkpoint(from), checkpoint(to), products, legs]);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity));
  const itinerary_id = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  return { itinerary_id, from: stop(from), to: stop(to), duration, transfers, products };
}

const retryDelaysMs = [200, 400] as const;

function transientFailure(error: unknown) {
  if (error instanceof ProviderHttpError)
    return !error.hasRetryAfter && [502, 503, 504].includes(error.status);
  return error instanceof TypeError || isProviderTimeout(error);
}

// Retry only the fixed GET. Inspect the returned data and request any fare outside this loop.
async function requestConnections(api: Api, query: Params) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await api<{ connections: Connection[] }>(`${transportBase}/connections`, query);
    } catch (error) {
      const delay = retryDelaysMs[attempt];
      if (delay === undefined || !transientFailure(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

async function findTrips(api: Api, params: TripParams, limit: number) {
  if (Boolean(params.date) !== Boolean(params.time) || (params.arrive_by && !params.date)) {
    throw new InputError(
      'Supply date (YYYY-MM-DD) and time (HH:mm) together, including for arrive_by.',
    );
  }
  const { connections } = await requestConnections(api, {
    from: params.from,
    to: params.to,
    limit,
    'via[]': params.via,
    date: params.date,
    time: params.time,
    isArrivalTime: params.arrive_by === undefined ? undefined : Number(params.arrive_by),
    'transportations[]': params.transportations,
    walkingSpeed: params.walking_speed_kmh,
    minTransferTime: params.min_transfer_minutes,
    page: params.page,
  });
  return connections;
}

const faresByClass = z.object({
  full: z.number().min(0).nullish(),
  halfFare: z.number().min(0).nullish(),
});
const quotedFare = z.object({
  currency: z.literal('CHF'),
  product: z.literal('Streckenbillett'),
  fares: z.object({ '2nd': faresByClass.nullish(), '1st': faresByClass.nullish() }),
});

type FareReason =
  | 'itinerary_not_found'
  | 'itinerary_changed'
  | 'fare_not_offered'
  | 'fare_temporarily_unavailable'
  | 'price_unavailable';

const unavailableFare = (reason: FareReason) => ({ fare: null, reason });
const normalizeClass = (value: z.output<typeof faresByClass> | undefined | null) => ({
  full: value?.full ?? null,
  half_fare: value?.halfFare ?? null,
});

function summarizeFare(providerQuote: JsonValue) {
  const quote = quotedFare.safeParse(providerQuote);
  if (!quote.success) return unavailableFare('price_unavailable');
  const { currency, product, fares } = quote.data;
  const secondClass = normalizeClass(fares['2nd']);
  const firstClass = normalizeClass(fares['1st']);
  const prices = [...Object.values(secondClass), ...Object.values(firstClass)];
  if (prices.every((price) => price === null)) return unavailableFare('price_unavailable');
  return {
    fare: {
      binding: false,
      environment: 'integration',
      usage_notice:
        'OJP Fare beta uses integration data, not production prices. Do not use these amounts to budget or buy tickets. The Transport API may reuse a route price for a week.',
      environment_source: 'https://data.opentransportdata.swiss/en/dataset/ojpfare',
      official_ticket_url: 'https://www.sbb.ch/en/offers/point-to-point-ticket',
      currency,
      product,
      passenger: 'adult',
      second_class: secondClass,
      first_class: firstClass,
    },
  };
}

function fareError(error: unknown): FareReason {
  if (!(error instanceof ProviderHttpError)) return 'price_unavailable';
  if (error.status === 400 || error.status === 404) return 'fare_not_offered';
  if (error.status === 429 || error.status === 503) return 'fare_temporarily_unavailable';
  return 'price_unavailable';
}

async function fetchFare(api: Api, connection: Connection) {
  if (!connection.sections?.length) return unavailableFare('fare_not_offered');
  try {
    return summarizeFare(await api.postJson(`${transportBase}/fare`, connection));
  } catch (error) {
    // A fare quota/network or provider error must not discard the itinerary.
    return unavailableFare(fareError(error));
  }
}

export const tripOperations = {
  connections: operation(
    {
      tool: 'swiss_transport_connections',
      example: commuteInput,
      description: 'Plan Swiss public transport trips by departure or arrival time.',
      coverage: 'Switzerland',
      freshness: 'live',
    },
    { ...tripParams, limit: itineraryNumber.default(connectionDefaultLimit) },
    async (api, { limit, ...params }) =>
      Promise.all((await findTrips(api, params, limit)).slice(0, limit).map(summarize)),
  ),
  fare_for_itinerary: operation(
    {
      tool: 'swiss_transport_fare',
      example: { from: 'Zürich HB', to: 'Winterthur' },
      description:
        'Look up a Swiss adult point-to-point OJP integration test fare, not for budgeting or buying; no saver fares or seat availability.',
      coverage: 'Switzerland',
      freshness: 'estimated',
      citation: 'https://transport.opendata.ch/docs.html#fare',
    },
    {
      ...tripParams,
      itinerary_number: itineraryNumber
        .default(1)
        .describe(
          '1-based result position. Without an ID, selects a fresh result on the first page.',
        ),
      search_limit: itineraryNumber
        .optional()
        .describe(
          `Limit from the connections search (${connectionDefaultLimit} if omitted there). Required on a nonzero page.`,
        ),
      expected_itinerary_id: z
        .string()
        .regex(/^[a-f0-9]{64}$/)
        .optional()
        .describe('Itinerary ID from the connections result. Required on a nonzero page.'),
    },
    async (api, { itinerary_number, search_limit, expected_itinerary_id, ...params }) => {
      // The provider defines each page relative to its page size.
      if (params.page && (search_limit === undefined || expected_itinerary_id === undefined)) {
        throw new InputError(
          `For a nonzero page, list connections again and pass its limit as search_limit (default ${connectionDefaultLimit}) and the selected itinerary_id as expected_itinerary_id.`,
        );
      }
      const limit = search_limit ?? itinerary_number;
      if (itinerary_number > limit) {
        throw new InputError('itinerary_number must be within search_limit.');
      }
      const connection = (await findTrips(api, params, limit))[itinerary_number - 1];
      if (!connection) return { itinerary: null, ...unavailableFare('itinerary_not_found') };
      const itinerary = await summarize(connection);
      if (expected_itinerary_id !== undefined && itinerary.itinerary_id !== expected_itinerary_id) {
        return { itinerary, ...unavailableFare('itinerary_changed') };
      }
      return { itinerary, ...(await fetchFare(api, connection)) };
    },
  ),
} satisfies SourceOperations;
