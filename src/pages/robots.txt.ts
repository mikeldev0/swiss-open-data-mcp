import type { APIRoute } from 'astro';
import { sitemapPath } from '@root/site.config';
import { endpointPath } from '@/mcp/names';

export const GET: APIRoute = ({ site }) =>
  new Response(
    `User-agent: *\nAllow: /\nDisallow: ${endpointPath.lite}\n\nSitemap: ${new URL(sitemapPath, site).href}\n`,
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
