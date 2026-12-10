import { describe, expect, it } from 'vitest';
import { sources } from '../../src/mcp/catalog';
import { adapters } from '../../src/mcp/sources';
import { call, connect, noUpstream } from '../helpers';

describe('catalogue', () => {
  it('has unique ids and HTTPS citation links', () => {
    expect(new Set(sources.map((s) => s.id)).size).toBe(sources.length);
    expect(sources.every((s) => s.url.startsWith('https://'))).toBe(true);
  });

  it('marks every adapter source as live', () => {
    for (const id of Object.keys(adapters))
      expect(sources.find((s) => s.id === id)?.status, id).toBe('live');
  });
});

describe('gateway tools', () => {
  it('send operation schemas only on request', async () => {
    const client = await connect(noUpstream);
    try {
      const { tools } = await client.listTools();
      expect(JSON.stringify(tools)).not.toContain('radon');
      const res = await call(client, 'swiss_describe_source', { source: 'geo-layers' });
      expect(JSON.stringify(res.structuredContent)).toContain(
        '"enum":["radon","solar_roof","building_zone"]',
      );
      const live = await call(client, 'swiss_find_sources', { live_only: true });
      const data = live.structuredContent?.data as { status: string }[];
      expect(data.every((s) => s.status === 'live')).toBe(true);
    } finally {
      await client.close();
    }
  });

  it('validate params, run the operation and cite the source', async () => {
    const urls: URL[] = [];
    const client = await connect(async (input) => {
      urls.push(new URL(String(input)));
      return Response.json({ results: [{ attributes: { probability_prozent: 12 } }] });
    });
    const query = (
      params: Record<string, unknown>,
      operation = 'at_point',
      source = 'geo-layers',
    ) => call(client, 'swiss_query_source', { source, operation, params });
    try {
      const params = { layer: 'radon', latitude: 46.95, longitude: 7.44 };
      const ok = await query(params);
      expect(ok.structuredContent).toEqual({
        source: 'https://docs.geo.admin.ch/',
        data: [{ radon_probability_percent: 12 }],
        coverage: 'Switzerland',
        freshness: 'estimated',
      });
      expect(urls[0]?.searchParams.get('layers')).toBe('all:ch.bag.radonkarte');

      const outside = await query({ ...params, latitude: 52 });
      expect(outside.isError).toBe(true);
      expect(outside.content[0]?.text).toMatch(/latitude/);
      expect((await query({ ...params, url: 'https://evil.test' })).isError).toBe(true);
      expect((await query({}, 'search', 'nominatim')).content[0]?.text).toMatch(
        /swiss_describe_source/,
      );
      expect(urls).toHaveLength(1);
    } finally {
      await client.close();
    }
  });

  it('parse the MeteoSwiss CSV for one station', async () => {
    const csv =
      'Station/Location;Date;tre200s0;ure200s0\nSMA;202612092100;2.2;97.9\nBER;202612092100;-;80\n';
    const client = await connect(async () => new Response(csv));
    try {
      const res = await call(client, 'swiss_query_source', {
        source: 'meteoswiss',
        operation: 'current',
        params: { station: 'sma' },
      });
      expect(res.structuredContent?.data).toEqual({
        station: 'SMA',
        time_utc: '202612092100',
        temperature_c: 2.2,
        humidity_percent: 97.9,
      });
    } finally {
      await client.close();
    }
  });
});
