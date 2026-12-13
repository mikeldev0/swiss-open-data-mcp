import { z } from 'zod';
import { InputError } from '@/mcp/http';
import { isoDate, resultLimit, term } from '@/mcp/schema';
import { operation, type SourceOperations } from '@/mcp/sources/operation';
import { todayInZurich } from '@/mcp/sources/swiss-date';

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
  quotes: Record<string, { price: number; percent_change_24h: number }>;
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

/** OData dates look like "/Date(1796688000000)/". */
const odataDate = (value: string) =>
  new Date(Number(/-?\d+/.exec(value)?.[0])).toISOString().slice(0, 10);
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

type PricePoint = { time: Date; price: number };
function latestElapsed(previous: PricePoint | undefined, time: Date, price: number, now: number) {
  return time.getTime() <= now && (!previous || time >= previous.time) ? { time, price } : previous;
}
export function summarizePrices({ unix_seconds: times, price, unit }: Prices) {
  const now = Date.now();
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

const pageOffset = z.number().int().min(0).max(1000).optional();
const range = { start: isoDate.optional(), end: isoDate.optional() };
function checkRange(start?: string, end?: string, maxDays?: number) {
  if (
    start &&
    end &&
    (start > end || (maxDays && (Date.parse(end) - Date.parse(start)) / 86400000 >= maxDays))
  )
    throw new InputError('Invalid or excessively long date range.');
}
const numericId = z.number().int().min(1).max(2147483647).optional();
export const society = {
  'energy-charts': {
    spot_price: operation(
      {
        tool: 'swiss_electricity_spot_price',
        description:
          'Swiss day-ahead spot prices: latest elapsed delivery interval and statistics across the published period.',
        coverage: 'Switzerland bidding zone',
        freshness: 'published',
      },
      range,
      async (api, { start, end }) => {
        if (!!start !== !!end) throw new InputError('Specify both start and end, or neither.');
        checkRange(start, end, 31);
        return summarizePrices(
          await api<Prices>('https://api.energy-charts.info/price', { bzn: 'CH', start, end }),
        );
      },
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
      {
        query: term.optional(),
        language: z.enum(['DE', 'FR', 'IT']).default('DE'),
        limit: resultLimit,
        id: numericId,
        business_number: z
          .string()
          .regex(/^\d{2}\.\d{3,5}$/)
          .optional(),
        type_id: numericId,
        status_id: numericId,
        council_id: numericId,
        ...range,
        offset: pageOffset,
      },
      async (
        api,
        {
          query,
          language,
          limit,
          id,
          business_number,
          type_id,
          status_id,
          council_id,
          start,
          end,
          offset,
        },
      ) => {
        checkRange(start, end);
        const filters: string[] = [];
        if (query) filters.push(`substringof('${query.replaceAll("'", "''")}',Title)`);
        if (id) filters.push(`ID eq ${id}`);
        if (business_number) filters.push(`BusinessShortNumber eq '${business_number}'`);
        if (type_id) filters.push(`BusinessType eq ${type_id}`);
        if (status_id) filters.push(`BusinessStatus eq ${status_id}`);
        if (council_id) filters.push(`SubmissionCouncil eq ${council_id}`);
        if (start) filters.push(`SubmissionDate ge datetime'${start}T00:00:00'`);
        if (end) filters.push(`SubmissionDate le datetime'${end}T23:59:59'`);
        if (!filters.length)
          throw new InputError('Specify a title, identifier, date or subject filter.');
        filters.push(`Language eq '${language}'`);
        return (
          await api<{ d: Business[] }>('https://ws.parlament.ch/odata.svc/Business', {
            $filter: filters.join(' and '),
            $skip: offset,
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
        }));
      },
    ),
  },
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
        const ticker = await api<Ticker>(`https://api.coinpaprika.com/v1/tickers/${coin_id}`, {
          quotes: quote,
        });
        const data = ticker.quotes[quote];
        return {
          coin_id,
          quote,
          price: data?.price ?? null,
          change_24h_percent: data?.percent_change_24h ?? null,
          updated: ticker.last_updated,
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
        const x = await api<Ticker>('https://api.coinpaprika.com/v1/tickers/btc-bitcoin', {
          quotes: 'CHF',
        });
        const chf = x.quotes.CHF;
        if (!chf) throw new Error('Provider did not return a CHF quote');
        const { price, percent_change_24h } = chf;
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
        ...range,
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
          'Get a food product’s name, brand, Nutri-Score and nutrients per 100 g by barcode; check labels for allergens.',
        coverage: 'Products listed in Open Food Facts',
        freshness: 'published',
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
      { query: term, limit: resultLimit, offset: pageOffset },
      async (api, { query, limit, offset }) =>
        (
          await api<{ query: { search: { title: string; pageid: number }[] } }>(
            'https://als.wikipedia.org/w/api.php',
            {
              action: 'query',
              list: 'search',
              srsearch: query,
              srlimit: limit,
              sroffset: offset,
              format: 'json',
            },
          )
        ).query.search.map((d) => ({
          title: d.title,
          link: `https://als.wikipedia.org/?curid=${d.pageid}`,
        })),
    ),
  },
} satisfies Record<string, SourceOperations>;
