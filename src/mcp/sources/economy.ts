import { z } from 'zod';
import { InputError, type Api } from '../http';
import { operation, type SourceOperations } from './operation';

interface Series {
  metadata: { key: string; unit?: string };
  values: { date: string; value: number }[];
}

/** First month (YYYY-MM) of a window that ends this month. */
export function monthsAgo(months: number, today = new Date()): string {
  const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - months + 1, 1));
  return start.toISOString().slice(0, 7);
}

/** One SNB data cube from `fromDate`; series are keyed like `EPB@SNB.devkum{M0,EUR1}`. */
async function cube(api: Api, id: string, fromDate: string): Promise<Series[]> {
  return (
    await api<{ timeseries: Series[] }>(`https://data.snb.ch/api/cube/${id}/data/json/en`, {
      fromDate,
    })
  ).timeseries;
}

const pick = (series: Series[], dimension: string) =>
  series.find((s) => s.metadata.key.endsWith(`{${dimension}}`))?.values ?? [];
/** Monthly figures appear one or two months late, so ask for a wider window and keep the last n. */
const publicationLag = 3;
const recent = <T>(values: T[], n: number) => values.slice(-n);
const months = z
  .number()
  .int()
  .min(1)
  .max(24)
  .default(3)
  .describe('Latest published months to return');
const snb = { coverage: 'Switzerland', freshness: 'published' } as const;

export const economy: Record<string, SourceOperations> = {
  snb: {
    exchange_rates: operation(
      {
        tool: 'swiss_exchange_rates',
        description: 'Get monthly average exchange rates in Swiss francs published by the SNB.',
        ...snb,
        citation: 'https://data.snb.ch/en/topics/ziredev/cube/devkum',
      },
      {
        currency: z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^[A-Z]{3}$/)
          .describe('ISO code, e.g. EUR, USD, GBP, JPY'),
        months,
      },
      async (api, { currency, months: n }) => {
        const series = await cube(api, 'devkum', monthsAgo(n + publicationLag));
        for (const units of [1, 100]) {
          const values = recent(pick(series, `M0,${currency}${units}`), n);
          if (values.length)
            return values.map(({ date, value }) => ({ month: date, chf: value, per: units }));
        }
        throw new InputError(`The SNB does not publish a monthly rate for ${currency}.`);
      },
    ),
    consumer_prices: operation(
      {
        tool: 'swiss_consumer_prices',
        description: 'Get the Swiss consumer price index and annual inflation by month.',
        ...snb,
        citation: 'https://data.snb.ch/en/topics/uvo/cube/plkopr',
      },
      { months },
      async (api, { months: n }) => {
        const series = await cube(api, 'plkopr', monthsAgo(n + publicationLag));
        const inflation = new Map(pick(series, 'VVP').map(({ date, value }) => [date, value]));
        return recent(pick(series, 'LD2010100'), n).map(({ date, value }) => ({
          month: date,
          index: value,
          inflation_percent: inflation.get(date),
        }));
      },
    ),
    policy_rate: operation(
      {
        tool: 'swiss_policy_rate',
        description: 'Get the latest SNB policy rate and SARON fixing.',
        ...snb,
        citation: 'https://data.snb.ch/en/topics/ziredev/cube/snbgwdzid',
      },
      {},
      async (api) => {
        const from = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);
        const series = await cube(api, 'snbgwdzid', from);
        const latest = (dimension: string) => pick(series, dimension).at(-1) ?? null;
        return { policy_rate_percent: latest('LZ'), saron_percent: latest('SARON') };
      },
    ),
  },
};
