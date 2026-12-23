import type { baselLive } from '@/mcp/sources/basel-live';
import type { DataNotice } from '@/mcp/result';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findActions } from '@/mcp/discovery';
import { call, connect, connectHttp, noUpstream } from '@test/helpers';

// Trimmed real data.bs.ch responses recorded on 2026-12-21 at about 19:20 UTC.
const rhine = {
  latest: {
    total_count: 683125,
    results: [
      {
        timestamp: '2026-12-21T19:00:00+00:00',
        abfluss: 842.949,
        pegelhoehe: 549.4,
        pegel: 245.494,
      },
    ],
  },
  hourly: {
    total_count: 3,
    results: [
      {
        timestamp: '2026-12-21T19:00:00+00:00',
        abfluss: 842.949,
        pegelhoehe: 549.4,
        pegel: 245.494,
      },
      {
        timestamp: '2026-12-21T18:00:00+00:00',
        abfluss: 838.245,
        pegelhoehe: 548.6999999999995,
        pegel: 245.487,
      },
      {
        timestamp: '2026-12-21T17:00:00+00:00',
        abfluss: 884.516,
        pegelhoehe: 555.6000000000012,
        pegel: 245.556,
      },
    ],
  },
};
const carParks = {
  total_count: 17,
  results: [
    {
      title: 'Parkhaus Messe',
      published: '2026-11-18T12:46:00+00:00',
      free: 0,
      total: 727,
      link: 'https://www.parkleitsystem-basel.ch/parkhaus/messe',
      geo_point_2d: { lon: 7.602175, lat: 47.563241 },
      name: 'Messe',
      status: 'zu',
      address: 'Riehenstrasse 101',
    },
    {
      title: 'Parkhaus Post Basel',
      published: '2026-12-21T19:19:00+00:00',
      free: 77,
      total: null,
      link: 'https://www.parkleitsystem-basel.ch/parkhaus/postbasel',
      geo_point_2d: { lon: 7.5929374, lat: 47.5468617 },
      name: 'Post Basel',
      status: 'offen',
      address: 'Gartenstrasse 143',
    },
    {
      title: 'Parkhaus',
      published: '2026-11-27T13:06:00+00:00',
      free: 0,
      total: null,
      link: 'https://www.parkleitsystem-basel.ch/parkhaus/',
      geo_point_2d: null,
      name: null,
      status: null,
      address: null,
    },
    {
      title: 'Parkhaus Centralbahn',
      published: '2026-12-21T19:19:00+00:00',
      free: 215,
      total: 287,
      link: 'https://www.parkleitsystem-basel.ch/parkhaus/centralbahn',
      geo_point_2d: { lon: 7.5922975, lat: 47.547299 },
      name: 'Centralbahn',
      status: 'offen',
      address: 'Gartenstrasse 150',
    },
  ],
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] }).setSystemTime(new Date('2026-12-21T19:20:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('Basel Rhine level', () => {
  it('returns the latest reading and hourly history from a fixed host and date filter', async () => {
    const urls: URL[] = [];
    const provider = async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      urls.push(url);
      return Response.json(url.searchParams.has('where') ? rhine.hourly : rhine.latest);
    };
    const res = await call(await connect(provider, 'full'), 'swiss_basel_rhine_level', {
      hours: 3,
    });
    expect(res.structuredContent).toMatchObject({
      source: 'https://data.bs.ch/explore/dataset/100089/',
      freshness: 'live',
      attribution: expect.stringMatching(/BAFU.*CC0/),
      data: {
        station: 'Rhein - Basel, Rheinhalle',
        latest: {
          time_utc: '2026-12-21T19:00:00.000Z',
          discharge_m3_s: 842.949,
          gauge_cm: 549.4,
          water_level_m_asl: 245.494,
        },
      },
    });
    const data = res.structuredContent?.data as { hourly: { gauge_cm: number }[] };
    expect(data.hourly.map((r) => r.gauge_cm)).toEqual([549.4, 548.7, 555.6]);
    expect(urls.map((u) => u.hostname)).toEqual(['data.bs.ch', 'data.bs.ch']);
    expect(urls[1]?.searchParams.get('where')).toBe(
      "timestamp >= date'2026-12-21T16:00:00.000Z' and minute(timestamp) = 0",
    );

    for (const [path, profile] of [
      ['openai', 'plugin'],
      ['claude', 'claude'],
    ] as const) {
      const client = await connectHttp(new URL(`https://swiss-mcp.test/mcp/${path}`), {
        profile,
        fetcher: provider,
      });
      const result = await call(client, 'swiss_basel_rhine_level', { hours: 3 });
      expect(result.structuredContent).toEqual(res.structuredContent);
    }

    const lite = await connect(provider);
    const gateway = await call(lite, 'swiss_query_source', {
      source: 'basel',
      operation: 'rhine_level',
      params: {},
    });
    expect(gateway.structuredContent?.data).not.toHaveProperty('hourly');
    expect(gateway.structuredContent?.data).toMatchObject({ latest: { gauge_cm: 549.4 } });
  });

  it.each([
    { results: [{ ...rhine.latest.results[0], timestamp: '2026-12-22T01:00:00Z' }] },
    { results: [{ ...rhine.latest.results[0], timestamp: null }] },
    { results: [{ ...rhine.latest.results[0], abfluss: null, pegelhoehe: null, pegel: null }] },
    { results: 'not an array' },
  ])('does not present an unusable observation as current: %j', async (payload) => {
    const client = await connectHttp(new URL('https://swiss-mcp.test/mcp/openai'), {
      profile: 'plugin',
      fetcher: async () => Response.json(payload),
    });
    const result = await call(client, 'swiss_basel_rhine_level', {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain('https://data.bs.ch/explore/dataset/100089/');
  });

  it('downgrades an old reading, rejects out-of-range hours and reports provider errors', async () => {
    vi.setSystemTime(new Date('2026-12-21T21:00:00Z'));
    const full = await connect(async () => Response.json(rhine.latest), 'full');
    const old = await full.callTool({ name: 'swiss_basel_rhine_level', arguments: {} });
    expect(old.structuredContent).toMatchObject({
      freshness: 'published',
      stale_reason: expect.stringMatching(/120 minutes old/),
    });

    const invalid = await call(full, 'swiss_basel_rhine_level', { hours: 73 });
    expect(invalid.isError).toBe(true);

    const failing = await connect(async () => new Response('down', { status: 503 }), 'full');
    const error = await call(failing, 'swiss_basel_rhine_level', {});
    expect(error.isError).toBe(true);
    expect(error.content[0]?.text).toMatch(/503/);
  });
});

describe('Basel car parks', () => {
  it('flags car parks with an old publication time as stale and keeps fresh counts', async () => {
    const res = await call(
      await connect(async () => Response.json(carParks), 'full'),
      'swiss_basel_parking',
      {},
    );
    expect(res.structuredContent).toMatchObject({
      source: 'https://data.bs.ch/explore/dataset/100088/',
      freshness: 'live',
      attribution: expect.stringMatching(/Parkhäuser Basel-Stadt.*CC BY 4\.0/),
      data: { total_matching_records: 4, current_car_parks: 2, returned: 4 },
    });
    const data = res.structuredContent?.data as Exclude<
      Awaited<ReturnType<typeof baselLive.parking.run>>,
      DataNotice
    >;
    const parks = data.car_parks;
    expect(parks.map(({ name, stale }) => [name, stale])).toEqual([
      ['Messe', true],
      ['Post Basel', false],
      ['Parkhaus', true],
      ['Centralbahn', false],
    ]);
    expect(parks[1]).toMatchObject({ free: 77, total: null, share_free: null });
    expect(parks[3]).toMatchObject({
      free: 215,
      total: 287,
      share_free: 0.75,
      published_utc: '2026-12-21T19:19:00.000Z',
    });
  });

  it.each([null, 'not a date'])(
    'flags one car park published at %j as stale without losing the others',
    async (published) => {
      const results = carParks.results.map((park) =>
        park.name === 'Centralbahn' ? { ...park, published } : park,
      );
      const client = await connect(async () => Response.json({ ...carParks, results }), 'full');
      const res = await call(client, 'swiss_basel_parking', {});
      expect(res.isError).toBeFalsy();
      expect(res.structuredContent).toMatchObject({
        freshness: 'live',
        data: {
          total_matching_records: 4,
          current_car_parks: 1,
          returned: 4,
          car_parks: [
            { name: 'Messe', stale: true },
            { name: 'Post Basel', stale: false, published_utc: '2026-12-21T19:19:00.000Z' },
            { name: 'Parkhaus', stale: true },
            { name: 'Centralbahn', free: 215, stale: true, published_utc: null },
          ],
        },
      });
    },
  );

  it('does not call the counts live when no car park has a readable publication time', async () => {
    const results = carParks.results.map((park) => ({ ...park, published: null }));
    const client = await connect(async () => Response.json({ ...carParks, results }), 'full');
    const res = await call(client, 'swiss_basel_parking', {});
    expect(res.structuredContent).toMatchObject({
      freshness: 'published',
      data: { current_car_parks: 0, returned: 4 },
    });
  });

  it('sorts by distance, skips car parks without a position and requires both coordinates', async () => {
    const client = await connect(async () => Response.json(carParks), 'full');
    const res = await call(client, 'swiss_basel_parking', {
      latitude: 47.547299,
      longitude: 7.5922975,
      limit: 2,
    });
    expect(res.structuredContent?.data).toMatchObject({
      total_matching_records: 3,
      returned: 2,
      car_parks: [
        { name: 'Centralbahn', distance_m: 0 },
        { name: 'Post Basel', distance_m: 68 },
      ],
    });

    const half = await call(client, 'swiss_basel_parking', { latitude: 47.5474 });
    expect(half.isError).toBe(true);
    expect(half.content[0]?.text).toMatch(/both latitude and longitude/);
  });

  it('warns when no car park has published recently', async () => {
    vi.setSystemTime(new Date('2026-12-22T19:20:00Z'));
    const client = await connect(async () => Response.json(carParks), 'full');
    const res = await client.callTool({ name: 'swiss_basel_parking', arguments: {} });
    expect(res.structuredContent).toMatchObject({
      freshness: 'published',
      stale_reason: expect.stringMatching(/No car park/),
      data: { current_car_parks: 0 },
    });
  });
});

describe('discovery', () => {
  it.each([
    ['Rhine level in Basel', 'swiss_basel_rhine_level'],
    ['Rheinpegel Basel', 'swiss_basel_rhine_level'],
    ['free parking Basel', 'swiss_basel_parking'],
    ['freie Parkplätze Basel', 'swiss_basel_parking'],
  ])('finds %s', async (query, tool) => {
    expect(findActions(query, 3)[0]?.tool).toBe(tool);
    const lite = await connect(noUpstream);
    const res = await call(lite, 'swiss_find_actions', { query });
    expect(res.structuredContent?.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ action: tool })]),
    );
  });

  it('keeps Basel parking out of other cities', () => {
    expect(findActions('parking in Bern', 5).map((a) => a.tool)).not.toContain(
      'swiss_basel_parking',
    );
  });
});
