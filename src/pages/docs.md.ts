import type { APIRoute } from 'astro';
import { getEntry } from 'astro:content';
import { markdownResponse } from '@/lib/docs-pages';

/** /docs.md: the introduction as Markdown. */
export const GET: APIRoute = async () => markdownResponse((await getEntry('docs', 'index'))?.body);
