import { describe, expect, it } from 'vitest';
import type { JsonObject } from '@/lib/json';
import { handleMcp, handlePublicMcp } from '@/mcp/handler';
import { findActionsTool } from '@/mcp/names';

const url = 'https://swiss-mcp.test/mcp';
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
    expect((await handleMcp(request)).status).toBe(413);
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
    const response = await handleMcp(request);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: -32600 } });
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });

  it('refuses a public request before consuming its body when the limiter is absent', async () => {
    const request = new Request(url, { method: 'POST', body: '{}' });
    const response = await handlePublicMcp(request, { rateLimiter: undefined });
    expect(request.bodyUsed).toBe(false);
    expect(response.status).toBe(503);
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

  it('calls catalogue discovery over stateless HTTP', async () => {
    const response = await postRpc({
      method: 'tools/call',
      params: { name: 'swiss_find_sources', arguments: { query: 'lobbywatch' } },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      result: { structuredContent: { data: [{ id: 'lobbywatch', status: 'catalogue_only' }] } },
    });
  });
});
