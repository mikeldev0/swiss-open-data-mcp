import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { parseJson } from '@/lib/json';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { readBoundedBody, type Api, type Fetcher } from '@/mcp/http';
import type { Tracer } from '@/mcp/telemetry';
import { makeServer, type ServerProfile } from '@/mcp/server';

export const maxRequestBytes = 24_576;
const preferredProtocol = '2025-11-25';
const supportedProtocols = new Set([preferredProtocol, '2025-06-18']);

export interface McpContext {
  rateLimiter?: RateLimit | undefined;
  fetcher?: Fetcher;
  forecast?: Api['forecast'];
  profile?: ServerProfile;
  tracer?: Tracer | undefined;
}

const securityHeaders = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
};
const plain = (body: string, status: number, headers?: HeadersInit) =>
  new Response(body, { status, headers: { ...securityHeaders, ...headers } });

const rateLimiterUnavailable = () =>
  plain('Rate limiter unavailable', 503, { 'Retry-After': '60' });

async function rateLimited(request: Request, limiter?: RateLimit): Promise<boolean> {
  if (!limiter) return false;
  const key = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  return !(await limiter.limit({ key })).success;
}

async function rateLimitResponse(request: Request, limiter?: RateLimit) {
  try {
    return (await rateLimited(request, limiter))
      ? plain('Rate limit exceeded', 429, { 'Retry-After': '60' })
      : undefined;
  } catch {
    return rateLimiterUnavailable();
  }
}

function protocolError(code: number, message: string): Response {
  return Response.json(
    { jsonrpc: '2.0', id: null, error: { code, message } },
    {
      status: 400,
      headers: securityHeaders,
    },
  );
}

/** Negotiate only revisions this stateless, unbatched endpoint implements. */
function transportMessage(request: Request, body: string) {
  // oxlint-disable-next-line swiss-mcp/no-explicit-unknown -- The SDK guard validates the raw JSON-RPC object, including its open extension fields.
  let message: unknown;
  try {
    message = parseJson(body);
  } catch {
    // Let the SDK return its usual media-type and JSON parse errors for malformed bodies.
    return {};
  }
  if (isInitializeRequest(message)) {
    if (supportedProtocols.has(message.params.protocolVersion)) return { parsedBody: message };
    return {
      parsedBody: { ...message, params: { ...message.params, protocolVersion: preferredProtocol } },
    };
  }
  const protocol = request.headers.get('MCP-Protocol-Version');
  if (protocol !== null && !supportedProtocols.has(protocol))
    return protocolError(
      -32000,
      `Unsupported MCP protocol version; use ${[...supportedProtocols].join(' or ')}`,
    );
  return { parsedBody: message };
}

function guardResponse(request: Request) {
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return plain('Origin not allowed', 403);
  if (request.method !== 'POST')
    return new Response(null, { status: 405, headers: { Allow: 'POST', ...securityHeaders } });
  return undefined;
}

/** Hosted public routes require a live limiter; direct fixtures may deliberately omit it. */
export async function handlePublicMcp(
  request: Request,
  context: McpContext & { rateLimiter: RateLimit | undefined },
): Promise<Response> {
  return context.rateLimiter
    ? handleMcp(request, context)
    : (guardResponse(request) ?? rateLimiterUnavailable());
}

/** Stateless Streamable HTTP endpoint: one server per request, JSON responses, bounded body. */
export async function handleMcp(request: Request, context: McpContext = {}): Promise<Response> {
  const guard = guardResponse(request);
  if (guard) return guard;
  const limited = await rateLimitResponse(request, context.rateLimiter);
  if (limited) return limited;
  const reader = request.body?.getReader();
  if (!reader) return plain('Missing body', 400);
  const body = await readBoundedBody(reader, maxRequestBytes);
  if (body === null) return plain('Body too large', 413);
  // Batching was removed in 2025-06-18.
  if (body.trimStart().startsWith('['))
    return protocolError(-32600, 'Batch requests are not supported');
  const message = transportMessage(request, body);
  if (message instanceof Response) return message;

  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
  const server = makeServer(context.fetcher, context.profile, context.tracer, {
    forecast: context.forecast,
    signal: request.signal,
  });
  await server.connect(transport);
  try {
    const response = await transport.handleRequest(
      new Request(request.url, {
        method: 'POST',
        headers: request.headers,
        body,
        signal: request.signal,
      }),
      message,
    );
    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(securityHeaders)) headers.set(name, value);
    return new Response(response.body, { status: response.status, headers });
  } finally {
    await server.close();
  }
}
