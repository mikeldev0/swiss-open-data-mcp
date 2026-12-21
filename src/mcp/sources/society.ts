import { z } from 'zod';
import { InputError, ProviderHttpError, SourceUnavailableError, type Api } from '@/mcp/http';
import { resultLimit, term } from '@/mcp/schema';
import { spotPrice } from '@/mcp/sources/electricity-prices';
import { federalResults } from '@/mcp/sources/federal-votes';
import { operation, type SourceOperations } from '@/mcp/sources/operation';
import { searchBusiness } from '@/mcp/sources/parliament';
import { checkRange, dateRange, pageOffset } from '@/mcp/sources/society-filters';
import { todayInZurich } from '@/mcp/sources/swiss-date';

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

const coinbase = 'https://www.coinbase.com/';
const day = 86_400;

function coinbaseUnavailable(message: string) {
  return new SourceUnavailableError(message, coinbase, 'Provider');
}

// Coinbase's public price history: five-minute reference prices over the last day, newest first.
async function fetchPriceDay(api: Api, base: string, quote: string) {
  try {
    return await api<unknown>(`https://api.coinbase.com/v2/prices/${base}-${quote}/historic`, {
      period: 'day',
    });
  } catch (error) {
    if (!(error instanceof ProviderHttpError) || error.status !== 404) throw error;
    throw new InputError(
      `Coinbase has no ${base}-${quote} price. Start coin_id with the coin's ticker, such as btc-bitcoin.`,
    );
  }
}

/** Points of the requested pair only, newest first; none if the answer is malformed. */
function pricePoints(raw: unknown, base: string, quote: string) {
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
    price: latest.price,
    change_24h_percent: dayChange(latest, baseline),
    updated: new Date(latest.time * 1000).toISOString(),
  };
}

const coinbaseCredit = 'Reference prices from Coinbase, in five-minute steps.';

interface FoodProduct {
  product: {
    code: string;
    product_name?: string;
    brands?: string;
    nutrition_grades?: string;
    nutriments?: Record<string, number>;
    allergens_tags?: string[];
    traces_tags?: string[];
  };
}

const nutrientNames = [
  'energy-kcal',
  'fat',
  'saturated-fat',
  'carbohydrates',
  'sugars',
  'proteins',
  'salt',
];

export const society = {
  'energy-charts': { spot_price: spotPrice },
  parliament: { search_business: searchBusiness },
  votes: { federal_results: federalResults },
  coinbase: {
    ticker: operation(
      {
        tool: 'swiss_crypto_quote',
        description:
          'Get the latest Coinbase reference price and 24-hour change of a cryptocurrency by coin ID (ticker first, such as btc-bitcoin) and currency.',
        coverage: 'Global market, Coinbase reference price',
        freshness: 'live',
        attribution: coinbaseCredit,
      },
      {
        coin_id: z.string().regex(/^[a-z0-9]{1,20}-[a-z0-9-]{1,60}$/),
        quote: z.enum(['CHF', 'EUR', 'USD']).default('CHF'),
      },
      async (api, { coin_id, quote }) => {
        const symbol = coin_id.slice(0, coin_id.indexOf('-')).toUpperCase();
        return { coin_id, symbol, quote, ...(await readQuote(api, symbol, quote)) };
      },
    ),
    bitcoin_chf: operation(
      {
        tool: 'swiss_bitcoin_chf',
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
  },
  openerz: {
    waste_calendar: operation(
      {
        tool: 'swiss_zurich_waste_calendar',
        description:
          'Find waste collection dates by postcode or OpenERZ municipality, including Zürich.',
        coverage: 'Swiss municipalities covered by OpenERZ',
        freshness: 'published',
      },
      {
        zip: z
          .string()
          .regex(/^\d{4}$/)
          .optional(),
        region: z
          .string()
          .regex(/^[a-z][a-z0-9_-]{0,48}$/)
          .optional(),
        area: z
          .string()
          .regex(/^[a-z0-9_-]{1,25}$/)
          .optional(),
        waste_type: z
          .string()
          .regex(/^[a-z_]{1,35}$/)
          .optional(),
        ...dateRange,
        offset: pageOffset,
        limit: resultLimit,
      },
      async (api, { zip, region, area, waste_type, start, end, offset, limit }) => {
        if (!zip && !region)
          throw new InputError('Specify a supported OpenERZ region or postcode.');
        const from = start ?? todayInZurich();
        checkRange(from, end);
        return (
          await api<{ result: { date: string; waste_type: string }[] }>(
            'https://openerz.metaodi.ch/api/calendar.json',
            { zip, region, area, types: waste_type, start: from, end, sort: 'date', offset, limit },
          )
        ).result.map((r) => ({ date: r.date, waste: r.waste_type }));
      },
    ),
  },
  openfoodfacts: {
    product: operation(
      {
        tool: 'swiss_food_product',
        description:
          'Get a food product’s name, brand, Nutri-Score and nutrients per 100 g or 100 ml by barcode; check the label for units and allergens.',
        coverage: 'Products listed in Open Food Facts',
        freshness: 'published',
        attributionFor: ({ barcode }) =>
          `Open Food Facts and its contributors. Database: ODbL 1.0 (https://opendatacommons.org/licenses/odbl/1-0/); individual contents: DbCL 1.0 (https://opendatacommons.org/licenses/dbcl/1-0/). Product: https://world.openfoodfacts.org/product/${barcode}.`,
      },
      { barcode: z.string().regex(/^\d{8,14}$/), include_allergens: z.boolean().default(false) },
      async (api, { barcode, include_allergens }) => {
        const { product: p } = await api<FoodProduct>(
          `https://world.openfoodfacts.org/api/v2/product/${barcode}.json`,
          {
            fields:
              'code,product_name,brands,nutrition_grades,nutriments' +
              (include_allergens ? ',allergens_tags,traces_tags' : ''),
          },
        );
        return {
          barcode: p.code,
          ...(include_allergens
            ? {
                reported_allergens: p.allergens_tags ?? null,
                reported_traces: p.traces_tags ?? null,
                allergen_note:
                  'Absent or empty data does not rule out allergens. Check the package label.',
              }
            : {}),
          name: p.product_name,
          brands: p.brands,
          nutri_score: p.nutrition_grades,
          per_100g: Object.fromEntries(nutrientNames.map((k) => [k, p.nutriments?.[`${k}_100g`]])),
          nutrition_note:
            'Open Food Facts reports per 100 g or 100 ml under the same key. Values are from the source, not verified here. Check the package label for quantities and units.',
        };
      },
    ),
  },
  'als-wikipedia': {
    search: operation(
      {
        tool: 'swiss_alemannic_wikipedia',
        description: 'Search articles in Alemannic (Swiss German) Wikipedia.',
        coverage: 'Alemannic Wikipedia',
        freshness: 'published',
      },
      { query: term, limit: resultLimit, offset: pageOffset },
      async (api, { query, limit, offset }) => {
        const { query: result } = await api<{
          query: {
            searchinfo?: { totalhits?: number };
            search: { title: string; pageid: number }[];
          };
        }>('https://als.wikipedia.org/w/api.php', {
          action: 'query',
          list: 'search',
          srsearch: query,
          srlimit: limit,
          sroffset: offset,
          format: 'json',
        });
        const articles = result.search.map((d) => ({
          title: d.title,
          link: `https://als.wikipedia.org/?curid=${d.pageid}`,
        }));
        return {
          total_matching_records: result.searchinfo?.totalhits ?? articles.length,
          returned: articles.length,
          articles,
        };
      },
    ),
  },
} satisfies Record<string, SourceOperations>;
