import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Fetcher } from '@/mcp/http';
import recorded from '@test/fixtures/meteoswiss-pollen.json';
import { call, connect } from '@test/helpers';

const files = 'https://data.geo.admin.ch/ch.meteoschweiz.ogd-pollen';
const stationsUrl = `${files}/ogd-pollen_meta_stations.csv`;
const latin1 = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));

/** Serves the recorded station list (Windows-1252, like the provider) and one hourly file. */
function provider(hourly: string | Response = recorded.hourly) {
  const requested: string[] = [];
  const fetcher: Fetcher = async (input) => {
    const url = String(input);
    requested.push(url);
    if (url === stationsUrl) return new Response(latin1(recorded.stations));
    return typeof hourly === 'string' ? new Response(hourly) : hourly;
  };
  return { fetcher, requested };
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-21T13:20:00Z'), toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('swiss_pollen', () => {
  it('reads the latest hourly counts by species for a station named without accents', async () => {
    const { fetcher, requested } = provider();
    const res = await call(await connect(fetcher, 'full'), 'swiss_pollen', { station: 'zurich' });
    expect(res.isError, res.content[0]?.text).toBeFalsy();
    expect(requested).toEqual([stationsUrl, `${files}/pzh/ogd-pollen_pzh_h_now.csv`]);
    expect(res.structuredContent).toMatchObject({
      source: 'https://opendatadocs.meteoswiss.ch/a-data-groundbased/a7-pollen-stations',
      freshness: 'live',
      attribution: expect.stringContaining('Source: MeteoSwiss'),
      data: {
        station: { station: 'PZH', name: 'Zürich', canton: 'ZH', latitude: 47.378225 },
        latest_time_utc: '2026-12-21T13:00:00Z',
        window_start_utc: '2026-12-21T00:00:00Z',
        hours: 14,
      },
    });
    const { pollen } = JSON.parse(res.content[0]?.text ?? '{}').data as {
      pollen: { species: string }[];
    };
    expect(pollen.slice(0, 2)).toEqual([
      { species: 'birch', genus: 'Betula', latest: 3049, mean: 2417, max: 3970 },
      { species: 'oak', genus: 'Quercus', latest: 1078, mean: 655, max: 1078 },
    ]);
    expect(pollen.map((p) => p.species).toSorted()).toEqual(
      ['alder', 'ash', 'beech', 'birch', 'grasses', 'hazel', 'oak'].toSorted(),
    );
  });

  it('picks the nearest station to a point and says when it has no reading yet', async () => {
    const header = recorded.hourly.split('\n')[0] ?? '';
    const { fetcher, requested } = provider(header);
    const res = await call(await connect(fetcher, 'full'), 'swiss_pollen', {
      latitude: 46.8,
      longitude: 9.83,
    });
    expect(requested.at(-1)).toBe(`${files}/pds/ogd-pollen_pds_h_now.csv`);
    expect(JSON.parse(res.content[0]?.text ?? '')).toMatchObject({
      freshness: 'published',
      data: { station: { station: 'PDS', distance_m: expect.any(Number) }, pollen: [] },
      stale_reason: expect.stringContaining('no hourly pollen reading'),
    });
  });

  it('marks readings older than three hours as not current', async () => {
    vi.setSystemTime(new Date('2026-12-21T18:30:00Z'));
    const res = await call(await connect(provider().fetcher, 'full'), 'swiss_pollen', {
      station: 'PZH',
    });
    expect(JSON.parse(res.content[0]?.text ?? '')).toMatchObject({
      freshness: 'published',
      stale_reason: expect.stringContaining('5 hours old'),
    });
  });

  it.each([
    [{}, 'either station'],
    [{ station: 'PZH', latitude: 47.4, longitude: 8.5 }, 'either station'],
    [{ latitude: 47.4 }, 'either station'],
    [{ station: 'Atlantis' }, 'PZH (Zürich)'],
    // Folds to nothing, which must not match the first station.
    [{ station: '苏黎世' }, 'PZH (Zürich)'],
  ])('rejects %j without reading hourly data', async (args, message) => {
    const { fetcher, requested } = provider();
    const res = await call(await connect(fetcher, 'full'), 'swiss_pollen', args);
    expect(res.isError).toBe(true);
    expect(res.content[0]?.text).toContain(message);
    expect(requested.filter((url) => url !== stationsUrl)).toEqual([]);
  });

  it('reports an hourly file failure instead of answering', async () => {
    const { fetcher } = provider(new Response('down', { status: 503 }));
    const res = await call(await connect(fetcher, 'full'), 'swiss_pollen', { station: 'Lugano' });
    expect(res.isError).toBe(true);
    expect(res.content[0]?.text).toContain('503');
  });
});
