import type { APIRoute } from 'astro';
import { getEntry } from 'astro:content';
import type { Locale } from '@/i18n/locales';
import { markdownResponse, localePaths } from '@/lib/docs-pages';

/** /docs.md: the introduction as Markdown. */
export const getStaticPaths = localePaths;
export const GET: APIRoute<{ locale: Locale }> = async ({ props }) =>
  markdownResponse((await getEntry('docs', `${props.locale}/index`))?.body);
