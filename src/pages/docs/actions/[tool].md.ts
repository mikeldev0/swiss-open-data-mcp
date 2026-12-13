import type { APIRoute, GetStaticPaths } from 'astro';
import { docPages, markdownResponse, type DocEntry } from '@/lib/docs-pages';

/** /docs/actions/<tool>.md: one action's reference as Markdown. */
export const getStaticPaths = (async () =>
  (await docPages())
    .filter((entry) => entry.id.startsWith('actions/'))
    .map((entry) => ({
      params: { tool: entry.id.slice('actions/'.length) },
      props: { entry },
    }))) satisfies GetStaticPaths;

export const GET: APIRoute<{ entry: DocEntry }> = ({ props }) => markdownResponse(props.entry.body);
