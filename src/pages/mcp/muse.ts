import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { isPreviewWorker } from '@/mcp/directory';
import { handleMcp } from '@/mcp/handler';

export const prerender = false;

// Deployment gates, not authentication. Require separate access protection before enabling.
export const ALL: APIRoute = ({ request }) => {
  if (
    !('MCP_DIRECTORY_PREVIEW' in env) ||
    env.MCP_DIRECTORY_PREVIEW !== 'muse' ||
    !isPreviewWorker(request.url) ||
    !env.RATE_LIMITER
  )
    return new Response(null, { status: 404 });

  return handleMcp(request, { profile: 'muse-preview', rateLimiter: env.RATE_LIMITER });
};
