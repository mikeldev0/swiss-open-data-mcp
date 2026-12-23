import { describe, expect, it, vi } from 'vitest';
import { snbOperations } from '@/mcp/sources/economy';
import { coinbase } from '@/mcp/sources/coinbase';
import {
  energyChartOperations,
  parliamentOperations,
  wasteOperations,
  foodOperations,
  alemannicWikipediaOperations,
} from '@/mcp/sources/society';
import { summarizePrices } from '@/mcp/sources/electricity-prices';
import { createApi, type Fetcher } from '@/mcp/http';
import type { JsonObject, JsonValue } from '@/lib/json';
import type { Operation } from '@/mcp/sources/operation';
const run = (op: Operation, input: JsonObject, fetcher: Fetcher) =>
  op.run(createApi(fetcher), op.input.parse(input));

const provider = (...payloads: JsonValue[]) =>
  vi.fn<Fetcher>(async () => Response.json(payloads.shift()));
const query = (url: RequestInfo | URL | undefined) =>
  Object.fromEntries(new URL(String(url)).searchParams);
const notFound: Fetcher = async () => Response.json({ status: 0 }, { status: 404 });
describe('bounded provider filters', () => {
  it('uses the exact requested SNB months and retains JPY per 100 units', async () => {
    const api = provider({
      timeseries: [
        { metadata: { key: 'x{M0,JPY100}' }, values: [{ date: '2025-02', value: 0.6 }] },
      ],
    });
    const op = snbOperations.exchange_rates;
    expect(
      await run(op, { currency: 'JPY', from_month: '2025-01', to_month: '2025-02' }, api),
    ).toEqual([{ month: '2025-02', chf: 0.6, per: 100 }]);
    expect(query(api.mock.calls[0]?.[0])).toEqual({ fromDate: '2025-01', toDate: '2025-02' });
    await expect(
      run(op, { currency: 'CHF', from_month: '2026-04', to_month: '2025-01' }, api),
    ).rejects.toThrow('ordered range of up to 24 months');
    expect(api).toHaveBeenCalledTimes(1);
  });
  it('keeps negative day-ahead prices in statistics without claiming future intervals as current', async () => {
    const api = provider({
      unix_seconds: [1, Date.now() / 1000 + 86400],
      price: [10, -2],
      unit: 'EUR/MWh',
    });
    const op = energyChartOperations.spot_price;
    expect(await run(op, { start: '2025-04-04', end: '2025-04-05' }, api)).toMatchObject({
      latest: { price: 10 },
      min: -2,
      mean: 4,
    });
    expect(query(api.mock.calls[0]?.[0])).toEqual({
      bzn: 'CH',
      start: '2025-04-04',
      end: '2025-04-05',
    });
    expect(
      summarizePrices({ unix_seconds: [Date.now() / 1000 + 86400], price: [0], unit: 'EUR/MWh' }),
    ).toMatchObject({ latest: null, min: 0 });
    await expect(run(op, { start: '2025-04-04' }, api)).rejects.toThrow(
      'Specify both start and end',
    );
    expect(api).toHaveBeenCalledTimes(1);
  });
  it('counts both endpoints of the 31-day electricity window', async () => {
    const api = provider({ unix_seconds: [], price: [], unit: 'EUR/MWh' });
    const price = energyChartOperations.spot_price;
    await run(price, { start: '2026-03-01', end: '2026-03-31' }, api);
    await expect(run(price, { start: '2026-03-01', end: '2026-04-01' }, api)).rejects.toThrow(
      'Invalid or excessively long date range.',
    );
    expect(api).toHaveBeenCalledTimes(1);
  });
  it('rejects empty parliament searches and reversed dates before calling the provider', async () => {
    const api = provider();
    const search = parliamentOperations.search_business;
    await expect(run(search, { language: 'IT' }, api)).rejects.toThrow('Specify a title');
    await expect(run(search, { start: '2025-03-02', end: '2025-03-01' }, api)).rejects.toThrow(
      'Invalid or excessively long date range.',
    );
    expect(api).not.toHaveBeenCalled();
  });
  it('preserves pre-1970 parliamentary submission dates', async () => {
    const api = provider({ d: [{ SubmissionDate: '/Date(-315619200000)/' }] });
    expect(await run(parliamentOperations.search_business, { query: 'test' }, api)).toMatchObject({
      business: [{ submitted: '1960-01-01' }],
    });
  });
  it('builds typed OData predicates including date bounds without interpolating unescaped title text', async () => {
    const api = provider({ d: [] });
    await run(
      parliamentOperations.search_business,
      {
        query: "l'eau",
        id: 20201234,
        business_number: '20.1234',
        type_id: 1,
        status_id: 2,
        council_id: 1,
        start: '2025-01-01',
        end: '2025-03-04',
        language: 'FR',
        offset: 5,
      },
      api,
    );
    expect(query(api.mock.calls[0]?.[0])).toMatchObject({
      $skip: '5',
      $filter:
        "substringof('l''eau',Title) and ID eq 20201234 and BusinessShortNumber eq '20.1234' and BusinessType eq 1 and BusinessStatus eq 2 and SubmissionCouncil eq 1 and SubmissionDate ge datetime'2025-01-01T00:00:00' and SubmissionDate le datetime'2025-03-04T23:59:59' and Language eq 'FR'",
    });
  });
  it('passes municipal area, dates, pagination and waste type to OpenERZ', async () => {
    const api = provider({
      _metadata: { total_count: 7, row_count: 1 },
      result: [{ date: '2025-04-04', waste_type: 'paper' }],
    });
    expect(
      await run(
        wasteOperations.waste_calendar,
        {
          region: 'thalwil',
          zip: '8800',
          area: 'b',
          start: '2025-04-01',
          end: '2025-04-30',
          waste_type: 'paper',
          offset: 1,
        },
        api,
      ),
    ).toEqual({
      total_matching_records: 7,
      returned: 1,
      collections: [{ date: '2025-04-04', waste: 'paper' }],
    });
    expect(query(api.mock.calls[0]?.[0])).toMatchObject({
      zip: '8800',
      region: 'thalwil',
      area: 'b',
      types: 'paper',
      start: '2025-04-01',
      end: '2025-04-30',
      offset: '1',
    });
  });
  it('explains an unknown or invalid barcode instead of asking to retry', async () => {
    const invalid = provider({ code: '00000000', status: 0 });
    await expect(run(foodOperations.product, { barcode: '00000000' }, invalid)).rejects.toThrow(
      'no product with barcode 00000000',
    );
    await expect(
      run(foodOperations.product, { barcode: '7610400012348' }, notFound),
    ).rejects.toThrow('no product with barcode 7610400012348');
  });
  it('does not equate missing allergen reports with absence of allergens', async () => {
    const api = provider({ product: { code: '12345678', allergens_tags: [] } });
    expect(
      await run(foodOperations.product, { barcode: '12345678', include_allergens: true }, api),
    ).toMatchObject({
      reported_allergens: [],
      reported_traces: null,
      allergen_note: expect.stringContaining('does not rule out'),
    });
    expect(query(api.mock.calls[0]?.[0])['fields']).toContain('allergens_tags,traces_tags');
  });
  it('pages Wikipedia and prices the ticker of a bounded coin ID in the chosen currency', async () => {
    const time = String(Math.floor(Date.now() / 1000) - 60);
    const api = provider(
      { query: { search: [{ title: 'Stadt', pageid: 42 }] } },
      {
        data: { base: 'ETH', currency: 'EUR', prices: [{ price: '12', time }] },
      },
    );
    expect(
      await run(alemannicWikipediaOperations.search, { query: 'Stadt', offset: 3 }, api),
    ).toMatchObject({ total_matching_records: null, returned: 1 });
    expect(query(api.mock.calls[0]?.[0])).toMatchObject({ sroffset: '3' });
    expect(
      await run(coinbase.ticker, { coin_id: 'eth-ethereum', quote: 'EUR' }, api),
    ).toMatchObject({ symbol: 'ETH', quote: 'EUR', price: 12 });
    expect(api.mock.calls[1]?.[0]).toBe(
      'https://api.coinbase.com/v2/prices/ETH-EUR/historic?period=day',
    );
    expect(coinbase.ticker.input.safeParse({ coin_id: '../other-host' }).success).toBe(false);
  });
});
