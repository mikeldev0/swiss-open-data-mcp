import { describe, expect, it, vi } from 'vitest';
import type { JsonObject } from '@/lib/json';
import { handleMcp } from '@/mcp/handler';
import { coreTools, findActionsTool, gatewayTools } from '@/mcp/names';
import { noUpstream, connectHttp } from '@test/helpers';

const url = 'https://swiss-mcp.test/mcp';
const allow: RateLimit = { limit: async () => ({ success: true }) };
const deny: RateLimit = { limit: async () => ({ success: false }) };

describe('HTTP safeguards', () => {
  it('only accepts POST', async () => {
    expect((await handleMcp(new Request(url))).status).toBe(405);
  });

  it('rejects other origins', async () => {
    const request = new Request(url, {
      method: 'POST',
      headers: { Origin: 'https://elsewhere.test' },
      body: '{}',
    });
    expect((await handleMcp(request)).status).toBe(403);
  });

  it('rejects bodies over 24 KiB', async () => {
    const request = new Request(url, { method: 'POST', body: ' '.repeat(24_577) });
    expect((await handleMcp(request, { rateLimiter: allow })).status).toBe(413);
  });

  it('rejects JSON-RPC batches so one request cannot amplify provider calls', async () => {
    const request = new Request(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify([
        { jsonrpc: '2.0', id: 1, method: 'ping' },
        { jsonrpc: '2.0', id: 2, method: 'ping' },
      ]),
    });
    const response = await handleMcp(request, { fetcher: noUpstream });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: -32600 } });
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });

  it('fails closed with a controlled response when the rate limiter throws', async () => {
    const broken: RateLimit = {
      limit: async () => {
        throw new Error('limiter down');
      },
    };
    const response = await handleMcp(new Request(url, { method: 'POST', body: '{}' }), {
      rateLimiter: broken,
    });
    expect(response.status).toBe(503);
  });

  it('propagates client cancellation to the provider fetch', async () => {
    const controller = new AbortController();
    let providerSignal: AbortSignal | undefined;
    const request = new Request(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'swiss_postal_codes', arguments: { postcode: '8001' } },
      }),
      signal: controller.signal,
    });
    const pending = handleMcp(request, {
      fetcher: (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          providerSignal = init?.signal ?? undefined;
          providerSignal?.addEventListener('abort', () => reject(providerSignal?.reason));
        }),
    });
    await vi.waitFor(() => expect(providerSignal).toBeDefined());
    controller.abort();
    await expect(pending).resolves.toMatchObject({ status: 200 });
    expect(providerSignal?.aborted).toBe(true);
  });

  it('applies the rate limit before reading the body', async () => {
    const request = new Request(url, { method: 'POST', body: '{}' });
    const response = await handleMcp(request, { rateLimiter: deny });
    expect(request.bodyUsed).toBe(false);
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('60');
  });
});

function postRpc(message: JsonObject, version?: string) {
  return handleMcp(
    new Request(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        ...(version === undefined ? {} : { 'MCP-Protocol-Version': version }),
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, ...message }),
    }),
    { fetcher: noUpstream },
  );
}

function initialize(protocolVersion: string) {
  return postRpc({
    method: 'initialize',
    params: { protocolVersion, capabilities: {}, clientInfo: { name: 'test', version: '1' } },
  });
}

describe('Streamable HTTP', () => {
  it.each(['2025-11-25', '2025-06-18'])('negotiates %s and lists tools', async (version) => {
    const offer = await initialize(version);
    expect(offer.status).toBe(200);
    expect(await offer.json()).toMatchObject({ result: { protocolVersion: version } });
    const discovery = await postRpc({ method: 'tools/list' }, version);
    expect(discovery.status).toBe(200);
    expect(await discovery.json()).toMatchObject({
      result: {
        tools: expect.arrayContaining([expect.objectContaining({ name: findActionsTool })]),
      },
    });
  });

  it.each(['2024-11-05', '2025-03-26', '2099-01-01'])(
    'offers a supported revision instead of %s and rejects an explicit unsupported header',
    async (version) => {
      const offer = await initialize(version);
      expect(offer.status).toBe(200);
      expect(await offer.json()).toMatchObject({ result: { protocolVersion: '2025-11-25' } });
      const response = await postRpc({ method: 'ping' }, version);
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ error: { code: -32000 } });
    },
  );

  it('accepts a request without the optional protocol header', async () => {
    const response = await postRpc({ method: 'ping' });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id: 1, result: {} });
  });

  it('initializes, lists read-only tools and calls one', async () => {
    const client = await connectHttp(new URL(url), { fetcher: noUpstream });
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).toSorted()).toEqual(
      [
        ...coreTools,
        ...gatewayTools,
        findActionsTool,
        'swiss_catalog_search',
        'swiss_open_dataset_records',
      ].toSorted(),
    );
    expect(tools.every((tool) => tool.annotations?.readOnlyHint)).toBe(true);
    const found = await client.callTool({
      name: 'swiss_find_sources',
      arguments: { query: 'lobbywatch' },
    });
    expect(found.structuredContent).toMatchObject({
      data: [{ id: 'lobbywatch', status: 'catalogue_only' }],
    });
  });
});
