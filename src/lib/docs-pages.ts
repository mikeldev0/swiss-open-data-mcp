import { getCollection, type CollectionEntry } from 'astro:content';
import { markdownMediaType } from '@/constants/docs';
import { docsText } from '@/i18n/docs';
import { actionPurposes } from '@/i18n/reference';
import { defaultLocale, locales, localeParam, type Locale } from '@/i18n/locales';
import { actionDocs, docsPath, type ActionDoc } from '@/lib/docs';

export type DocEntry = CollectionEntry<'docs'>;

const isAction = (entry: DocEntry) => entry.data.slug.startsWith('actions');

/** The catalogue action an action page documents; undefined for guides. */
export const actionDocFor = (entry: DocEntry): ActionDoc | undefined =>
  actionDocs.find((doc) => entry.data.slug === `actions/${doc.tool}`);

/** Reader-facing name for an action; its stored title remains the exact MCP tool ID. */
export const actionLabel = ({ data }: DocEntry) =>
  data.slug.startsWith('actions/') ? actionPurposes[data.title]?.[data.locale] : undefined;

/** Reading order: guides, the action overview, then each action as in the sidebar. */
export async function docPages(locale: Locale = defaultLocale): Promise<DocEntry[]> {
  const entries = await getCollection('docs', (entry) => entry.data.locale === locale);
  const rank = (entry: DocEntry) => (entry.data.slug === 'actions' ? 1 : isAction(entry) ? 2 : 0);
  return entries.toSorted((a, b) => rank(a) - rank(b) || a.data.order - b.data.order);
}

/** Guides grouped by their section, in reading order. */
export async function guideSections(
  locale: Locale = defaultLocale,
): Promise<{ label: string; pages: DocEntry[] }[]> {
  const sections = new Map<string, DocEntry[]>();
  for (const entry of await docPages(locale)) {
    if (isAction(entry)) continue;
    sections.set(entry.data.section, [...(sections.get(entry.data.section) ?? []), entry]);
  }
  return [...sections].map(([label, pages]) => ({ label, pages }));
}

// The visible overview counts today's actions; search results can outlive that catalogue.
export const indexDescription = ({ data }: DocEntry) =>
  data.slug === 'actions' ? docsText[data.locale].overviewDescription : data.description;

/** The address of a page: /docs for the introduction, /docs/<id> for the rest. */
export const pagePath = (entry: DocEntry) => docsPath(entry.data.slug, entry.data.locale);

/** Static routes with one file per language, such as the search index. */
export const localePaths = () =>
  locales.map((locale) => ({
    params: { locale: localeParam(locale) },
    props: { locale },
  }));

/** A Markdown twin, served as text so agents can read or fetch it. */
export const markdownResponse = (body: string | undefined) =>
  new Response(body ?? '', { headers: { 'Content-Type': `${markdownMediaType}; charset=utf-8` } });

/** A single reading list per language, so the pager never crosses locale boundaries. */
export async function localizedPages() {
  return Promise.all(
    locales.map(async (locale) => ({
      locale: localeParam(locale),
      pages: await docPages(locale),
    })),
  );
}
