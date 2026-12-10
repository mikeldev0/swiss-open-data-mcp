import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { handleMcp } from '../../mcp/handler';

export const prerender = false;

/** Every action as its own tool, for clients that load tool schemas on demand. */
export const ALL: APIRoute = ({ request }) =>
  handleMcp(request, { rateLimiter: env.RATE_LIMITER, profile: 'full' });
