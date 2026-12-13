import type { APIRoute, GetStaticPaths } from 'astro';
import { docPages, markdownResponse, type DocEntry } from '@/lib/docs-pages';

/** /docs/<guide>.md: each guide, and the action overview, as Markdown. */
export const getStaticPaths = (async () =>
  (await docPages())
    .filter((entry) => entry.id !== 'index' && !entry.id.includes('/'))
    .map((entry) => ({ params: { guide: entry.id }, props: { entry } }))) satisfies GetStaticPaths;

export const GET: APIRoute<{ entry: DocEntry }> = ({ props }) => markdownResponse(props.entry.body);
