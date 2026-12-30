import { energyChartsPriceUrl, energyChartsSource } from '@/constants/providers';
import { DataNotice } from '@/mcp/result';
import { swissDay } from '@/mcp/sources/smard';
import {
  InputError,
  transientReadError,
  ProviderHttpError,
  SourceUnavailableError,
  type Api,
} from '@/mcp/http';
import { operation } from '@/mcp/sources/operation';
import { checkRange, dateRange } from '@/mcp/sources/society-filters';

interface Prices {
  unix_seconds: (number | null)[];
  price: (number | null)[];
  unit: string;
}

const isFiniteNumber = (value: number | null | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value);

type PricePoint = { time: Date; price: number };
function latestElapsed(previous: PricePoint | undefined, time: Date, price: number, now: number) {
  return time.getTime() <= now && (!previous || time >= previous.time) ? { time, price } : previous;
}

export function summarizePrices({ unix_seconds: times, price, unit }: Prices) {
  const now = Date.now();
  let latest: PricePoint | undefined;
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  let mean = 0;
  let count = 0;
  for (let i = 0; i < Math.min(times.length, price.length); i++) {
    const timestamp = times[i];
    const value = price[i];
    if (!isFiniteNumber(value) || !isFiniteNumber(timestamp)) continue;
    const time = new Date(timestamp * 1000);
    if (!Number.isFinite(time.getTime())) continue;
    latest = latestElapsed(latest, time, value, now);
    min = Math.min(min, value);
    max = Math.max(max, value);
    sum += value;
    count++;
    // Use a weighted mean without summing huge prices or subtracting opposite extremes.
    mean = mean - mean / count + value / count;
  }
  if (!count) return { unit, latest: null, min: null, max: null, mean: null };
  if (Number.isFinite(sum)) mean = sum / count;
  else mean = Math.min(max, Math.max(min, mean));

  return {
    unit,
    latest: latest ? { time: latest.time.toISOString(), price: latest.price } : null,
    min,
    max,
    mean: Math.abs(mean) > Number.MAX_VALUE / 100 ? mean : Math.round(mean * 100) / 100,
  };
}

export function energyChartsUnavailable(message: string) {
  return new SourceUnavailableError(message, energyChartsSource, 'Provider');
}

export const waitAtLeast = (seconds: number) =>
  `Wait at least ${seconds} ${seconds === 1 ? 'second' : 'seconds'} before retrying.`;

export function energyChartsThrottled(seconds?: number) {
  return energyChartsUnavailable(
    `Energy-Charts HTTP 429: the provider rate limit was reached. ${
      seconds ? waitAtLeast(seconds) : 'Retry later.'
    }`,
  );
}

/** Per isolate: after a 429 with Retry-After, answer locally instead of calling again early. */
let retryAt = 0;
async function readPrices(api: Api, start?: string, end?: string) {
  const wait = Math.ceil((retryAt - Date.now()) / 1000);
  if (wait > 0) throw energyChartsThrottled(wait);
  try {
    return await api<Prices>(energyChartsPriceUrl, { bzn: 'CH', start, end });
  } catch (error) {
    if (!(error instanceof ProviderHttpError) || error.status !== 429) throw error;
    if (error.retryAfterSeconds) retryAt = Date.now() + error.retryAfterSeconds * 1000;
    throw energyChartsThrottled(error.retryAfterSeconds);
  }
}

export const spotPrice = operation(
  {
    tool: 'swiss_electricity_spot_price',
    example: {},
    description:
      'Swiss day-ahead spot prices: latest elapsed delivery interval and statistics across the published period.',
    coverage: 'Switzerland bidding zone',
    freshness: 'published',
  },
  dateRange,
  async (api, { start, end }) => {
    if (!!start !== !!end) throw new InputError('Specify both start and end, or neither.');
    checkRange(start, end, 31);
    try {
      return summarizePrices(await readPrices(api, start, end));
    } catch (error) {
      // A single Swiss day cannot replace a caller's requested date range.
      if (start || !transientReadError(error)) throw error;
      return fallbackDay(api);
    }
  },
);

async function fallbackDay(api: Api) {
  const day = await swissDay(api).catch(() => undefined);
  if (!day)
    throw energyChartsUnavailable(
      'No verified Swiss interval prices available from Energy-Charts or SMARD. Daily averages only: https://www.bfe-ogd.ch/ogd106_preise_strom_boerse.csv',
    );
  return DataNotice.fromSource({ day: day.day, ...summarizePrices(day.curve) }, day.url, {
    coverage: 'Swiss bidding zone, current Europe/Zurich delivery day only',
    freshness: 'published',
    attribution:
      'Bundesnetzagentur | SMARD.de (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/). Energy-Charts unavailable. Swiss quarter-hours selected and summarized by Swiss Open Data MCP.',
  });
}
