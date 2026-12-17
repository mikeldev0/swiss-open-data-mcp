import { createContext } from 'astro/middleware';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ToolSchema } from '@modelcontextprotocol/sdk/types.js';
import { ALL as muse } from '@/pages/mcp/muse';
import { call, connectHttp, noUpstream } from '@test/helpers';

const { env, limit } = vi.hoisted(() => {
  const bindings: { MCP_DIRECTORY_PREVIEW?: string; RATE_LIMITER?: RateLimit } = {};
  return { env: bindings, limit: vi.fn(async () => ({ success: true })) };
});
vi.mock('cloudflare:workers', () => ({ env }));

beforeEach(() => {
  env.MCP_DIRECTORY_PREVIEW = 'muse';
  env.RATE_LIMITER = { limit };
});

const url = 'https://swiss-open-data-preview.example.workers.dev/mcp/muse';

function post(endpoint: string, method: string, params = {}) {
  const request = new Request(endpoint, {
    method: 'POST',
    headers: { Accept: 'application/json, text/event-stream', 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  return muse(createContext({ request, defaultLocale: 'en' }));
}

function lookup() {
  return post(url, 'tools/call', { name: 'swiss_postal_codes', arguments: { postcode: '8001' } });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('serves no Muse tools outside a separately opted-in, rate-limited preview', async () => {
  for (const host of [
    'https://swissdatamcp.ch',
    'https://swiss-open-data-mcp.example.workers.dev',
    'http://swiss-open-data-preview.example.workers.dev',
    'https://swiss-open-data-preview.example.workers.dev.invalid',
  ]) {
    expect((await post(host + '/mcp/muse', 'tools/list')).status).toBe(404);
  }
  for (const value of ['both', 'plugin', 'claude', 'true', '']) {
    env.MCP_DIRECTORY_PREVIEW = value;
    expect((await post(url, 'tools/list')).status).toBe(404);
  }
  delete env.MCP_DIRECTORY_PREVIEW;
  expect((await post(url, 'tools/list')).status).toBe(404);
  env.MCP_DIRECTORY_PREVIEW = 'muse';
  delete env.RATE_LIMITER;
  expect((await post(url, 'tools/list')).status).toBe(404);
  expect(limit).not.toHaveBeenCalled();
});

it('uses native MCP schemas for the reviewed reads, not a gateway, forecast or write', async () => {
  const response = await post(url, 'tools/list');
  const { result } = z
    .object({ result: z.object({ tools: z.array(ToolSchema) }) })
    .parse(await response.json());
  const tools = result.tools;
  expect(tools).toHaveLength(25);
  for (const tool of tools) {
    expect(tool.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    expect(tool.inputSchema.additionalProperties).toBe(false);
    expect(tool.inputSchema.properties).not.toHaveProperty('telemetry');
  }
  const trail = tools.find(({ name }) => name === 'swiss_trail_closures');
  expect(trail?.inputSchema.properties?.bbox).toHaveProperty('items');
  expect(trail?.inputSchema.properties?.bbox).not.toHaveProperty('prefixItems');
});

it('applies the limiter before upstream access and distinguishes unavailable data from an empty match', async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(new Response('provider detail', { status: 503 }));
  vi.stubGlobal('fetch', fetcher);
  limit.mockResolvedValueOnce({ success: false });
  expect((await lookup()).status).toBe(429);
  expect(fetcher).not.toHaveBeenCalled();
  expect(await (await lookup()).json()).toMatchObject({
    result: {
      structuredContent: { data: [], source: 'https://www.openplzapi.org/en/switzerland/' },
    },
  });
  expect(await (await lookup()).json()).toMatchObject({
    result: {
      isError: true,
      content: [{ text: expect.stringContaining('https://www.openplzapi.org/en/switzerland/') }],
    },
  });
});

it('rejects direct calls outside the reviewed scope without tracing or contacting a provider', async () => {
  const fetcher = vi.fn(noUpstream);
  const tracer = { send: vi.fn(), observe: vi.fn() };
  const client = await connectHttp(new URL(url), { profile: 'muse-preview', tracer, fetcher });
  for (const [name, args] of [
    ['swiss_send_feedback', {}],
    ['swiss_open_dataset_records', {}],
    ['swiss_departures', { station: 'Zürich HB' }],
    ['swiss_postal_codes', { postcode: '8001', telemetry: { intent: 'lookup' } }],
    ['swiss_map_layer_at_point', { layer: 'radon', latitude: 46.95, longitude: 7.44 }],
  ] as const) {
    expect((await call(client, name, args)).isError).toBe(true);
  }
  expect(fetcher).not.toHaveBeenCalled();
  expect(tracer.send).not.toHaveBeenCalled();
  expect(tracer.observe).not.toHaveBeenCalled();
});
