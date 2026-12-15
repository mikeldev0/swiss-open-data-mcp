import type { APIContext } from 'astro';
import { env } from 'cloudflare:workers';

export const prerender = false;

/** The public proof of domain ownership, set out of band as a Worker secret. */
export function GET({ url }: Pick<APIContext, 'url'>): Response {
  const token = 'OPENAI_APPS_CHALLENGE_TOKEN' in env ? env.OPENAI_APPS_CHALLENGE_TOKEN : undefined;
  const found =
    url.pathname === '/.well-known/openai-apps-challenge' &&
    typeof token === 'string' &&
    token.length > 0;
  return new Response(found ? token : null, {
    status: found ? 200 : 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
