import { expect, it, vi } from 'vitest';
import { call, connectHttp } from '@test/helpers';
import type { JsonObject } from '@/lib/json';
import { geoSearchDocs } from '@/mcp/geo';

const paths = [
  { profile: 'lite', path: '/mcp', gateway: false },
  { profile: 'lite', path: '/mcp', gateway: true },
  { profile: 'full', path: '/mcp/full', gateway: false },
  { profile: 'claude', path: '/mcp/claude', gateway: false },
  { profile: 'plugin', path: '/mcp/openai', gateway: false },
] as const;

it.each(paths)(
  '$path (gateway: $gateway) cites the source on upstream errors only',
  async ({ profile, path, gateway }) => {
    const query = 'Bahnhofstrasse 12 Zürich';
    const fetcher = vi.fn<typeof fetch>(
      async (request) => new Response(String(request), { status: 503 }),
    );
    const client = await connectHttp(new URL(path, 'https://swiss-mcp.test'), { profile, fetcher });
    const geocode = (params: JsonObject) =>
      gateway
        ? call(client, 'swiss_query_source', { source: 'geo-admin', operation: 'search', params })
        : call(client, 'swiss_geo_search', params);

    const invalid = await geocode({ query, kind: 'street' });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain('kind');
    expect(invalid.content[0]?.text).not.toContain('Source:');
    expect(fetcher).not.toHaveBeenCalled();

    const unavailable = await geocode({ query, kind: 'addresses' });
    expect(unavailable).toMatchObject({
      isError: true,
      content: [{ text: `Provider HTTP 503. Source: ${geoSearchDocs}` }],
    });
    expect(unavailable.structuredContent).toBeUndefined();
    expect(fetcher).toHaveBeenCalledTimes(1);
  },
);

it('uses a fixed FSO link rather than the input table or provider URL when a lookup fails', async () => {
  const fetcher = vi.fn<typeof fetch>(async () => new Response(null, { status: 503 }));
  const client = await connectHttp(new URL('https://swiss-mcp.test/mcp/full'), {
    profile: 'full',
    fetcher,
  });
  const invalid = await call(client, 'swiss_fso_find_table', {});
  expect(invalid.isError).toBe(true);
  expect(invalid.content[0]?.text).toBe('Pass either query or table.');
  expect(fetcher).not.toHaveBeenCalled();

  const table = 'px-x-0102020000_201';
  const unavailable = await call(client, 'swiss_fso_find_table', { table });
  expect(String(fetcher.mock.calls[0]?.[0])).toContain(table);
  expect(unavailable.isError).toBe(true);
  expect(unavailable.content[0]?.text).toBe(
    'Provider HTTP 503. Source: https://www.pxweb.bfs.admin.ch/',
  );
});
