import { z } from 'zod';
import { CachedData, ProviderHttpError, SourceUnavailableError, type Api } from '@/mcp/http';
import { spotPrice, summarizePrices } from '@/mcp/sources/electricity-prices';
import { operation } from '@/mcp/sources/operation';
import { todayInZurich } from '@/mcp/sources/swiss-date';

const source = 'https://api.energy-charts.info/';
const endpoint = source + 'price';
const license = 'CC BY 4.0 (creativecommons.org/licenses/by/4.0) from Bundesnetzagentur | SMARD.de';
const publication = z.strictObject({
  license_info: z.literal(license),
  deprecated: z.literal(false),
  unit: z.literal('EUR / MWh'),
  unix_seconds: z.array(z.int().positive().max(4_102_444_800)).min(92).max(100),
  price: z.array(z.number()).min(92).max(100),
});

type Curve = z.infer<typeof publication>;
const zurich = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' });
const dayOf = (seconds: number) => zurich.format(seconds * 1000);

// A complete Swiss delivery day has 92, 96 or 100 quarter-hours across clock changes.
function coversDay({ price, unix_seconds: times }: Curve, day: string) {
  const first = times[0];
  const last = times.at(-1);
  if (!first || !last || price.length !== times.length) return false;
  return (
    dayOf(first - 1) !== day &&
    dayOf(first) === day &&
    dayOf(last) === day &&
    dayOf(last + 900) !== day &&
    first % 900 === 0 &&
    times.every((time, index) => time === first + index * 900)
  );
}

function unavailable(message: string) {
  return new SourceUnavailableError(message, source, 'Provider');
}

async function verifiedDay(api: Api, day: string) {
  const { data } = await api(endpoint, { bzn: 'CH', start: day, end: day }, 'publication');
  const parsed = publication.safeParse(data);
  if (!parsed.success || !coversDay(parsed.data, day) || todayInZurich() !== day)
    throw unavailable('Unverified Swiss day-ahead prices or licence. No prices returned.');
  return { day, received: Date.now(), curve: parsed.data };
}

// The two private review profiles share one day in a single process. This
// is not a distributed budget: don't promote without coordinating Lite/Full.
let cached: { day: string; received: number; curve: Curve } | undefined;
let nextRequest = 0;
async function readDay(api: Api, day: string) {
  const now = Date.now();
  if (cached?.day === day && cached.received <= now && now - cached.received < 900_000)
    return cached;
  if (now < nextRequest) {
    throw unavailable(
      `Wait at least ${Math.ceil((nextRequest - now) / 1000)} seconds before retrying.`,
    );
  }
  nextRequest = now + 60_000;
  try {
    cached = await verifiedDay(api, day);
    return cached;
  } catch (error) {
    if (!(error instanceof ProviderHttpError) || error.status !== 429) throw error;
    const wait = Math.max(error.retryAfterSeconds ?? 60, 60);
    nextRequest = Date.now() + wait * 1000;
    throw unavailable(`Energy-Charts HTTP 429: wait at least ${wait} seconds before retrying.`);
  }
}

export const directorySpotPrice = operation(
  {
    tool: spotPrice.tool,
    description:
      'Swiss day-ahead wholesale electricity prices for today in Europe/Zurich: latest elapsed quarter-hour and daily statistics. Not a household tariff.',
    coverage: spotPrice.coverage,
    freshness: 'published',
    citation: source,
    attribution:
      'Bundesnetzagentur | SMARD.de via Energy-Charts.info, CH day-ahead wholesale prices in EUR/MWh (CC BY 4.0: https://creativecommons.org/licenses/by/4.0/). Swiss Open Data MCP selects the latest elapsed interval and computes the daily minimum, maximum and mean.',
  },
  {},
  async (api) => {
    const { curve, day, received } = await readDay(api, todayInZurich());
    return new CachedData(
      { day, ...summarizePrices(curve), license_info: curve.license_info },
      received,
    );
  },
);
