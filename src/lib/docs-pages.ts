import { getCollection, type CollectionEntry } from 'astro:content';
import { actionDocs, docsPath, type ActionDoc } from '@/lib/docs';

export type DocEntry = CollectionEntry<'docs'>;

const isAction = (entry: DocEntry) => entry.id.startsWith('actions');

/** The catalogue action an action page documents; undefined for guides. */
export const actionDocFor = (entry: DocEntry): ActionDoc | undefined =>
  actionDocs.find((doc) => entry.id === `actions/${doc.tool}`);

/** Reading order: guides, the action overview, then each action as in the sidebar. */
export async function docPages(): Promise<DocEntry[]> {
  const entries = await getCollection('docs');
  const rank = (entry: DocEntry) => (entry.id === 'actions' ? 1 : isAction(entry) ? 2 : 0);
  return entries.toSorted((a, b) => rank(a) - rank(b) || a.data.order - b.data.order);
}

/** Guides grouped by their section, in reading order. */
export async function guideSections(): Promise<{ label: string; pages: DocEntry[] }[]> {
  const sections = new Map<string, DocEntry[]>();
  for (const entry of await docPages()) {
    if (isAction(entry)) continue;
    sections.set(entry.data.section, [...(sections.get(entry.data.section) ?? []), entry]);
  }
  return [...sections].map(([label, pages]) => ({ label, pages }));
}

/** The address of a page: /docs for the introduction, /docs/<id> for the rest. */
export const pagePath = (entry: DocEntry) => docsPath(entry.id === 'index' ? '' : entry.id);

/** A Markdown twin, served as text so agents can read or fetch it. */
export const markdownResponse = (body: string | undefined) =>
  new Response(body ?? '', { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
