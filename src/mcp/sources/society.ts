import { z } from 'zod';
import { resultLimit, term } from '../schema';
import { operation, type SourceOperations } from './operation';

interface Prices {
  unix_seconds: number[];
  price: (number | null)[];
  unit: string;
}
interface Business {
  ID: number;
  BusinessShortNumber: string;
  Title: string;
  BusinessTypeName: string;
  BusinessStatusText: string;
  SubmissionDate: string;
}
interface Ticker {
  last_updated: string;
  quotes: { CHF: { price: number; percent_change_24h: number } };
}
interface FoodProduct {
  product: {
    code: string;
    product_name?: string;
    brands?: string;
    nutrition_grades?: string;
    nutriments?: Record<string, number>;
  };
}

/** OData dates look like "/Date(1796688000000)/". */
const odataDate = (value: string) =>
  new Date(Number(/\d+/.exec(value)?.[0])).toISOString().slice(0, 10);
const per100g = [
  'energy-kcal',
  'fat',
  'saturated-fat',
  'carbohydrates',
  'sugars',
  'proteins',
  'salt',
];

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

export function summarizePrices({ unix_seconds: times, price, unit }: Prices) {
  let latest: { time: Date; price: number } | undefined;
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
    if (!latest || time >= latest.time) latest = { time, price: value };
    min = Math.min(min, value);
    max = Math.max(max, value);
    sum += value;
    count++;
    // Use a weighted mean without summing huge prices or subtracting opposite extremes.
    mean = mean - mean / count + value / count;
  }
  if (!latest) return { unit, latest: null, min: null, max: null, mean: null };
  if (Number.isFinite(sum)) mean = sum / count;
  else mean = Math.min(max, Math.max(min, mean));

  return {
    unit,
    latest: { time: latest.time.toISOString(), price: latest.price },
    min,
    max,
    mean: Math.abs(mean) > Number.MAX_VALUE / 100 ? mean : Math.round(mean * 100) / 100,
  };
}

export const society: Record<string, SourceOperations> = {
  'energy-charts': {
    spot_price: operation(
      {
        tool: 'swiss_electricity_spot_price',
        description: 'Swiss day-ahead electricity spot price today: latest, min, max and mean.',
        coverage: 'Switzerland bidding zone',
        freshness: 'published',
      },
      {},
      async (api) =>
        summarizePrices(await api<Prices>('https://api.energy-charts.info/price', { bzn: 'CH' })),
    ),
  },
  parliament: {
    search_business: operation(
      {
        tool: 'swiss_parliament_search',
        description: 'Search Federal Parliament business (motions, questions, bills) by title.',
        coverage: 'Federal Parliament',
        freshness: 'published',
      },
      { query: term, language: z.enum(['DE', 'FR', 'IT']).default('DE'), limit: resultLimit },
      async (api, { query, language, limit }) =>
        (
          await api<{ d: Business[] }>('https://ws.parlament.ch/odata.svc/Business', {
            // OData string literals escape a quote by doubling it.
            $filter: `substringof('${query.replaceAll("'", "''")}',Title) and Language eq '${language}'`,
            $orderby: 'SubmissionDate desc',
            $top: limit,
            $select:
              'ID,BusinessShortNumber,Title,BusinessTypeName,BusinessStatusText,SubmissionDate',
            $format: 'json',
          })
        ).d.map((b) => ({
          number: b.BusinessShortNumber,
          title: b.Title,
          type: b.BusinessTypeName,
          status: b.BusinessStatusText,
          submitted: odataDate(b.SubmissionDate),
          link: `https://www.parlament.ch/de/ratsbetrieb/suche-curia-vista/geschaeft?AffairId=${b.ID}`,
        })),
    ),
  },
  coinpaprika: {
    bitcoin_chf: operation(
      {
        tool: 'swiss_bitcoin_chf',
        description: 'Bitcoin price in Swiss francs.',
        coverage: 'Global market, quoted in CHF',
        freshness: 'live',
      },
      {},
      async (api) => {
        const x = await api<Ticker>('https://api.coinpaprika.com/v1/tickers/btc-bitcoin', {
          quotes: 'CHF',
        });
        const { price, percent_change_24h } = x.quotes.CHF;
        return {
          price_chf: price,
          change_24h_percent: percent_change_24h,
          updated: x.last_updated,
        };
      },
    ),
  },
  openerz: {
    waste_calendar: operation(
      {
        tool: 'swiss_zurich_waste_calendar',
        description: 'Upcoming waste collection dates in Zürich by postcode.',
        coverage: 'City of Zürich',
        freshness: 'published',
      },
      { zip: z.string().regex(/^80\d{2}$/), limit: resultLimit },
      async (api, { zip, limit }) =>
        (
          await api<{ result: { date: string; waste_type: string }[] }>(
            'https://openerz.metaodi.ch/api/calendar.json',
            { zip, start: new Date().toISOString().slice(0, 10), sort: 'date', limit },
          )
        ).result.map((r) => ({ date: r.date, waste: r.waste_type })),
    ),
  },
  openfoodfacts: {
    product: operation(
      {
        tool: 'swiss_food_product',
        description:
          'Get a food product’s name, brand, Nutri-Score and nutrients per 100 g by barcode; check labels for allergens.',
        coverage: 'Products listed in Open Food Facts',
        freshness: 'published',
      },
      { barcode: z.string().regex(/^\d{8,14}$/) },
      async (api, { barcode }) => {
        const { product: p } = await api<FoodProduct>(
          `https://world.openfoodfacts.org/api/v2/product/${barcode}.json`,
          { fields: 'code,product_name,brands,nutrition_grades,nutriments' },
        );
        return {
          barcode: p.code,
          name: p.product_name,
          brands: p.brands,
          nutri_score: p.nutrition_grades,
          per_100g: Object.fromEntries(per100g.map((k) => [k, p.nutriments?.[`${k}_100g`]])),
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
      { query: term, limit: resultLimit },
      async (api, { query, limit }) =>
        (
          await api<{ query: { search: { title: string; pageid: number }[] } }>(
            'https://als.wikipedia.org/w/api.php',
            { action: 'query', list: 'search', srsearch: query, srlimit: limit, format: 'json' },
          )
        ).query.search.map((d) => ({
          title: d.title,
          link: `https://als.wikipedia.org/?curid=${d.pageid}`,
        })),
    ),
  },
};
