import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { readForecast } from '@/lib/read-forecast';
import { handleMcp } from '@/mcp/handler';

export const prerender = false;

/** Public directory profile. Never load feedback or telemetry credentials here. */
export const ALL: APIRoute = ({ request }) =>
  handleMcp(request, { forecast: readForecast, rateLimiter: env.RATE_LIMITER, profile: 'plugin' });
