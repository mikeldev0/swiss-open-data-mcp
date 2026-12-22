import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { readForecast } from '@/lib/read-forecast';
import { handlePublicMcp } from '@/mcp/handler';
import { directoryProfileForRequest } from '@/mcp/directory';

export const prerender = false;

/** Claude directory profile: reviewed public data only, with no feedback or client-supplied telemetry. */
export const ALL: APIRoute = ({ request }) => {
  const profile = directoryProfileForRequest('claude', request.url, env);
  return handlePublicMcp(request, {
    forecast: readForecast,
    rateLimiter: env.RATE_LIMITER,
    metrics: env.MCP_METRICS,
    profile,
  });
};
