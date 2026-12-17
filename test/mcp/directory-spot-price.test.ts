import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { call } from '@test/helpers';
import recorded from '@test/fixtures/providers.json';

const tool = 'swiss_electricity_spot_price';
const host = 'https://swiss-open-data-preview.example.workers.dev';
const credit = 'CC BY 4.0 (creativecommons.org/licenses/by/4.0) from Bundesnetzagentur | SMARD.de';

async function preview(fetcher: typeof fetch, platform: 'plugin' | 'claude' = 'plugin') {
  const { connectHttp } = await import('@test/helpers');
  const path = platform === 'plugin' ? '/mcp/openai' : '/mcp/claude';
  return connectHttp(new URL(path, host), { profile: `${platform}-preview`, fetcher });
}

beforeEach(() => {
  // Each test starts with its own process-local provider budget and delivery day.
  vi.resetModules();
});
afterEach(() => {
  vi.useRealTimers();
});

it('shares a credited CH curve but recalculates the elapsed quarter-hour and rejects date overrides', async () => {
  vi.setSystemTime(new Date('2026-12-09T23:14:59Z'));
  const fetcher = vi.fn<typeof fetch>(
    async () => new Response(recorded.swiss_electricity_spot_price.body),
  );
  const client = await preview(fetcher);
  expect((await call(client, tool, { start: '2026-12-09' })).isError).toBe(true);
  expect(fetcher).not.toHaveBeenCalled();
  const first = await call(client, tool, {});
  expect(first.structuredContent).toMatchObject({
    source: 'https://api.energy-charts.info/',
    attribution: expect.stringMatching(
      /Bundesnetzagentur \| SMARD.de via Energy-Charts.info, CH day-ahead wholesale prices in EUR\/MWh.*CC BY 4.0.*creativecommons.org.*computes/,
    ),
    freshness: 'published',
    data: { day: '2026-12-10', license_info: credit, latest: { price: 232.12 } },
  });
  expect(JSON.parse(first.content[0]!.text)).toEqual({
    ...first.structuredContent,
    fetched_at: '2026-12-09T23:14:59.000Z',
    cache_age_seconds: 0,
  });
  vi.setSystemTime(new Date('2026-12-09T23:15:00Z'));
  const other = await preview(fetcher, 'claude');
  expect((await call(other, tool, {})).structuredContent?.data).toMatchObject({
    latest: { price: 229.71 },
  });
  expect(fetcher).toHaveBeenCalledExactlyOnceWith(
    'https://api.energy-charts.info/price?bzn=CH&start=2026-12-10&end=2026-12-10',
    expect.objectContaining({ redirect: 'manual' }),
  );
});

// Synthetic curves: the first instant is midnight in Zürich, not UTC.
function curve(first: string, count: number) {
  return {
    license_info: credit,
    unit: 'EUR / MWh',
    deprecated: false,
    unix_seconds: Array.from({ length: count }, (_, i) => Date.parse(first) / 1000 + i * 900),
    price: Array.from({ length: count }, (_, i) => i - 1),
  };
}

it.each([
  ['2027-03-27T23:00:00Z', '2027-03-28', 92],
  ['2027-10-30T22:00:00Z', '2027-10-31', 100],
] as const)(
  'handles the clock change from %s without dropping a period',
  async (first, day, count) => {
    vi.setSystemTime(new Date(first));
    const fetcher = vi.fn<typeof fetch>(async () => Response.json(curve(first, count)));
    const response = await call(await preview(fetcher), tool, {});
    expect(response.structuredContent?.data).toMatchObject({
      day,
      latest: { price: -1 },
      min: -1,
      max: count - 2,
    });
  },
);

it('withholds unlicensed, incomplete or stale curves and never retries a 429 early', async () => {
  const first = '2027-12-09T23:00:00Z';
  const good = curve(first, 96);
  const responses = [
    { ...good, license_info: undefined },
    { ...good, license_info: credit + ' private use only' },
    { ...good, deprecated: true },
    { ...good, price: good.price.slice(1) },
    { ...good, unix_seconds: good.unix_seconds.with(3, 0) },
    curve('2027-12-08T23:00:00Z', 96),
  ];
  const fetcher = vi.fn<typeof fetch>(async () =>
    responses.length
      ? Response.json(responses.shift())
      : new Response(null, {
          status: 429,
          headers: { 'Retry-After': '125' },
        }),
  );
  const client = await preview(fetcher);
  let time = Date.parse(first);
  while (responses.length) {
    vi.setSystemTime(time);
    const error = await call(client, tool, {});
    expect(error.isError).toBe(true);
    expect(error.structuredContent).toBeUndefined();
    expect(error.content[0]?.text).toContain('Unverified');
    expect(error.content[0]?.text).toContain('https://api.energy-charts.info/');
    expect(error.content[0]?.text).not.toContain('bzn=');
    expect(error.content[0]?.text).not.toContain('private');
    time += 60_000;
  }
  vi.setSystemTime(time);
  expect((await call(client, tool, {})).content[0]?.text).toContain('125 seconds');
  vi.setSystemTime(time + 124_000);
  expect((await call(client, tool, {})).isError).toBe(true);
  expect(fetcher).toHaveBeenCalledTimes(7);
});
