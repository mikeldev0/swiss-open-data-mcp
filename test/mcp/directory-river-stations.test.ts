import { expect, it, vi } from 'vitest';
import { call, connectHttp, noUpstream } from '@test/helpers';
import snapshot from '@/mcp/foen-stations.json';

const host = 'https://swissdatamcp.ch';
const tool = 'swiss_river_stations';

it('keeps a bounded snapshot of distinct, complete FOEN station records in station-number order', () => {
  const ids = snapshot.stations.map(({ id }) => id);
  expect(ids.length).toBeGreaterThan(200);
  expect(ids.length).toBeLessThan(500);
  expect(ids).toEqual([...new Set(ids)].toSorted());
  for (const { id, name, water } of snapshot.stations) {
    expect(id).toMatch(/^\d{4}$/);
    expect(name).toMatch(/\S/);
    expect(water).toMatch(/\S/);
  }
});

it.each(['plugin', 'claude'] as const)(
  'searches the dated FOEN snapshot without sharing a query in %s',
  async (profile) => {
    const path = profile === 'plugin' ? '/mcp/openai' : '/mcp/claude';
    const fetcher = vi.fn(noUpstream);
    const client = await connectHttp(new URL(path, host), { profile, fetcher });
    const bern = await call(client, tool, { query: '  SCHÖNAU  ' });
    expect(bern.structuredContent).toEqual({
      data: {
        total_matching_records: 1,
        returned: 1,
        stations: [{ id: '2135', name: 'Bern, Schönau', water: 'Aare' }],
      },
      source: 'https://api.data-platform.cloud.bafu.admin.ch/en/dataproduct-water-observations',
      coverage: 'Switzerland, FOEN gauging stations',
      freshness: 'published',
      attribution: expect.stringContaining(
        `Federal Office for the Environment FOEN, Hydrological observations. Station metadata retrieved ${snapshot.retrieved}`,
      ),
    });
    expect(JSON.parse(bern.content[0]!.text)).toEqual(bern.structuredContent);
    const emme = await call(client, tool, { query: 'Emmenmatt', limit: 1 });
    expect(emme.structuredContent?.data).toMatchObject({
      returned: 1,
      stations: [{ id: '0070', name: 'Emmenmatt', water: 'Emme' }],
    });
    const aare = (await call(client, tool, { query: 'aare' })).structuredContent?.data as {
      total_matching_records: number;
      returned: number;
      stations: typeof snapshot.stations;
    };
    expect(aare.returned).toBe(5);
    expect(aare.stations).toHaveLength(5);
    expect(aare.total_matching_records).toBeGreaterThan(5);
    expect((await call(client, tool, { query: 'no-such-water' })).structuredContent?.data).toEqual({
      total_matching_records: 0,
      returned: 0,
      stations: [],
    });
    for (const invalid of [
      { query: ' ' },
      { query: 'Aare', limit: 11 },
      { query: 'Aare', extra: 1 },
    ])
      expect((await call(client, tool, invalid)).isError).toBe(true);
    expect(fetcher).not.toHaveBeenCalled();
  },
);
