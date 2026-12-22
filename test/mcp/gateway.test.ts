import type { JsonObject } from '@/lib/json';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { sources } from '@/mcp/catalog';
import { adapters } from '@/mcp/sources';
import { descriptors } from '@/mcp/sources/descriptors';
import { directoryTools } from '@/mcp/directory';
import { call, connect, connectHttp, noUpstream } from '@test/helpers';
import recorded from '@test/fixtures/providers.json';

describe('catalogue', () => {
  it('has unique ids and HTTPS citation links', () => {
    expect(new Set(sources.map((s) => s.id)).size).toBe(sources.length);
    expect(sources.every((s) => s.url.startsWith('https://'))).toBe(true);
  });

  it('routes every curated operation search hint to an available operation', () => {
    for (const { id, operations, search } of descriptors)
      for (const name of Object.keys(search?.operations ?? {}))
        expect(operations?.[name], id + '/' + name).toBeDefined();
  });

  it('marks every adapter source as live', () => {
    for (const id of Object.keys(adapters))
      expect(sources.find((s) => s.id === id)?.status, id).toBe('live');
  });
});

describe('gateway resources', () => {
  it('reads a known catalogue resource and rejects a missing one over Streamable HTTP', async () => {
    const client = await connectHttp(new URL('https://swissdatamcp.ch/mcp'), {
      fetcher: noUpstream,
    });
    const uri = 'swiss://sources/geo-admin';
    const resource = await client.readResource({ uri });
    expect(resource.contents).toMatchObject([
      { uri, mimeType: 'application/json', text: expect.stringContaining('"id":"geo-admin"') },
    ]);
    await expect(client.readResource({ uri: 'swiss://sources/retired' })).rejects.toMatchObject({
      code: -32002,
    });
  });
});

describe('gateway tools', () => {
  it('send operation schemas only on request', async () => {
    const client = await connect(noUpstream);
    const { tools } = await client.listTools();
    expect(JSON.stringify(tools)).not.toContain('radon');
    const res = await call(client, 'swiss_describe_source', { source: 'geo-layers' });
    const data = res.structuredContent?.data as { operations: { name: string }[] };
    const point = data.operations.find((op) => op.name === 'at_point');
    expect(point).toHaveProperty('params.properties.layer.enum', [
      'radon',
      'solar_roof',
      'building_zone',
    ]);
  });

  it('validate params, run the operation and cite the source', async () => {
    const urls: URL[] = [];
    const client = await connect(async (input) => {
      urls.push(new URL(String(input)));
      return Response.json({ results: [{ attributes: { probability_prozent: 12 } }] });
    });
    const query = (params: JsonObject, operation = 'at_point', source = 'geo-layers') =>
      call(client, 'swiss_query_source', { source, operation, params });
    const params = { layer: 'radon', latitude: 46.95, longitude: 7.44 };
    const ok = await query(params);
    expect(ok.structuredContent).toEqual({
      source: 'https://data.geo.admin.ch/api/stac/v0.9/collections/ch.bag.radonkarte',
      attribution: expect.stringMatching(/300 Bq\/m³.*Commercial use requires prior permission/),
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
  });

  it.each([undefined, 'https://data.geo.admin.ch/?key=private', 'http://data.geo.admin.ch/'])(
    'does not serve a selected layer with a missing or private dataset citation (%s)',
    async (link) => {
      const layer = directoryTools.plugin.get('swiss_map_layer_at_point')!.action;
      const selector = vi.spyOn(layer, 'citationFor').mockReturnValue(link);
      onTestFinished(() => {
        selector.mockRestore();
      });
      const fetcher = vi.fn<typeof fetch>(async () => Response.json({ results: [] }));
      const client = await connectHttp(new URL('https://swiss-mcp.test/mcp/openai'), {
        profile: 'plugin',
        fetcher,
      });
      const response = await call(client, 'swiss_map_layer_at_point', {
        layer: 'solar_roof',
        latitude: 46.95,
        longitude: 7.44,
      });
      expect(response.isError).toBe(true);
      expect(response.structuredContent).toBeUndefined();
      expect(response.content[0]!.text).not.toMatch(/private|docs\.geo\.admin\.ch/);
      expect(fetcher).not.toHaveBeenCalled();
      expect(selector).toHaveBeenCalledOnce();
    },
  );

  it('keeps the catalogue link and exposes the same specific citation throughout', async () => {
    const client = await connect(async () =>
      Response.json({
        height: '540',
        source: 'https://unrelated.example/data',
        attribution: 'other',
      }),
    );
    const selection = { source: 'geo-admin', operation: 'elevation' };
    const searched = await call(client, 'swiss_find_actions', { query: 'elevation' });
    const described = await call(client, 'swiss_describe_source', selection);
    const result = await call(client, 'swiss_query_source', {
      ...selection,
      params: { easting: 2_600_000, northing: 1_200_000 },
    });
    const citation = 'https://docs.geo.admin.ch/access-data/get-point-height.html';
    expect(searched.structuredContent?.data).toMatchObject([
      { action: 'swiss_elevation', source_url: citation },
    ]);
    expect(described.structuredContent?.data).toMatchObject({
      url: 'https://api3.geo.admin.ch/',
      source_url: citation,
    });
    expect(result.structuredContent).toMatchObject({
      source: citation,
      attribution: expect.stringContaining('swisstopo'),
    });
  });

  it('keeps the ortsnamen ID but credits both federal gazetteer layers', async () => {
    const { args, body } = recorded.swiss_place_names;
    const client = await connect(async () => new Response(body));
    const result = await call(client, 'swiss_query_source', {
      source: 'ortsnamen',
      operation: 'search',
      params: args,
    });
    expect(result.structuredContent).toMatchObject({
      source: 'https://docs.geo.admin.ch/access-data/search.html',
      attribution: expect.stringMatching(
        /swissNAMES3D.*swisstopo.*Federal Office of Transport.*haltestellen-des-offentlichen-verkehrs/,
      ),
    });
  });

  it('parse the MeteoSwiss CSV for one station', async () => {
    const csv =
      'Station/Location;Date;tre200s0;ure200s0\nSMA;202612092100;2.2;97.9\nBER;202612092100;-;80\n';
    const client = await connect(async () => new Response(csv));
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
  });
});
