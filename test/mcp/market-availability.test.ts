import { describe, expect, it, vi } from 'vitest';
import { call, connectHttp } from '@test/helpers';

const full = new URL('https://swiss-mcp.test/mcp/full');
const lite = new URL('https://swiss-mcp.test/mcp');
const now = () => Math.floor(Date.now() / 1000);
const point = (price: string, ago: number) => ({ price, time: String(now() - ago) });
const history = (prices: ReturnType<typeof point>[], base = 'BTC', currency = 'CHF') =>
  Response.json({ data: { base, currency, prices } });

describe('market data availability', () => {
  it('quotes the newest Coinbase point and its change from a day earlier, on every route', async () => {
    const fetcher = vi.fn(async (_url: string | URL | Request) =>
      // Coinbase sends some averaged points with more than 30 decimals.
      history([
        point('110.0040000000000000000000000000000', 300),
        point('109', 600),
        point('100', 86_100),
      ]),
    );
    const direct = await connectHttp(full, { profile: 'full', fetcher });
    const gateway = await connectHttp(lite, { profile: 'lite', fetcher });
    const quote = await call(direct, 'swiss_crypto_quote', { coin_id: 'btc-bitcoin' });
    expect(quote.structuredContent).toMatchObject({
      source: 'https://www.coinbase.com/',
      freshness: 'live',
      attribution: expect.stringContaining('Coinbase'),
      data: { coin_id: 'btc-bitcoin', symbol: 'BTC', quote: 'CHF', price: 110.004 },
    });
    expect(quote.structuredContent?.data).toMatchObject({ change_24h_percent: 10 });
    const bitcoin = await call(direct, 'swiss_bitcoin_chf', {});
    expect(bitcoin.structuredContent?.data).toEqual({
      price_chf: 110.004,
      change_24h_percent: 10,
      updated: new Date((now() - 300) * 1000).toISOString(),
    });
    expect(
      await call(gateway, 'swiss_query_source', {
        source: 'coinbase',
        operation: 'bitcoin_chf',
        params: {},
      }),
    ).toEqual(bitcoin);
    expect(new Set(fetcher.mock.calls.map(([url]) => String(url)))).toEqual(
      new Set(['https://api.coinbase.com/v2/prices/BTC-CHF/historic?period=day']),
    );
  });

  it('reports no 24-hour change when the history covers less than a day', async () => {
    const client = await connectHttp(full, {
      profile: 'full',
      fetcher: async () => history([point('0', 60), point('5', 3600)], 'ETH', 'USD'),
    });
    const result = await call(client, 'swiss_crypto_quote', {
      coin_id: 'eth-ethereum',
      quote: 'USD',
    });
    expect(result.structuredContent?.data).toMatchObject({ price: 0, change_24h_percent: null });
  });

  it('tells the caller when Coinbase has no price for the coin', async () => {
    const fetcher = vi.fn(async (_url: string | URL | Request) =>
      Response.json({ message: 'private provider details' }, { status: 404 }),
    );
    const client = await connectHttp(full, { profile: 'full', fetcher });
    const error = await call(client, 'swiss_crypto_quote', { coin_id: 'foo-unknown-coin' });
    expect(error.isError).toBe(true);
    expect(error.content[0]?.text).toContain('Coinbase has no FOO-CHF price');
    expect(error.content[0]?.text).not.toContain('private');
    expect(fetcher.mock.calls.map(([url]) => String(url))).toEqual([
      'https://api.coinbase.com/v2/prices/FOO-CHF/historic?period=day',
    ]);
  });

  it.each([
    [[], 'BTC', 'CHF'],
    [[point('1', 60)], 'ETH', 'CHF'],
    [[point('1', 60)], 'BTC', 'USD'],
    [[point('private', 60)], 'BTC', 'CHF'],
    [[{ price: '1', time: 'private' }], 'BTC', 'CHF'],
    [[point('1', 4 * 3600)], 'BTC', 'CHF'],
    [[point('1', -3600)], 'BTC', 'CHF'],
  ])(
    'does not present malformed or old history %# as live market data',
    async (prices, base, currency) => {
      const fetcher = vi.fn(async () => history(prices, base, currency));
      const client = await connectHttp(full, { profile: 'full', fetcher });
      const error = await call(client, 'swiss_bitcoin_chf', {});
      expect(error.isError).toBe(true);
      expect(error.structuredContent).toBeUndefined();
      expect(error.content[0]?.text).toMatch(/Coinbase returned (an invalid|no recent)/);
      expect(error.content[0]?.text).not.toContain('private');
      expect(await call(client, 'swiss_crypto_quote', { coin_id: 'btc-bitcoin' })).toEqual(error);
    },
  );

  it.each([
    ['37', 'at least 37 seconds before'],
    ['1', 'at least 1 second before'],
    ['private provider header', 'Retry later.'],
    [null, 'Retry later.'],
  ])('explains Energy-Charts throttling and honours Retry-After %s', async (value, wait) => {
    // A fresh module graph, so no earlier case's Retry-After is still pending.
    vi.resetModules();
    const { connectHttp: connect } = await import('@test/helpers');
    const fetcher = vi.fn(
      async () =>
        new Response('private provider details', {
          status: 429,
          headers: value ? { 'Retry-After': value } : {},
        }),
    );
    const client = await connect(full, { profile: 'full', fetcher });
    const error = await call(client, 'swiss_electricity_spot_price', {});
    expect(error.isError).toBe(true);
    expect(error.structuredContent).toBeUndefined();
    expect(error.content[0]?.text).toMatch(/Energy-Charts.*429/);
    expect(error.content[0]?.text).toContain(wait);
    expect(error.content[0]?.text).not.toContain('private');
    const gateway = await connect(lite, { profile: 'lite', fetcher });
    expect(
      await call(gateway, 'swiss_query_source', {
        source: 'energy-charts',
        operation: 'spot_price',
      }),
    ).toEqual(error);
    // A numeric Retry-After is honoured locally: the gateway call never reaches the provider.
    expect(fetcher).toHaveBeenCalledTimes(Number(value) ? 1 : 2);
  });
});
