import type { APIRoute } from 'astro';
import { render } from 'astro:content';
import { actionDocFor, docPages, pagePath } from '@/lib/docs-pages';
import type { SearchEntry } from '@/lib/docs-search';

/** /docs/search.json: every docs page, in reading order, for the search dialog. */
export const GET: APIRoute = async () => {
  const entries: SearchEntry[] = await Promise.all(
    (await docPages()).map(async (entry) => {
      const { headings } = await render(entry);
      return {
        title: entry.data.title,
        section: entry.data.section,
        description: entry.data.description,
        path: pagePath(entry),
        terms: [
          ...headings.filter((h) => h.depth === 2).map((h) => h.text),
          ...(actionDocFor(entry)?.params ?? []).map((p) => p.name),
        ],
      };
    }),
  );
  return Response.json(entries);
};
