import type { APIRoute } from 'astro';
import { docPages } from '@/lib/docs-pages';

/** Every docs page in reading order, as one Markdown file for agents (https://llmstxt.org). */
export const GET: APIRoute = async () => {
  const body = (await docPages()).map((entry) => entry.body ?? '').join('\n---\n\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
