import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { describe, expect, it } from 'vitest';
import { handleMcp } from '@/mcp/handler';
import { coreTools, findActionsTool, gatewayTools } from '@/mcp/names';
import { noUpstream } from '@test/helpers';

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
    const response = await handleMcp(new Request(url, { method: 'POST', body: '{}' }), {
      rateLimiter: deny,
    });
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('60');
  });
});

describe('Streamable HTTP', () => {
  it('initializes, lists read-only tools and calls one', async () => {
    const client = new Client({ name: 'test', version: '1' });
    const transport = new StreamableHTTPClientTransport(new URL(url), {
      fetch: (input, init) => handleMcp(new Request(input, init), { fetcher: noUpstream }),
    });
    await client.connect(transport);
    try {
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
      expect(JSON.stringify(found.structuredContent)).toContain('catalogue_only');
    } finally {
      await client.close();
    }
  });
});
