import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { describe, expect, it } from 'vitest';
import { handleMcp } from '@/mcp/handler';
import { coreTools, gatewayTools, type Profile } from '@/mcp/names';
import { actions } from '@/mcp/sources';
import { call, noUpstream } from '@test/helpers';

const origin = 'https://swiss-mcp.test';
const path: Record<Profile, string> = { lite: '/mcp', full: '/mcp/full' };

async function open(profile: Profile, fetcher = noUpstream) {
  const client = new Client({ name: 'profile-test', version: '1' });
  const transport = new StreamableHTTPClientTransport(new URL(path[profile], origin), {
    fetch: (input, init) => handleMcp(new Request(input, init), { fetcher, profile }),
  });
  await client.connect(transport);
  return client;
}

/** A raw initialize, as a client pinned to an older protocol version sends it. */
async function initialize(profile: Profile, protocolVersion: string) {
  const response = await handleMcp(
    new Request(origin + path[profile], {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion, capabilities: {}, clientInfo: { name: 'old', version: '1' } },
      }),
    }),
    { profile },
  );
  return (await response.json()) as { result: { protocolVersion: string } };
}

describe.each(['lite', 'full'] as const)('%s profile', (profile) => {
  it.each(['2025-03-26', '2025-06-18'])('negotiates protocol %s', async (version) => {
    expect((await initialize(profile, version)).result.protocolVersion).toBe(version);
  });

  it('verifies the connection locally even when the live train check fails', async () => {
    const client = await open(profile, async () => new Response(null, { status: 504 }));
    try {
      expect((await client.listTools()).tools.some((t) => t.name === 'swiss_find_actions')).toBe(
        true,
      );
      const check = await client.callTool({
        name: 'swiss_find_actions',
        arguments: { query: 'swiss_departures' },
      });
      expect(check.structuredContent).toMatchObject({ data: [{ action: 'swiss_departures' }] });
      const trains = await client.callTool({
        name: 'swiss_departures',
        arguments: { station: 'Zürich HB', limit: 3 },
      });
      expect(trains.isError).toBe(true);
    } finally {
      await client.close();
    }
  });

  it.each([
    ['Station/Location;Date;tre200s0\nBER;202612102310;0', /no current observation/i],
    ['Station/Location;Date;tre200s0\nSMA;202612102310;-', /no current measurements/i],
    ['<html>Unavailable</html>', /upstream/i],
  ] as const)('does not report missing weather as live: %s', async (csv, message) => {
    const client = await open(profile, async () => new Response(csv));
    try {
      const params = { station: 'SMA', variables: ['temperature_c'] };
      const response = await client.callTool(
        profile === 'lite'
          ? {
              name: 'swiss_query_source',
              arguments: { source: 'meteoswiss', operation: 'current', params },
            }
          : { name: 'swiss_weather_now', arguments: params },
      );
      expect(response.isError).toBe(true);
      expect(response.structuredContent).toBeUndefined();
      expect(response.content).toMatchObject([{ text: expect.stringMatching(message) }]);
    } finally {
      await client.close();
    }
  });

  it('passes a lookup ELI directly to Fedlex versions', async () => {
    const eli = 'https://fedlex.data.admin.ch/eli/cc/1999/404';
    const queries: string[] = [];
    const client = await open(profile, async (input) => {
      queries.push(new URL(String(input)).searchParams.get('query') ?? '');
      const act = {
        act: { value: eli },
        sr: { value: '101' },
        title: { value: 'Constitution' },
        date: { value: '1999-04-18' },
      };
      return Response.json({ results: { bindings: queries.length === 1 ? [act] : [] } });
    });
    try {
      const fedlex = (operation: 'act' | 'versions', params: Record<string, unknown>) => {
        if (profile === 'lite')
          return call(client, 'swiss_query_source', { source: 'fedlex', operation, params });
        const tool =
          operation === 'act' ? 'swiss_federal_act_lookup' : 'swiss_federal_act_versions';
        return call(client, tool, params);
      };
      const lookup = await fedlex('act', { identifier: '101' });
      const data = lookup.structuredContent?.data;
      if (!Array.isArray(data)) throw new Error('Expected Fedlex acts');
      expect(data[0]).toMatchObject({ eli });
      const versions = await fedlex('versions', { eli: data[0].eli });
      expect(versions.structuredContent?.data).toEqual([]);
      expect(queries[1]).toContain(`j:isMemberOf <${eli}>`);
    } finally {
      await client.close();
    }
  });

  it('lists read-only tools with small typed schemas and calls one', async () => {
    const urls: string[] = [];
    const client = await open(profile, async (input) => {
      urls.push(String(input));
      return Response.json({ station: { id: '8503000', name: 'Zürich HB' }, stationboard: [] });
    });
    try {
      const { tools } = await client.listTools();
      expect(tools.every((t) => t.annotations?.readOnlyHint)).toBe(true);
      expect(tools.some((t) => t.annotations?.title)).toBe(false);
      expect(tools.every((t) => t.name.startsWith('swiss_'))).toBe(true);
      expect(tools.every((t) => (t.description ?? '').length <= 140)).toBe(true);
      const res = await client.callTool({
        name: 'swiss_departures',
        arguments: { station: 'Zürich HB', limit: 1 },
      });
      expect(res.structuredContent).toMatchObject({
        source: 'https://transport.opendata.ch/',
        freshness: 'live',
        data: { station: { name: 'Zürich HB' }, departures: [] },
      });
      expect(urls).toHaveLength(1);
    } finally {
      await client.close();
    }
  });
});

const reply = () =>
  Promise.resolve(Response.json({ results: [{ attributes: { probability_prozent: 7 } }] }));

describe('one catalogue, two endpoints', () => {
  it('keeps /mcp small and unchanged, and lists every action on /mcp/full', async () => {
    const lite = await open('lite');
    const full = await open('full');
    try {
      const liteNames = (await lite.listTools()).tools.map((t) => t.name);
      const fullNames = (await full.listTools()).tools.map((t) => t.name);
      expect(liteNames).toEqual(
        expect.arrayContaining([...coreTools, ...gatewayTools, 'swiss_catalog_search']),
      );
      expect(fullNames).toEqual(expect.arrayContaining(actions.map((a) => a.tool)));
      expect(fullNames).not.toContain('swiss_query_source');
      expect(new Set(fullNames).size).toBe(fullNames.length);
    } finally {
      await Promise.all([lite.close(), full.close()]);
    }
  });

  it('runs the same action with the same result through both paths', async () => {
    const lite = await open('lite', reply);
    const full = await open('full', reply);
    const params = { layer: 'radon', latitude: 46.95, longitude: 7.44 };
    try {
      const viaGateway = await lite.callTool({
        name: 'swiss_query_source',
        arguments: { source: 'geo-layers', operation: 'at_point', params },
      });
      const direct = await full.callTool({ name: 'swiss_map_layer_at_point', arguments: params });
      expect(direct.isError).not.toBe(true);
      expect(direct.structuredContent).toBeDefined();
      expect(direct).toEqual(viaGateway);
      const invalid = await full.callTool({
        name: 'swiss_map_layer_at_point',
        arguments: { ...params, latitude: 52 },
      });
      expect(invalid.isError).toBe(true);
      const extras = { ...params, unused: true };
      const directExtra = await full.callTool({
        name: 'swiss_map_layer_at_point',
        arguments: extras,
      });
      const gatewayExtra = await lite.callTool({
        name: 'swiss_query_source',
        arguments: { source: 'geo-layers', operation: 'at_point', params: extras },
      });
      expect(directExtra.isError).toBe(true);
      expect(gatewayExtra.isError).toBe(true);
    } finally {
      await Promise.all([lite.close(), full.close()]);
    }
  });

  it('gives every action a unique tool name and a one-sentence card', () => {
    expect(new Set(actions.map((a) => a.tool)).size).toBe(actions.length);
    for (const a of actions) {
      expect(a.tool, a.tool).toMatch(/^swiss_[a-z_]+$/);
      expect(a.description.match(/\. /g), a.tool).toBeNull();
      expect(a.coverage.length, a.tool).toBeGreaterThan(0);
    }
  });
});
