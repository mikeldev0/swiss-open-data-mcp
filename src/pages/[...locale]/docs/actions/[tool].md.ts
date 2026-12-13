import type { APIRoute, GetStaticPaths } from 'astro';
import { localizedPages, markdownResponse, type DocEntry } from '@/lib/docs-pages';

/** /docs/actions/<tool>.md: one action's reference as Markdown. */
export const getStaticPaths = (async () =>
  (await localizedPages()).flatMap(({ locale, pages }) =>
    pages
      .filter((entry) => entry.data.slug.startsWith('actions/'))
      .map((entry) => ({
        params: { locale, tool: entry.data.slug.slice('actions/'.length) },
        props: { entry },
      })),
  )) satisfies GetStaticPaths;

export const GET: APIRoute<{ entry: DocEntry }> = ({ props }) => markdownResponse(props.entry.body);
