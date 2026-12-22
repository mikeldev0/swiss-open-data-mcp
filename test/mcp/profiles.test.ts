import type { JsonObject } from '@/lib/json';
import { InitializeResultSchema } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { handleMcp } from '@/mcp/handler';
import { coreTools, endpointPath, gatewayTools, type Profile } from '@/mcp/names';
import { actions } from '@/mcp/sources';
import type { ServerProfile } from '@/mcp/server';
import { call, noUpstream, connectHttp } from '@test/helpers';

const origin = 'https://swiss-mcp.test';

function open(profile: Profile, fetcher = noUpstream) {
  return connectHttp(new URL(endpointPath[profile], origin), { fetcher, profile });
}

/** One raw JSON-RPC request, as a client pinned to an older protocol version sends it. */
function post(profile: ServerProfile, message: JsonObject, headers: Record<string, string> = {}) {
  return handleMcp(
    new Request(new URL('/mcp', origin), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        ...headers,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, ...message }),
    }),
    { profile, fetcher: noUpstream },
  );
}

async function initialize(profile: ServerProfile, protocolVersion: string) {
  const response = await post(profile, {
    method: 'initialize',
    params: { protocolVersion, capabilities: {}, clientInfo: { name: 'old', version: '1' } },
  });
  return z.object({ result: InitializeResultSchema }).parse(await response.json());
}

describe.each(['lite', 'full', 'claude', 'plugin'] as const)('%s protocol', (profile) => {
  it.each([
    ['2025-11-25', '2025-11-25'],
    ['2025-06-18', '2025-06-18'],
    ['2025-03-26', '2025-03-26'],
    ['2024-11-05', '2024-11-05'],
    ['2099-01-01', '2025-11-25'],
  ])('negotiates %s as %s', async (requested, negotiated) => {
    expect((await initialize(profile, requested)).result.protocolVersion).toBe(negotiated);
  });

  it.each(['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'])(
    'lists tools for a client that sends the %s header',
    async (version) => {
      const response = await post(
        profile,
        { method: 'tools/list' },
        { 'MCP-Protocol-Version': version },
      );
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ result: { tools: expect.any(Array) } });
    },
  );
});

describe.each(['lite', 'full'] as const)('%s profile', (profile) => {
  it('does not advertise list-changed notifications it cannot emit', async () => {
    const { capabilities } = (await initialize(profile, '2025-06-18')).result;
    expect(capabilities.tools?.listChanged).toBe(false);
    expect(capabilities.resources?.listChanged).toBe(false);
    expect(capabilities.prompts?.listChanged).toBe(false);
  });

  it('verifies the connection locally even when the live train check fails', async () => {
    const client = await open(profile, async () => new Response(null, { status: 504 }));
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
  });

  it.each([
    ['Station/Location;Date;tre200s0\nBER;202612102310;0', /no current observation/i],
    ['Station/Location;Date;tre200s0\nSMA;202612102310;-', /no current measurements/i],
    ['<html>Unavailable</html>', /upstream/i],
  ] as const)('does not report missing weather as live: %s', async (csv, message) => {
    const client = await open(profile, async () => new Response(csv));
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
    const fedlex = (operation: 'act' | 'versions', params: JsonObject) => {
      if (profile === 'lite')
        return call(client, 'swiss_query_source', { source: 'fedlex', operation, params });
      const tool = operation === 'act' ? 'swiss_federal_act_lookup' : 'swiss_federal_act_versions';
      return call(client, tool, params);
    };
    const lookup = await fedlex('act', { identifier: '101' });
    const data = lookup.structuredContent?.data;
    const [act] = z.array(z.object({ eli: z.string() })).parse(data);
    expect(act?.eli).toBe(eli);
    const versions = await fedlex('versions', { eli: act?.eli });
    expect(versions.structuredContent?.data).toEqual([]);
    expect(queries[1]).toContain(`j:isMemberOf <${eli}>`);
  });

  it('lists read-only tools with short descriptions and calls departures', async () => {
    const urls: string[] = [];
    const client = await open(profile, async (input) => {
      urls.push(String(input));
      return Response.json({ station: { id: '8503000', name: 'Zürich HB' }, stationboard: [] });
    });
    const { tools } = await client.listTools();
    if (profile === 'lite') {
      expect(tools.map((tool) => tool.name)).toEqual(
        expect.arrayContaining([...coreTools, ...gatewayTools, 'swiss_catalog_search']),
      );
    } else {
      const names = tools.map((tool) => tool.name);
      expect(names).toEqual(expect.arrayContaining(actions.map((a) => a.tool)));
      expect(names).not.toContain('swiss_query_source');
      expect(new Set(names).size).toBe(names.length);
    }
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
  });
});

it.each([
  'lite',
  'full',
  'muse-preview',
  'plugin',
  'claude',
  'plugin-preview',
  'claude-preview',
] as const)('tells %s agents how long Opendata.ch keeps transport queries', async (profile) => {
  const { instructions } = (await initialize(profile, '2025-11-25')).result;
  expect(instructions).toContain(
    'Opendata.ch logs request URLs for 30 days and publishes queried boards and routes for 35 days without caller IDs; prefer public stops over private addresses.',
  );
});

const reply = () =>
  Promise.resolve(Response.json({ results: [{ attributes: { probability_prozent: 7 } }] }));

describe('one catalogue, two endpoints', () => {
  it('runs the same action with the same result through both paths', async () => {
    const lite = await open('lite', reply);
    const full = await open('full', reply);
    const params = { layer: 'radon', latitude: 46.95, longitude: 7.44 };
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
