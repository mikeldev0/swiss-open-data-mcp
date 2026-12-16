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

  it.each([
    ['37', 'at least 37 seconds'],
    ['private provider header', 'later'],
    [null, 'later'],
  ])('explains Energy-Charts throttling and respects Retry-After %s', async (value, wait) => {
    const fetcher = vi.fn(
      async () =>
        new Response('private provider details', {
          status: 429,
          headers: value ? { 'Retry-After': value } : {},
        }),
    );
    const client = await connectHttp(full, { profile: 'full', fetcher });
    const error = await call(client, 'swiss_electricity_spot_price', {});
    expect(error.isError).toBe(true);
    expect(error.structuredContent).toBeUndefined();
    expect(error.content[0]?.text).toMatch(/Energy-Charts.*429/);
    expect(error.content[0]?.text).toContain(wait);
    expect(error.content[0]?.text).not.toContain('private');
    const gateway = await connectHttp(lite, { profile: 'lite', fetcher });
    expect(
      await call(gateway, 'swiss_query_source', {
        source: 'energy-charts',
        operation: 'spot_price',
      }),
    ).toEqual(error);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
