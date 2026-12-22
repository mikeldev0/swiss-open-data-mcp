import { expect, it, vi } from 'vitest';
import { handleMcp } from '@/mcp/handler';
import type { ServerProfile } from '@/mcp/server';
import { smokeFailures, smokeIds } from '@test/smoke/checks';

const publicPaths = ['/mcp', '/mcp/full', '/mcp/claude', '/mcp/openai'];
const profiles = new Map<string, ServerProfile>([
  ['/mcp', 'lite'],
  ['/mcp/full', 'full'],
  ['/mcp/claude', 'claude'],
  ['/mcp/openai', 'plugin'],
]);
const noWait = () => Promise.resolve();

function fixture(postalRows = [{ postalCode: '8001', name: 'Zürich' }]) {
  const upstream = vi.fn(async (input: string | URL | Request) => {
    const url = new URL(String(input));
    if (url.hostname === 'openplzapi.org') return Response.json(postalRows);
    if (url.hostname === 'api.sharedmobility.ch') return Response.json([]);
    throw new Error('Unexpected fixture upstream');
  });
  const fetcher = vi.fn(async (path: string | URL | Request, init?: RequestInit) => {
    const profile = profiles.get(String(path));
    if (!profile) throw new Error('Unexpected fixture path');
    return handleMcp(new Request(new URL(String(path), 'https://fixture.test'), init), {
      profile,
      fetcher: upstream,
    });
  });
  return { fetcher, upstream };
}

it('checks discovery and one expected read on each public profile without duplicating postal lookup', async () => {
  const { fetcher, upstream } = fixture();
  expect(smokeIds.slice(0, publicPaths.length)).toEqual(publicPaths);
  expect(smokeIds).not.toContain('swiss_postal_codes');
  expect(await smokeFailures(publicPaths, fetcher, noWait)).toEqual(new Map());
  expect(fetcher.mock.calls.map(([path]) => path)).toEqual(
    publicPaths.flatMap((path) => [path, path]),
  );
  expect(upstream).toHaveBeenCalledTimes(publicPaths.length);
});

it('fails independently when a public endpoint is absent', async () => {
  const { fetcher } = fixture();
  fetcher.mockImplementationOnce(async () => new Response(null, { status: 404 }));
  expect(await smokeFailures(publicPaths, fetcher, noWait)).toEqual(
    new Map([['/mcp', 'tools/list: HTTP 404']]),
  );
});

it('stops without calling a missing tool', async () => {
  const { fetcher, upstream } = fixture();
  fetcher.mockImplementationOnce(async () =>
    Response.json({ jsonrpc: '2.0', id: 1, result: { tools: [] } }),
  );
  const failures = await smokeFailures(['/mcp/openai'], fetcher, noWait);
  expect(failures.get('/mcp/openai')).toContain('swiss_postal_codes');
  expect(upstream).not.toHaveBeenCalled();
});

it('rejects empty or unrelated rows for 8001 but accepts a legitimate empty example', async () => {
  for (const rows of [[], [{ postalCode: '3000', name: 'Bern' }]]) {
    const { fetcher } = fixture(rows);
    const failures = await smokeFailures(
      ['/mcp/claude', 'swiss_shared_mobility_nearby'],
      fetcher,
      noWait,
    );
    expect([...failures.keys()]).toEqual(['/mcp/claude']);
    expect(failures.get('/mcp/claude')).toContain('8001');
  }
});

it('distinguishes Claude from OpenAI even though both answer 8001', async () => {
  const { fetcher } = fixture();
  const misrouted: typeof fetch = (_path, init) => fetcher('/mcp/openai', init);
  const failures = await smokeFailures(['/mcp/claude'], misrouted, noWait);
  expect(failures.get('/mcp/claude')).toContain('swiss_zurich_toilets');
});

const staleToiletsFixture: typeof fetch = async () =>
  Response.json({
    jsonrpc: '2.0',
    id: 1,
    result: {
      structuredContent: {
        source: 'https://data.stadt-zuerich.ch/',
        freshness: 'published',
        stale_reason: 'Local snapshot',
        data: [{ id: 'toilet-fixture' }],
      },
    },
  });

it('does not make the documented stale fallback fail an example', async () => {
  expect(await smokeFailures(['swiss_zurich_toilets'], staleToiletsFixture, noWait)).toEqual(
    new Map(),
  );
});
