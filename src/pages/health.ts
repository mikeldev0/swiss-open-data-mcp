import type { APIRoute } from 'astro';

export const prerender = false;

/** Liveness only; it does not check upstream providers. */
export const GET: APIRoute = () => Response.json({ status: 'ok' });
