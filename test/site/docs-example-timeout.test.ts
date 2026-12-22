import { afterEach, expect, it, vi } from 'vitest';
import { runExample } from '@/lib/docs-examples';
import { handleMcp } from '@/mcp/handler';

const axes = [
  ['Jahr', 'Year', '2024', '2024'],
  ['Kanton (-) / Bezirk (>>) / Gemeinde (......)', 'Area', '0', 'Switzerland'],
  ['Demografische Komponente', 'Measure', '16', 'Population'],
] as const;
const metadata = {
  title: 'Population fixture',
  variables: axes.map(([code, text, id, label]) => ({
    code,
    text,
    values: [id],
    valueTexts: [label],
  })),
};
const table = {
  id: axes.map(([code]) => code),
  size: [1, 1, 1],
  dimension: Object.fromEntries(
    axes.map(([code, label, id, value]) => [
      code,
      { label, category: { index: [id], label: { [id]: value } } },
    ]),
  ),
  value: [123],
};

function delayedTable(signal?: AbortSignal | null) {
  return new Promise<Response>((resolve, reject) => {
    signal?.throwIfAborted();
    const timer = setTimeout(() => resolve(Response.json(table)), 9500);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('lets the same delayed STAT-TAB example finish on Full and Lite', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  // Node's native AbortSignal timeout does not follow Vitest's fake clock.
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(new DOMException('Timed out', 'TimeoutError')), ms);
    return controller.signal;
  });
  const posts = Promise.withResolvers<void>();
  let pending = 0;
  const provider: typeof fetch = async (url, init) => {
    expect(String(url)).toBe(
      'https://www.pxweb.bfs.admin.ch/api/v1/en/px-x-0102020000_201/px-x-0102020000_201.px',
    );
    if (init?.method !== 'POST') return Response.json(metadata);
    if (++pending === 2) posts.resolve();
    return delayedTable(init.signal);
  };
  const handler: typeof fetch = (path, init) =>
    handleMcp(new Request(new URL(String(path), 'https://swiss-mcp.test'), init), {
      profile: path === '/mcp/full' ? 'full' : 'lite',
      fetcher: provider,
    });

  const direct = runExample('swiss_fso_read_table', handler);
  const wrapped = runExample('lite:swiss_fso_read_table', handler);
  const results = Promise.all([direct, wrapped]);
  const passed = expect(results).resolves.toEqual([
    expect.objectContaining({ status: 'published' }),
    expect.objectContaining({ status: 'published' }),
  ]);
  await posts.promise;
  await vi.advanceTimersByTimeAsync(9500);
  await passed;
  const [full, lite] = await results;
  expect(lite).toEqual(full);
  expect(JSON.parse(lite.json)).toMatchObject({ data: { rows: [{ value: 123 }] } });
  expect(timeout.mock.calls.slice(0, 2)).toEqual([[32_000], [32_000]]);
});

const staticExample: typeof fetch = async () =>
  Response.json({
    jsonrpc: '2.0',
    id: 1,
    result: {
      structuredContent: { source: 'https://example.org/', freshness: 'published', data: [] },
    },
  });

it.each([
  ['swiss_transport_connections', 20_000],
  ['swiss_company_lookup', 8000],
  ['lite:swiss_company_lookup', 8000],
  ['lite:swiss_fso_find_table', 8000],
])('keeps the existing timeout for %s', async (id, ms) => {
  const timeout = vi.spyOn(AbortSignal, 'timeout');
  await runExample(id, staticExample);
  expect(timeout).toHaveBeenCalledExactlyOnceWith(ms);
});
