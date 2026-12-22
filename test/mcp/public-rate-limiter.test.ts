import { createContext } from 'astro/middleware';
import { afterEach, expect, it, vi } from 'vitest';
import { ALL as lite } from '@/pages/mcp';
import { ALL as full } from '@/pages/mcp/full';
import { ALL as openai } from '@/pages/mcp/openai';
import { ALL as claude } from '@/pages/mcp/claude';

const { env } = vi.hoisted(() => ({ env: {} as { RATE_LIMITER?: RateLimit } }));
vi.mock('cloudflare:workers', () => ({ env, waitUntil: vi.fn() }));

afterEach(() => {
  delete env.RATE_LIMITER;
  vi.unstubAllGlobals();
});

function postalRequest(path: string) {
  return new Request(new URL(path, 'https://swissdatamcp.ch'), {
    method: 'POST',
    headers: { Accept: 'application/json, text/event-stream', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'swiss_postal_codes', arguments: { postcode: '8001' } },
    }),
  });
}

it.each([
  ['/mcp', lite],
  ['/mcp/full', full],
  ['/mcp/openai', openai],
  ['/mcp/claude', claude],
] as const)('requires the limiter before processing a valid request to %s', async (path, route) => {
  const localities = [{ postalCode: '8001', name: 'Zürich' }];
  const fetcher = vi.fn<typeof fetch>(async () => Response.json(localities));
  vi.stubGlobal('fetch', fetcher);

  const request = postalRequest(path);
  const unavailable = await route(createContext({ request, defaultLocale: 'en' }));
  expect(unavailable.status).toBe(503);
  expect(unavailable.headers.get('Retry-After')).toBe('60');
  expect(unavailable.headers.get('X-Content-Type-Options')).toBe('nosniff');
  expect(await unavailable.text()).toBe('Rate limiter unavailable');
  expect(request.bodyUsed).toBe(false);
  expect(fetcher).not.toHaveBeenCalled();

  const limit = vi.fn<RateLimit['limit']>().mockResolvedValue({ success: true });
  env.RATE_LIMITER = { limit };
  const allowed = await route(createContext({ request: postalRequest(path), defaultLocale: 'en' }));
  expect(allowed.status).toBe(200);
  expect(await allowed.json()).toMatchObject({
    id: 1,
    result: { structuredContent: { data: localities } },
  });
  expect(limit).toHaveBeenCalledOnce();
  expect(fetcher).toHaveBeenCalledOnce();
});
