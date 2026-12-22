import { actionPurposes } from '@/i18n/reference';
import type { Locale } from '@/i18n/locales';
import type { APIRoute } from 'astro';
import { render } from 'astro:content';
import { actionDocFor, docPages, indexDescription, pagePath, localePaths } from '@/lib/docs-pages';
import type { SearchEntry } from '@/lib/docs-search';
import { actionPhrases } from '@/mcp/discovery';

/** /docs/search.json: every docs page, in reading order, for the search dialog. */
export const getStaticPaths = localePaths;
export const GET: APIRoute<{ locale: Locale }> = async ({ props }) => {
  const entries: SearchEntry[] = await Promise.all(
    (await docPages(props.locale)).map(async (entry) => {
      const { headings } = await render(entry);
      const action = actionDocFor(entry);
      const purpose = actionPurposes[entry.data.title]?.[props.locale];
      return {
        title: entry.data.title,
        section: entry.data.section,
        description: indexDescription(entry),
        path: pagePath(entry),
        terms: [
          ...(entry.data.searchTerms ? [entry.data.searchTerms] : []),
          ...headings.filter((h) => h.depth === 2 || h.depth === 3).map((h) => h.text),
          ...(purpose ? [purpose] : []),
          ...(action?.params ?? []).map((p) => p.name),
        ],
        ...(action && { phrases: actionPhrases(action.tool) }),
      };
    }),
  );
  return Response.json(entries);
};
