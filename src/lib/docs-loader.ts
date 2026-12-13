import { readdir, readFile } from 'node:fs/promises';
import type { Loader, LoaderContext } from 'astro/loaders';
import { maxRequestBytes } from '@/mcp/handler';
import { maxProviderBytes, maxResultChars, providerTimeoutMs } from '@/mcp/http';
import { endpointPath } from '@/mcp/names';
import { agents } from '@/lib/agents';
import {
  actionBody,
  actionDocs,
  actionFacts,
  actionGroups,
  actionPath,
  actionsIndexBody,
  markdownPage,
} from '@/lib/docs';
import { counts } from '@/lib/facts';
import { labelTableCells } from '@/lib/table-labels';

/** One docs page: its sidebar data and its Markdown body (without the title block). */
interface Page {
  id: string;
  data: { title: string; description: string; section: string; order: number };
  body: string;
  /** Markdown only the twin carries, above the body; the page shows it another way. */
  facts?: string;
  /** HTML already rendered while reading the frontmatter, so guides render once. */
  rendered?: Rendered;
}

const guidesDir = 'src/content/docs/';

/** Requests per minute per IP, read from the Worker's rate-limit binding. */
async function rateLimit(root: URL): Promise<string> {
  const config = await readFile(new URL('wrangler.jsonc', root), 'utf8');
  return /"RATE_LIMITER".*?"limit":\s*(\d+)/.exec(config)?.[1] ?? '';
}

/** Values the guides quote, taken from the code so the prose cannot drift from the server. */
async function facts(site: URL, root: URL): Promise<Record<string, string>> {
  const liteUrl = new URL(endpointPath.lite, site).href;
  return {
    liteUrl,
    fullUrl: new URL(endpointPath.full, site).href,
    tools: String(counts.tools),
    fullTools: String(counts.fullTools),
    actions: String(counts.actions),
    // A whole table, one row per core tool linked to its page, instead of a run of names.
    coreTools: [
      '| Tool | Answers |',
      '| ---- | ------- |',
      ...actionDocs
        .filter((doc) => doc.core)
        .map((doc) => `| [\`${doc.tool}\`](${actionPath(doc.tool)}) | ${doc.description} |`),
    ].join('\n'),
    agents: agents
      .map((a) => {
        const docs = a.docs ? ` ([docs](${a.docs}))` : '';
        return `- **${a.name}**${docs}: ${a.add.replaceAll('{url}', liteUrl)}.`;
      })
      .join('\n'),
    rateLimit: await rateLimit(root),
    requestKiB: String(maxRequestBytes / 1024),
    providerSeconds: String(providerTimeoutMs / 1000),
    providerMB: String(maxProviderBytes / 1_000_000),
    resultChars: maxResultChars.toLocaleString('en'),
  };
}

const frontmatter = /^---\n[\s\S]*?\n---\n/;

type Rendered = Awaited<ReturnType<LoaderContext['renderMarkdown']>>;

/** Rendered Markdown whose table cells name their column, for the phone layout. */
const labelled = (rendered: Rendered): Rendered => ({
  ...rendered,
  html: labelTableCells(rendered.html),
});

async function guides(context: LoaderContext, values: Record<string, string>): Promise<Page[]> {
  const dir = new URL(guidesDir, context.config.root);
  const files = (await readdir(dir)).filter((file) => file.endsWith('.md'));
  return Promise.all(
    files.map(async (file) => {
      const raw = await readFile(new URL(file, dir), 'utf8');
      const text = raw.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
      const rendered = labelled(await context.renderMarkdown(text));
      return {
        id: file.replace(/\.md$/, ''),
        data: rendered.metadata?.frontmatter as Page['data'],
        body: text.replace(frontmatter, '').trim(),
        rendered,
      };
    }),
  );
}

function actionPages(): Page[] {
  const overview: Page = {
    id: 'actions',
    data: {
      title: 'All actions',
      description: `${actionDocs.length} actions, each tested against its public provider. Every page is generated from the server's own catalogue.`,
      section: 'Actions',
      order: 0,
    },
    body: actionsIndexBody(),
  };
  return [
    overview,
    ...actionGroups
      .flatMap((group) => group.actions)
      .map((doc, order) => ({
        id: `actions/${doc.tool}`,
        data: { title: doc.tool, description: doc.description, section: doc.group, order },
        body: actionBody(doc),
        facts: actionFacts(doc),
      })),
  ];
}

/** The docs collection: hand-written guides plus one generated page per action. */
export function docsLoader(): Loader {
  return {
    name: 'docs-loader',
    async load(context) {
      const { config, store, parseData, renderMarkdown } = context;
      const site = new URL(config.site ?? 'http://localhost');
      const pages = [...(await guides(context, await facts(site, config.root))), ...actionPages()];
      store.clear();
      for (const page of pages) {
        const data = await parseData({ id: page.id, data: page.data });
        store.set({
          id: page.id,
          data,
          body: markdownPage(page.data.title, page.data.description, page.facts ?? '', page.body),
          rendered: page.rendered ?? labelled(await renderMarkdown(page.body)),
        });
      }
    },
  };
}
