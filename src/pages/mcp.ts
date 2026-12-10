import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { handleMcp } from '../mcp/handler';

export const prerender = false;

export const ALL: APIRoute = ({ request }) => handleMcp(request, { rateLimiter: env.RATE_LIMITER });
