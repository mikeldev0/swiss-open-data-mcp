import type { Locale } from '@/i18n/locales';
import type { APIRoute } from 'astro';
import { docPages, localePaths } from '@/lib/docs-pages';

/** Every docs page in reading order, as one Markdown file for agents (https://llmstxt.org). */
export const getStaticPaths = localePaths;
export const GET: APIRoute<{ locale: Locale }> = async ({ props }) => {
  const body = (await docPages(props.locale)).map((entry) => entry.body ?? '').join('\n---\n\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
