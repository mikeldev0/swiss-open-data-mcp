import { ToolSchema } from '@modelcontextprotocol/sdk/types.js';
import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { directoryTools } from '@/mcp/directory';
import worker from '@/muse-review-worker';

const origin = 'https://muse-review.example.invalid';
const path = '/mcp/muse';
const token = 'A'.repeat(43);

function bindings() {
  const limit = vi.fn<RateLimit['limit']>().mockResolvedValue({ success: true });
  return {
    MUSE_REVIEW_ENABLED: 'true',
    MUSE_REVIEW_ORIGIN: origin,
    MUSE_REVIEW_TOKEN: token,
    RATE_LIMITER: { limit },
  };
}

function post(url = origin + path, authorization = `Bearer ${token}`, params?: object) {
  return new Request(url, {
    method: 'POST',
    headers: {
      Accept: 'application/json, text/event-stream',
      Authorization: authorization,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: params ? 'tools/call' : 'tools/list',
      params: params ?? {},
    }),
  });
}

function callTool(name: string, args = {}) {
  return post(undefined, undefined, { name, arguments: args });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it('cannot serve the profile without explicit activation, exact origin, credential and limiter', async () => {
  const env = bindings();
  for (const override of [
    { MUSE_REVIEW_ENABLED: 'false' },
    { MUSE_REVIEW_ENABLED: undefined },
    { MUSE_REVIEW_ORIGIN: '' },
    { MUSE_REVIEW_TOKEN: undefined },
    { MUSE_REVIEW_TOKEN: 'short' },
    { RATE_LIMITER: undefined },
  ]) {
    expect((await worker.fetch(post(), { ...env, ...override })).status).toBe(404);
  }
  for (const url of [
    `http://muse-review.example.invalid${path}`,
    `https://swissdatamcp.ch${path}`,
    origin + '/',
    origin + '/mcp',
    origin + '/mcp/full',
    origin + '/mcp/openai',
    origin + '/mcp/claude',
    origin + '/health',
    origin + '/muse-privacy.txt',
    origin + path + '/',
    origin + path + '?token=unused',
  ]) {
    expect((await worker.fetch(post(url), env)).status).toBe(404);
  }
  expect(env.RATE_LIMITER.limit).not.toHaveBeenCalled();
});

it('requires a valid non-interactive credential and lists only the reviewed tools', async () => {
  const env = bindings();
  for (const invalid of ['', 'Bearer short', `Bearer ${'B'.repeat(43)}`]) {
    const response = await worker.fetch(post(origin + path, invalid), env);
    expect(response.status).toBe(401);
    expect(response.headers.get('WWW-Authenticate')).toBe('Bearer');
  }
  const rotated = { ...env, MUSE_REVIEW_TOKEN: 'C'.repeat(43) };
  expect((await worker.fetch(post(), rotated)).status).toBe(401);
  expect(env.RATE_LIMITER.limit).not.toHaveBeenCalled();

  const response = await worker.fetch(post(), env);
  expect(response.status).toBe(200);
  const { result } = z
    .object({ result: z.object({ tools: z.array(ToolSchema) }) })
    .parse(await response.json());
  expect(result.tools.map(({ name }) => name).toSorted()).toEqual(
    [...directoryTools['muse-preview'].keys()].toSorted(),
  );
  expect(result.tools).toHaveLength(25);
  for (const tool of result.tools) {
    expect(tool.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    expect(tool.inputSchema.properties).not.toHaveProperty('telemetry');
  }
});

it('blocks over-quota requests, limiter failures, and operations outside the scope', async () => {
  const env = bindings();
  const upstream = vi.fn();
  vi.stubGlobal('fetch', upstream);

  env.RATE_LIMITER.limit.mockResolvedValueOnce({ success: false });
  const limited = await worker.fetch(callTool('swiss_postal_codes', { postcode: '8001' }), env);
  expect(limited.status).toBe(429);
  expect(limited.headers.get('Retry-After')).toBe('60');
  env.RATE_LIMITER.limit.mockRejectedValueOnce(new Error('Unavailable'));
  expect(
    (await worker.fetch(callTool('swiss_postal_codes', { postcode: '8001' }), env)).status,
  ).toBe(503);

  for (const name of ['swiss_send_feedback', 'swiss_find_actions', 'swiss_weather_forecast']) {
    const request = callTool(name);
    expect(await (await worker.fetch(request, env)).json()).toMatchObject({
      result: { isError: true },
    });
  }
  expect(upstream).not.toHaveBeenCalled();
});

it('preserves useful source errors instead of fabricating empty results', async () => {
  const env = bindings();
  const upstream = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(new Response('provider detail', { status: 503 }));
  vi.stubGlobal('fetch', upstream);

  expect(
    await (await worker.fetch(callTool('swiss_postal_codes', { postcode: '8001' }), env)).json(),
  ).toMatchObject({
    result: {
      structuredContent: { data: [], source: 'https://www.openplzapi.org/en/switzerland/' },
    },
  });
  const failure = await (
    await worker.fetch(callTool('swiss_postal_codes', { postcode: '8001' }), env)
  ).json();
  expect(failure).toMatchObject({
    result: {
      isError: true,
      content: [{ text: expect.stringContaining('https://www.openplzapi.org/en/switzerland/') }],
    },
  });
  expect(JSON.stringify(failure)).not.toContain('provider detail');
  for (const [input, init] of upstream.mock.calls) {
    expect(new Request(input, init).headers.has('Authorization')).toBe(false);
  }
});
