import { readForecast } from '@/lib/read-forecast';
import type { APIRoute } from 'astro';
import { env, waitUntil } from 'cloudflare:workers';
import { createTracer } from '@/mcp/telemetry';
import { handleMcp } from '@/mcp/handler';

export const prerender = false;

/** Every action as its own tool, for clients that load tool schemas on demand. */
export const ALL: APIRoute = ({ request }) =>
  handleMcp(request, {
    forecast: readForecast,
    rateLimiter: env.RATE_LIMITER,
    tracer: createTracer(env, waitUntil),
    profile: 'full',
  });
