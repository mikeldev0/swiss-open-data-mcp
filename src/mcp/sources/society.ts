import { z } from 'zod';
import { InputError, ProviderHttpError, SourceUnavailableError, type Api } from '@/mcp/http';
import { resultLimit, term } from '@/mcp/schema';
import { spotPrice } from '@/mcp/sources/electricity-prices';
import { operation, type SourceOperations } from '@/mcp/sources/operation';
import { searchBusiness } from '@/mcp/sources/parliament';
import { checkRange, dateRange, pageOffset } from '@/mcp/sources/society-filters';
import { todayInZurich } from '@/mcp/sources/swiss-date';

const tickerSchema = z.object({
  id: z.string().optional(),
  last_updated: z.iso.datetime({ offset: true }),
  quotes: z.record(
    z.string(),
    z.object({
      price: z.number().nonnegative(),
      percent_change_24h: z.number().nullish(),
    }),
  ),
});

async function readTicker(api: Api, id: string, quote: string) {
  try {
    const raw = await api<unknown>(`https://api.coinpaprika.com/v1/tickers/${id}`, {
      quotes: quote,
    });
    const ticker = tickerSchema.safeParse(raw).data;
    const value = ticker?.quotes[quote];
    if (!ticker || !value || (ticker.id !== undefined && ticker.id !== id))
      throw new SourceUnavailableError(
        'CoinPaprika returned an invalid or incomplete quote.',
        'https://coinpaprika.com/api',
        'Provider',
      );
    return { ...value, updated: ticker.last_updated };
  } catch (error) {
    if (!(error instanceof ProviderHttpError) || error.status !== 402) throw error;
    throw new SourceUnavailableError(
      'CoinPaprika HTTP 402: quote unavailable. The provider may have reached a quota or restricted this data by plan. Do not retry automatically or ask the user for credentials.',
      'https://coinpaprika.com/api',
      'Provider',
    );
  }
}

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
  coinpaprika: {
    ticker: operation(
      {
        tool: 'swiss_crypto_quote',
        description: 'Get the latest cryptocurrency quote by CoinPaprika coin ID and currency.',
        coverage: 'Global market',
        freshness: 'live',
      },
      {
        coin_id: z.string().regex(/^[a-z0-9]{1,20}-[a-z0-9-]{1,60}$/),
        quote: z.enum(['CHF', 'EUR', 'USD']).default('CHF'),
      },
      async (api, { coin_id, quote }) => {
        const { price, percent_change_24h, updated } = await readTicker(api, coin_id, quote);
        return {
          coin_id,
          quote,
          price,
          change_24h_percent: percent_change_24h ?? null,
          updated,
        };
      },
    ),
    bitcoin_chf: operation(
      {
        tool: 'swiss_bitcoin_chf',
        description: 'Bitcoin price in Swiss francs.',
        coverage: 'Global market, quoted in CHF',
        freshness: 'live',
      },
      {},
      async (api) => {
        const { price, percent_change_24h, updated } = await readTicker(api, 'btc-bitcoin', 'CHF');
        return {
          price_chf: price,
          change_24h_percent: percent_change_24h,
          updated,
        };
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
