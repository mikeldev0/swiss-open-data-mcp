import { coinbasePricesBase } from '@/constants/providers';
import { type JsonValue } from '@/lib/json';
import { z } from 'zod';
import { InputError, ProviderHttpError, SourceUnavailableError, type Api } from '@/mcp/http';
import { operation } from '@/mcp/sources/operation';

const pricePoint = z.object({
  price: z.string().regex(/^\d{1,20}(?:\.\d{1,40})?$/),
  time: z.string().regex(/^\d{9,11}$/),
});
const priceDay = z.object({
  data: z.object({
    base: z.string(),
    currency: z.string(),
    prices: z.array(pricePoint).min(1).max(2000),
  }),
});

const site = 'https://www.coinbase.com/';
const day = 86_400;

// Exact CoinPaprika IDs that callers used before, kept for major coins Coinbase prices. Each ID's
// prefix is its Coinbase ticker. A free-form suffix is not an asset identity, so nothing else passes.
const legacyIds = [
  'btc-bitcoin',
  'eth-ethereum',
  'usdt-tether',
  'xrp-xrp',
  'usdc-usd-coin',
  'sol-solana',
  'doge-dogecoin',
  'ada-cardano',
  'link-chainlink',
  'xlm-stellar',
  'bch-bitcoin-cash',
  'ltc-litecoin',
  'avax-avalanche',
  'dot-polkadot',
];
const coinId = z
  .string()
  .regex(new RegExp(`^(?:[A-Za-z0-9]{1,20}|${legacyIds.join('|')})$`), 'Use a Coinbase ticker.')
  .describe(
    'Coinbase ticker, e.g. BTC or BCH. Legacy IDs of major coins, like sol-solana, work too.',
  );

function coinbaseUnavailable(message: string) {
  return new SourceUnavailableError(message, site, 'Provider');
}

// Coinbase's public price history: five-minute reference prices over the last day, newest first.
async function fetchPriceDay(api: Api, base: string, quote: string) {
  try {
    return await api(`${coinbasePricesBase}${base}-${quote}/historic`, {
      period: 'day',
    });
  } catch (error) {
    if (!(error instanceof ProviderHttpError) || error.status !== 404) throw error;
    throw new InputError(
      `Coinbase has no ${base}-${quote} price. Check the Coinbase ticker and quote currency.`,
    );
  }
}

/** Points of the requested pair only, newest first; none if the answer is malformed. */
function pricePoints(raw: JsonValue, base: string, quote: string) {
  const history = priceDay.safeParse(raw).data?.data;
  if (history?.base !== base || history.currency !== quote) return [];
  return history.prices
    .map(({ price, time }) => ({ price: Number(price), time: Number(time) }))
    .toSorted((a, b) => b.time - a.time);
}

type PricePoint = ReturnType<typeof pricePoints>[number];
function dayChange(latest: PricePoint, baseline: PricePoint) {
  if (latest.time - baseline.time < day - 3600 || baseline.price <= 0) return null;
  return Math.round((latest.price / baseline.price - 1) * 10_000) / 100;
}

/** The newest point is the quote; the oldest, about a day earlier, is the 24-hour baseline. */
async function readQuote(api: Api, base: string, quote: string) {
  const points = pricePoints(await fetchPriceDay(api, base, quote), base, quote);
  const latest = points[0];
  const baseline = points.at(-1);
  if (!latest || !baseline)
    throw coinbaseUnavailable('Coinbase returned an invalid or incomplete price history.');
  const age = Date.now() / 1000 - latest.time;
  if (age > 3 * 3600 || age < -300) throw coinbaseUnavailable('Coinbase returned no recent price.');
  return {
    // Drop floating-point noise; significant digits keep very small prices intact.
    price: Number(latest.price.toPrecision(14)),
    change_24h_percent: dayChange(latest, baseline),
    updated: new Date(latest.time * 1000).toISOString(),
  };
}

const coinbaseCredit = 'Reference prices from Coinbase, in five-minute steps.';

export const coinbase = {
  ticker: operation(
    {
      tool: 'swiss_crypto_quote',
      example: { coin_id: 'btc-bitcoin' },
      description:
        'Get the latest Coinbase reference price and 24-hour change by Coinbase ticker and quote currency.',
      coverage: 'Global market, Coinbase reference price',
      freshness: 'live',
      attribution: coinbaseCredit,
    },
    {
      coin_id: coinId,
      quote: z.enum(['CHF', 'EUR', 'USD']).default('CHF'),
    },
    async (api, { coin_id, quote }) => {
      const symbol = coin_id.replace(/-.*/, '').toUpperCase();
      return {
        coin_id: coin_id.includes('-') ? coin_id : symbol,
        symbol,
        quote,
        ...(await readQuote(api, symbol, quote)),
      };
    },
  ),
  bitcoin_chf: operation(
    {
      tool: 'swiss_bitcoin_chf',
      example: {},
      description: 'Bitcoin price in Swiss francs.',
      coverage: 'Global market, Coinbase reference price in CHF',
      freshness: 'live',
      attribution: coinbaseCredit,
    },
    {},
    async (api) => {
      const { price, change_24h_percent, updated } = await readQuote(api, 'BTC', 'CHF');
      return { price_chf: price, change_24h_percent, updated };
    },
  ),
};
