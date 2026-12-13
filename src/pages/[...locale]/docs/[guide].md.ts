import type { APIRoute, GetStaticPaths } from 'astro';
import { localizedPages, markdownResponse, type DocEntry } from '@/lib/docs-pages';

/** /docs/<guide>.md: each guide, and the action overview, as Markdown. */
export const getStaticPaths = (async () =>
  (await localizedPages()).flatMap(({ locale, pages }) =>
    pages
      .filter((entry) => entry.data.slug !== 'index' && !entry.data.slug.includes('/'))
      .map((entry) => ({
        params: { locale, guide: entry.data.slug },
        props: { entry },
      })),
  )) satisfies GetStaticPaths;

export const GET: APIRoute<{ entry: DocEntry }> = ({ props }) => markdownResponse(props.entry.body);
