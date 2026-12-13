import type { APIRoute } from 'astro';
import { render } from 'astro:content';
import { actionDocs } from '@/lib/docs';
import { docPages, pagePath } from '@/lib/docs-pages';
import type { SearchEntry } from '@/lib/docs-search';

/** /docs/search.json: every docs page, in reading order, for the search dialog. */
export const GET: APIRoute = async () => {
  const pages = await docPages();
  const rendered = await Promise.all(pages.map((entry) => render(entry)));
  const entries: SearchEntry[] = pages.map((entry, i) => {
    const headings = rendered[i]?.headings ?? [];
    const params = actionDocs.find((doc) => `actions/${doc.tool}` === entry.id)?.params ?? [];
    return {
      title: entry.data.title,
      section: entry.data.section,
      description: entry.data.description,
      path: pagePath(entry),
      terms: [
        ...headings.filter((h) => h.depth === 2).map((h) => h.text),
        ...params.map((p) => p.name),
      ],
    };
  });
  return Response.json(entries);
};
