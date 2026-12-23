import { wasteInput } from '@/constants/examples';
import { alemannicWikipediaUrl, openFoodFactsUrl } from '@/constants/providers';
import { z } from 'zod';
import { InputError, ProviderHttpError, type Api } from '@/mcp/http';
import { resultLimit, term } from '@/mcp/schema';
import { spotPrice } from '@/mcp/sources/electricity-prices';
import { federalResults } from '@/mcp/sources/federal-votes';
import { operation, type SourceOperations } from '@/mcp/sources/operation';
import { searchBusiness } from '@/mcp/sources/parliament';
import { checkRange, dateRange, pageOffset } from '@/mcp/sources/society-filters';
import { todayInZurich } from '@/mcp/sources/swiss-date';

interface FoodProduct {
  product?: {
    code: string;
    product_name?: string;
    brands?: string;
    nutrition_grades?: string;
    nutriments?: Record<string, number>;
    allergens_tags?: string[];
    traces_tags?: string[];
  };
}

/** An unknown barcode is HTTP 404; an invalid one is HTTP 200 without a product. */
async function readProduct(api: Api, barcode: string, fields: string) {
  const missing = () =>
    new InputError(`Open Food Facts has no product with barcode ${barcode}. Check the digits.`);
  try {
    const { product } = await api<FoodProduct>(
      `${openFoodFactsUrl}api/v2/product/${barcode}.json`,
      { fields },
    );
    if (!product) throw missing();
    return product;
  } catch (error) {
    if (error instanceof ProviderHttpError && error.status === 404) throw missing();
    throw error;
  }
}

interface WasteCalendar {
  _metadata?: { total_count?: number };
  result: { date: string; waste_type: string }[];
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

export const energyChartOperations = { spot_price: spotPrice } satisfies SourceOperations;

export const parliamentOperations = { search_business: searchBusiness } satisfies SourceOperations;

export const voteOperations = { federal_results: federalResults } satisfies SourceOperations;

export const wasteOperations = {
  waste_calendar: operation(
    {
      tool: 'swiss_zurich_waste_calendar',
      example: wasteInput,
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
      if (!zip && !region) throw new InputError('Specify a supported OpenERZ region or postcode.');
      const from = start ?? todayInZurich();
      checkRange(from, end);
      const { _metadata, result } = await api<WasteCalendar>(
        'https://openerz.metaodi.ch/api/calendar.json',
        { zip, region, area, types: waste_type, start: from, end, sort: 'date', offset, limit },
      );
      const collections = result.map((r) => ({ date: r.date, waste: r.waste_type }));
      return {
        total_matching_records: _metadata?.total_count ?? null,
        returned: collections.length,
        collections,
      };
    },
  ),
} satisfies SourceOperations;

export const foodOperations = {
  product: operation(
    {
      tool: 'swiss_food_product',
      example: { barcode: '7613035974685', include_allergens: true },
      description:
        'Get a food product’s name, brand, Nutri-Score and nutrients per 100 g or 100 ml by barcode; check the label for units and allergens.',
      coverage: 'Products listed in Open Food Facts',
      freshness: 'published',
      attributionFor: ({ barcode }) =>
        `Open Food Facts and its contributors. Database: ODbL 1.0 (https://opendatacommons.org/licenses/odbl/1-0/); individual contents: DbCL 1.0 (https://opendatacommons.org/licenses/dbcl/1-0/). Product: ${openFoodFactsUrl}product/${barcode}.`,
    },
    { barcode: z.string().regex(/^\d{8,14}$/), include_allergens: z.boolean().default(false) },
    async (api, { barcode, include_allergens }) => {
      const p = await readProduct(
        api,
        barcode,
        'code,product_name,brands,nutrition_grades,nutriments' +
          (include_allergens ? ',allergens_tags,traces_tags' : ''),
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
} satisfies SourceOperations;

export const alemannicWikipediaOperations = {
  search: operation(
    {
      tool: 'swiss_alemannic_wikipedia',
      example: { query: 'Zürich', limit: 2 },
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
      }>(`${alemannicWikipediaUrl}w/api.php`, {
        action: 'query',
        list: 'search',
        srsearch: query,
        srlimit: limit,
        sroffset: offset,
        format: 'json',
      });
      const articles = result.search.map((d) => ({
        title: d.title,
        link: `${alemannicWikipediaUrl}?curid=${d.pageid}`,
      }));
      return {
        total_matching_records: result.searchinfo?.totalhits ?? null,
        returned: articles.length,
        articles,
      };
    },
  ),
} satisfies SourceOperations;
