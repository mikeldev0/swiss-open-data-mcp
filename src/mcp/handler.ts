import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { readBoundedBody, type Api, type Fetcher } from '@/mcp/http';
import type { Profile } from '@/mcp/names';
import type { Tracer } from '@/mcp/telemetry';
import { makeServer } from '@/mcp/server';

export const maxRequestBytes = 24_576;

export interface McpContext {
  rateLimiter?: RateLimit | undefined;
  fetcher?: Fetcher;
  forecast?: Api['forecast'];
  profile?: Profile;
  tracer?: Tracer | undefined;
}

const plain = (body: string, status: number, headers?: HeadersInit) =>
  new Response(body, { status, ...(headers && { headers }) });

async function rateLimited(request: Request, limiter?: RateLimit): Promise<boolean> {
  if (!limiter) return false;
  const key = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  return !(await limiter.limit({ key })).success;
}

/** Stateless Streamable HTTP endpoint: one server per request, JSON responses, bounded body. */
export async function handleMcp(request: Request, context: McpContext = {}): Promise<Response> {
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return plain('Origin not allowed', 403);
  if (request.method !== 'POST')
    return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  if (await rateLimited(request, context.rateLimiter))
    return plain('Rate limit exceeded', 429, { 'Retry-After': '60' });
  const reader = request.body?.getReader();
  if (!reader) return plain('Missing body', 400);
  const body = await readBoundedBody(reader, maxRequestBytes);
  if (body === null) return plain('Body too large', 413);

  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
  const server = makeServer(context.fetcher, context.profile, context.tracer, context.forecast);
  await server.connect(transport);
  try {
    return await transport.handleRequest(
      new Request(request.url, { method: 'POST', headers: request.headers, body }),
    );
  } finally {
    await server.close();
  }
}
