import { describe, expect, it, vi } from 'vitest';
import { call, connectHttp } from '@test/helpers';

const full = new URL('https://swiss-mcp.test/mcp/full');
const lite = new URL('https://swiss-mcp.test/mcp');

describe('market data availability', () => {
  it.each([
    { tool: 'swiss_crypto_quote', args: { coin_id: 'btc-bitcoin' }, operation: 'ticker' },
    { tool: 'swiss_bitcoin_chf', args: {}, operation: 'bitcoin_chf' },
  ])('does not retry or blame the caller for $tool HTTP 402', async ({ tool, args, operation }) => {
    const fetcher = vi.fn(
      async (_url: string | URL | Request) =>
        new Response('private provider details', { status: 402 }),
    );
    const direct = await connectHttp(full, { profile: 'full', fetcher });
    const gateway = await connectHttp(lite, { profile: 'lite', fetcher });
    const error = await call(direct, tool, args);
    expect(error.isError).toBe(true);
    expect(error.structuredContent).toBeUndefined();
    expect(error.content[0]?.text).toMatch(/CoinPaprika.*402.*quota.*plan.*Do not retry/);
    expect(error.content[0]?.text).not.toContain('private');
    expect(
      await call(gateway, 'swiss_query_source', { source: 'coinpaprika', operation, params: args }),
    ).toEqual(error);
    expect(fetcher.mock.calls.map(([url]) => String(url))).toEqual([
      'https://api.coinpaprika.com/v1/tickers/btc-bitcoin?quotes=CHF',
      'https://api.coinpaprika.com/v1/tickers/btc-bitcoin?quotes=CHF',
    ]);
  });

  const updated = '2026-12-16T17:10:05Z';
  it.each([
    { quotes: { CHF: {} }, last_updated: updated },
    { quotes: {}, last_updated: updated },
    { quotes: { CHF: { price: 'private' } }, last_updated: updated },
    { quotes: { CHF: { price: 42 } }, last_updated: 'not a timestamp' },
    { quotes: { CHF: { price: 42 } } },
    { quotes: { CHF: { price: 42 } }, last_updated: updated, id: 'eth-ethereum' },
  ])('does not present malformed ticker %# as live market data', async (ticker) => {
    const fetcher = vi.fn(async () => Response.json(ticker));
    const client = await connectHttp(full, { profile: 'full', fetcher });
    const error = await call(client, 'swiss_bitcoin_chf', {});
    expect(error.isError).toBe(true);
    expect(error.structuredContent).toBeUndefined();
    expect(error.content[0]?.text).toMatch(/CoinPaprika.*invalid/i);
    expect(error.content[0]?.text).not.toContain('private');
    expect(await call(client, 'swiss_crypto_quote', { coin_id: 'btc-bitcoin' })).toEqual(error);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('distinguishes a zero price from a missing change percentage', async () => {
    const fetcher = async () =>
      Response.json({ last_updated: updated, quotes: { USD: { price: 0 } } });
    const client = await connectHttp(full, { profile: 'full', fetcher });
    const args = { coin_id: 'btc-bitcoin', quote: 'USD' };
    const result = await call(client, 'swiss_crypto_quote', args);
    expect(result.structuredContent?.data).toEqual({
      ...args,
      price: 0,
      change_24h_percent: null,
      updated,
    });
  });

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
