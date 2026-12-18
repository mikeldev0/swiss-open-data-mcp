import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { call, connect } from '@test/helpers';

const snapshot = [
  'HistoricalCode,BfsCode,ValidFrom,ValidTo,Level,Parent,Name,ShortName,Inscription,Radiation,Rec_Type_fr,Rec_Type_de',
  '1,1,12.09.1848,,1,,Zürich,ZH,,,,',
  '101,112,12.09.1848,,2,1,Bezirk Zürich,Zürich,,,,',
  '303,261,01.01.1934,,3,101,Zürich,Zürich,,,,',
  '102,2,12.09.1848,,1,,Bern,BE,,,,',
  '304,351,01.01.1934,,3,102,Bern,Bern,,,,',
  // HistoricalCode repeats across eras: expired rows must not shadow the valid parents.
  '101,3701,12.09.1848,31.12.2000,3,999,Andeer,Andeer,,,,',
  '999,18,12.09.1848,31.12.2000,1,,Hinterrhein,Hinterrhein,,,,',
].join('\n');

describe('official public registers', () => {
  it.each([
    ['2026-07-14T22:30:00Z', '2026-07-15', '15-07-2026'],
    ['2026-01-14T23:30:00Z', '2026-01-15', '15-01-2026'],
  ])('uses the Swiss calendar day at %s for FSO and OpenERZ', async (instant, today, fsoDate) => {
    const urls: URL[] = [];
    const client = await connect(async (input) => {
      const url = new URL(String(input));
      urls.push(url);
      return url.searchParams.has('zip') ? Response.json({ result: [] }) : new Response(snapshot);
    });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    vi.useFakeTimers({ toFake: ['Date'] }).setSystemTime(new Date(instant));
    const search = { source: 'municipalities', operation: 'search' };
    const query = 'Zurich';
    await call(client, 'swiss_query_source', { ...search, params: { query } });
    await call(client, 'swiss_query_source', { ...search, params: { query, date: today } });
    await call(client, 'swiss_query_source', {
      source: 'openerz',
      operation: 'waste_calendar',
      params: { zip: '8001' },
    });
    expect(urls[0]?.searchParams.get('date')).toBe(fsoDate);
    expect(urls[1]?.searchParams.get('date')).toBe(fsoDate);
    expect(urls[2]?.searchParams.get('start')).toBe(today);
  });

  it.each(['261', '0261'])(
    'resolves municipality code %s at the chosen date, not a similarly named district',
    async (bfs_code) => {
      const urls: URL[] = [];
      const client = await connect(async (input) => {
        urls.push(new URL(String(input)));
        return new Response(snapshot);
      });
      const result = await call(client, 'swiss_query_source', {
        source: 'municipalities',
        operation: 'search',
        params: { query: 'Zurich', canton: 'ZH', bfs_code, date: '2025-01-02' },
      });
      expect(urls[0]?.searchParams.get('date')).toBe('02-01-2025');
      expect(result.structuredContent).toEqual({
        source: 'https://opendata.swiss/en/dataset/historisiertes-gemeindeverzeichnis-der-schweiz',
        attribution:
          'Federal Statistical Office (FSO), Swiss official commune’s historicized list.',
        coverage: 'Swiss Federal Statistical Office municipality register',
        freshness: 'published',
        data: {
          as_of: '2025-01-02',
          total_matching_records: 1,
          returned: 1,
          municipalities: [
            { name: 'Zürich', bfs_code: '261', canton: 'ZH', canton_name: 'Zürich' },
          ],
        },
      });
    },
  );

  it('resolves the canton in 2000 despite HistoricalCode duplicates across levels', async () => {
    const client = await connect(async () => new Response(snapshot));
    const result = await call(client, 'swiss_query_source', {
      source: 'municipalities',
      operation: 'search',
      params: { bfs_code: '261', date: '2000-01-01' },
    });
    expect(result.structuredContent?.data).toEqual({
      as_of: '2000-01-01',
      total_matching_records: 1,
      returned: 1,
      municipalities: [{ name: 'Zürich', bfs_code: '261', canton: 'ZH', canton_name: 'Zürich' }],
    });
  });

  it('filters the seismic catalogue, keeps unknown measurements unknown, and handles no events', async () => {
    const urls: URL[] = [];
    const client = await connect(async (input) => {
      urls.push(new URL(String(input)));
      return urls.length === 1
        ? new Response(
            '#EventID|Time|Latitude|Longitude|Depth/km|Author|Catalog|Contributor|ContributorID|MagType|Magnitude|MagAuthor|EventLocationName|EventType\nabc|2026-01-10T03:51:53.4|46.32|7.33||||SED||MLhc|2.8||Sanetschpass VS|earthquake',
          )
        : new Response(null, { status: 404 });
    });
    const params = {
      from_date: '2026-01-01',
      to_date: '2026-01-10',
      min_magnitude: 2.5,
      bounds: [6, 46, 8, 47],
      limit: 1,
    };
    const request = { source: 'earthquakes', operation: 'events', params };
    const result = await call(client, 'swiss_query_source', request);
    expect(urls[0]?.searchParams.get('minmagnitude')).toBe('2.5');
    expect(urls[0]?.searchParams.get('minlongitude')).toBe('6');
    expect(urls[0]?.searchParams.get('maxlatitude')).toBe('47');
    expect(urls[0]?.searchParams.get('endtime')).toBe('2026-01-10T23:59:59.999Z');
    expect(result.structuredContent?.data).toMatchObject([
      {
        time_utc: '2026-01-10T03:51:53.4Z',
        magnitude: 2.8,
        depth_km: null,
        event_type: 'earthquake',
      },
    ]);
    expect((await call(client, 'swiss_query_source', request)).structuredContent?.data).toEqual([]);
    const invalid = await call(client, 'swiss_query_source', {
      ...request,
      params: { ...params, from_date: '2020-01-01' },
    });
    expect(invalid.isError).toBe(true);
    expect(urls).toHaveLength(2);
  });
});
