import type { JsonObject } from '@/lib/json';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Fetcher } from '@/mcp/http';
import { findActions } from '@/mcp/discovery';
import { call, connect, connectHttp } from '@test/helpers';
import recorded from '@test/fixtures/zurich-live.json';

// Real responses recorded on 2026-12-21 at 19:22 UTC and trimmed: the PLS feed keeps a fresh
// car park (Hauptbahnhof, Globus), one 2.6 h old without a city position (Hafen Enge) and one
// stuck since November with no count (P West).
const feed = 'https://www.pls-zh.ch/plsFeed/rss';
// The main hall of Zürich HB: Globus is closer than the station's own car park on Sihlquai.
const nearHb = { latitude: 47.3779, longitude: 8.5403 };

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(recorded.recorded_at), toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
});

function provider(requested: string[]): Fetcher {
  return async (input) => {
    const url = new URL(String(input));
    requested.push(url.href);
    if (url.href === feed) return new Response(recorded.parking);
    const station = url.pathname.split('/').pop() as 'mythenquai' | 'tiefenbrunnen';
    return Response.json(recorded[station]);
  };
}

async function parking(args: JsonObject, fetcher = provider([])) {
  return call(await connect(fetcher, 'full'), 'swiss_zurich_parking', args);
}

describe('Zürich car parks', () => {
  it('ranks the PLS car parks from a point and flags readings that are not current', async () => {
    const requested: string[] = [];
    const res = await parking(nearHb, provider(requested));
    expect(requested).toEqual([feed]);
    expect(res.structuredContent).toMatchObject({
      source: 'https://data.stadt-zuerich.ch/dataset/parkleitsystem',
      freshness: 'live',
      attribution: expect.stringContaining('CC0'),
    });
    const data = res.structuredContent?.data as {
      total_matching_records: number;
      car_parks: JsonObject[];
    };
    expect(data).toMatchObject({ total_matching_records: 4, current_car_parks: 3 });
    expect(data.car_parks.map((p) => p.id)).toEqual(['globus', 'hb', 'p_west', 'hafen_enge']);
    expect(data.car_parks[1]).toEqual({
      id: 'hb',
      name: 'Parkhaus Hauptbahnhof',
      address: 'Sihlquai 41',
      status: 'open',
      free: 55,
      published_utc: '2026-12-21T19:21:21.000Z',
      stale: false,
      latitude: 47.381563,
      longitude: 8.537598,
      distance_m: 455,
    });
    expect(data.car_parks[2]).toMatchObject({ status: 'unknown', free: null, stale: true });
    expect(data.car_parks[3]).not.toHaveProperty('distance_m');
  });

  it('keeps only open car parks with a current count, in feed order without a point', async () => {
    const res = await parking({ only_open: true, limit: 2 });
    const data = res.structuredContent?.data as { car_parks: { id: string }[] };
    expect(res.structuredContent?.data).toMatchObject({ total_matching_records: 3, returned: 2 });
    expect(data.car_parks.map((p) => p.id)).toEqual(['globus', 'hafen_enge']);
  });

  it('downgrades freshness when every reading is old', async () => {
    vi.setSystemTime(new Date('2026-12-22T19:22:42Z'));
    const res = await parking({});
    expect(JSON.parse(res.content[0]!.text)).toMatchObject({
      freshness: 'published',
      stale_reason: expect.stringContaining('three hours'),
    });
  });

  it.each([
    [{ latitude: 47.3779 }, 'both latitude and longitude'],
    [{ latitude: 52.52, longitude: 13.4 }, 'latitude'],
    [{ limit: 0 }, 'limit'],
  ])('rejects %j', async (args, message) => {
    const res = await parking(args, () => Promise.reject(new Error('no upstream call expected')));
    expect(res.isError).toBe(true);
    expect(res.content[0]?.text).toContain(message);
  });

  it.each([
    ['an HTTP error', new Response('down', { status: 503 }), '503'],
    ['a page that is not the feed', new Response('<html>Wartung</html>'), 'could not be retrieved'],
    [
      'a feed without car parks',
      new Response(recorded.parking.replace(/<item>[\s\S]*<\/item>/, '')),
      'could not be retrieved',
    ],
  ])('reports %s instead of answering', async (_, response, message) => {
    const res = await parking({}, async () => response);
    expect(res.isError).toBe(true);
    expect(res.content[0]?.text).toContain(message);
  });
});

describe('Lake Zürich weather', () => {
  it('reads the latest value of both stations and leaves unmeasured values out', async () => {
    const requested: string[] = [];
    const client = await connect(provider(requested), 'full');
    const res = await call(client, 'swiss_zurich_lake_weather', {});
    expect(requested).toEqual(
      ['mythenquai', 'tiefenbrunnen'].map(
        (s) => `https://tecdottir.metaodi.ch/weather/${s}?sort=timestamp_cet+desc&limit=1`,
      ),
    );
    expect(res.structuredContent).toMatchObject({
      source: 'https://data.stadt-zuerich.ch/dataset/sid_wapo_wetterstationen',
      freshness: 'live',
      attribution: expect.stringContaining('tecdottir'),
    });
    const data = res.structuredContent?.data as { observations: JsonObject[] };
    const { observations } = data;
    expect(observations[0]).toEqual({
      station: 'Mythenquai',
      location: 'west shore, Hafen Enge',
      measured_at: '2026-12-21T18:20:00.000Z',
      stale: false,
      water_temperature_c: 7.4,
      air_temperature_c: 7,
      windchill_c: 5.7,
      wind_speed_avg_ms: 2.1,
      wind_gust_max_ms: 5.8,
      wind_force_bft: 2,
      wind_direction_deg: 124,
      pressure_station_hpa: 962.3,
      humidity_percent: 79,
      dew_point_c: 3.6,
      precipitation_mm: 0,
      global_radiation_wm2: 0,
      water_level_m_asl: 405.86,
    });
    expect(observations[1]).toMatchObject({ station: 'Tiefenbrunnen', water_temperature_c: 7.9 });
    expect(observations[1]).not.toHaveProperty('water_level_m_asl');
  });

  it('marks a reading older than three hours as not current', async () => {
    vi.setSystemTime(new Date('2026-12-21T21:30:00Z'));
    const client = await connect(provider([]), 'full');
    const res = await call(client, 'swiss_zurich_lake_weather', { station: 'tiefenbrunnen' });
    expect(JSON.parse(res.content[0]!.text)).toMatchObject({
      freshness: 'published',
      stale_reason: expect.stringContaining('three hours'),
      data: { observations: [{ station: 'Tiefenbrunnen', stale: true }] },
    });
  });

  it.each([
    ['an HTTP error', () => new Response('down', { status: 502 }), '502'],
    ['an empty result', () => Response.json({ ok: true, result: [] }), 'could not be retrieved'],
    [
      'a station with no usable measurements',
      () =>
        Response.json({
          ok: true,
          result: [
            {
              station: 'mythenquai',
              timestamp: recorded.recorded_at,
              values: { water_temperature: { value: 7, status: 'invalid' } },
            },
          ],
        }),
      'No valid measurements',
    ],
    [
      'a future observation',
      () =>
        Response.json({
          ok: true,
          result: [{ ...recorded.mythenquai.result[0], timestamp: '2026-12-22T00:00:00Z' }],
        }),
      'future measurement time',
    ],
  ])('reports %s instead of answering', async (_, respond, message) => {
    const client = await connect(async () => respond(), 'full');
    const res = await call(client, 'swiss_zurich_lake_weather', { station: 'mythenquai' });
    expect(res.isError).toBe(true);
    expect(res.content[0]?.text).toContain(message);
  });
});

describe('Zürich live actions across profiles', () => {
  it('keeps parking on Lite and Full but exposes the two lake stations to directories', async () => {
    const lite = await connect(provider([]));
    const res = await call(lite, 'swiss_query_source', {
      source: 'zurich-parking',
      operation: 'free_spaces',
      params: { ...nearHb, limit: 1 },
    });
    expect(res.structuredContent?.data).toMatchObject({ car_parks: [{ id: 'globus' }] });
    for (const [path, profile] of [
      ['openai', 'plugin'],
      ['claude', 'claude'],
    ] as const) {
      const client = await connectHttp(new URL(`https://swiss-mcp.test/mcp/${path}`), {
        profile,
        fetcher: provider([]),
      });
      const names = (await client.listTools()).tools.map((t) => t.name);
      expect(names).not.toContain('swiss_zurich_parking');
      expect(names).toContain('swiss_zurich_lake_weather');
      const lake = await call(client, 'swiss_zurich_lake_weather', { station: 'mythenquai' });
      expect(lake.structuredContent).toMatchObject({
        source: 'https://data.stadt-zuerich.ch/dataset/sid_wapo_wetterstationen',
        attribution: expect.stringMatching(/Stadtpolizei Zürich.*CC0.*tecdottir/),
        data: { observations: [{ station: 'Mythenquai', water_temperature_c: 7.4 }] },
      });
    }
  });

  it.each([
    ['free parking near Zürich HB', 'swiss_zurich_parking'],
    ['Parkhaus mit freien Parkplätzen in Zürich', 'swiss_zurich_parking'],
    ['free parking Basel', 'swiss_basel_parking'],
    ['Lake Zürich water temperature', 'swiss_zurich_lake_weather'],
    ['Wie warm ist der Zürichsee?', 'swiss_zurich_lake_weather'],
  ])('finds %j', (question, tool) => {
    expect(findActions(question, 3)[0]?.tool).toBe(tool);
  });

  it('does not offer Zürich car parks for another city', () => {
    expect(findActions('free parking in Basel', 5).map((a) => a.tool)).not.toContain(
      'swiss_zurich_parking',
    );
  });
});
