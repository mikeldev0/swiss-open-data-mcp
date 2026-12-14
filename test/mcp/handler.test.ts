import { describe, expect, it } from 'vitest';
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

  it('applies the rate limit before reading the body', async () => {
    const request = new Request(url, { method: 'POST', body: '{}' });
    const response = await handleMcp(request, { rateLimiter: deny });
    expect(request.bodyUsed).toBe(false);
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('60');
  });
});

describe('Streamable HTTP', () => {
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
