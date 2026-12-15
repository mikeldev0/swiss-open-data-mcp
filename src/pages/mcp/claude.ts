import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { readForecast } from '@/lib/read-forecast';
import { handleMcp } from '@/mcp/handler';

export const prerender = false;

/** Claude directory profile: reviewed public data only, with no feedback or telemetry. */
export const ALL: APIRoute = ({ request }) =>
  handleMcp(request, { forecast: readForecast, rateLimiter: env.RATE_LIMITER, profile: 'claude' });
