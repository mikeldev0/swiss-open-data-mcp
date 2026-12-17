import { Buffer } from 'node:buffer';
import { timingSafeEqual } from 'node:crypto';
import { handleMcp } from '@/mcp/handler';

interface MuseReviewEnv {
  MUSE_REVIEW_ENABLED?: string | undefined;
  MUSE_REVIEW_ORIGIN?: string | undefined;
  MUSE_REVIEW_TOKEN?: string | undefined;
  RATE_LIMITER?: RateLimit | undefined;
}

const reviewPath = '/mcp/muse';
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const bearerPattern = /^Bearer ([A-Za-z0-9_-]{43})$/i;

function configuredToken(request: Request, env: MuseReviewEnv) {
  const { protocol, origin, pathname, search } = new URL(request.url);
  if (
    env.MUSE_REVIEW_ENABLED !== 'true' ||
    protocol !== 'https:' ||
    origin !== env.MUSE_REVIEW_ORIGIN ||
    pathname !== reviewPath ||
    search
  )
    return undefined;
  const token = env.MUSE_REVIEW_TOKEN;
  return token?.length === 43 && tokenPattern.test(token) ? token : undefined;
}

function isAuthorized(request: Request, token: string) {
  const supplied = bearerPattern.exec(request.headers.get('Authorization') ?? '')?.[1];
  return !!supplied && timingSafeEqual(Buffer.from(supplied), Buffer.from(token));
}

export default {
  fetch(request: Request, env: MuseReviewEnv) {
    const rateLimiter = env.RATE_LIMITER;
    const token = configuredToken(request, env);
    if (!rateLimiter || !token) return new Response(null, { status: 404 });
    if (!isAuthorized(request, token))
      return new Response(null, { status: 401, headers: { 'WWW-Authenticate': 'Bearer' } });

    const headers = new Headers(request.headers);
    headers.delete('Authorization');
    return handleMcp(new Request(request, { headers }), { profile: 'muse-preview', rateLimiter });
  },
} satisfies ExportedHandler<MuseReviewEnv>;
