import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Loader, LoaderContext } from 'astro/loaders';
import { claudeListing } from '@root/site.config';
import { llmsFullPath } from '@/constants/docs';
import {
  maxRequestBytes,
  maxResultChars,
  mcpAccept,
  mcpRetryAfterSeconds,
  preferredProtocol,
  supportedProtocols,
} from '@/constants/mcp';
import {
  maxProviderBytes,
  maxVoteFileBytes,
  providerTimeoutMs,
  tableQueryTimeoutMs,
} from '@/constants/providers';
import { endpointPath } from '@/mcp/names';
import { findCompany, queryCompany } from '@/lib/docs-examples';
import { docsText } from '@/i18n/docs';
import { defaultLocale, locales, localePath, type Locale } from '@/i18n/locales';
import { messages } from '@/i18n/messages';
import { installStep } from '@/i18n/install';
import { actionSummary, observationGuide, referenceLabel } from '@/i18n/reference';
import { agents, isChatApp, setup } from '@/lib/agents';
import {
  actionBody,
  actionDocs,
  actionFacts,
  actionGroups,
  actionPath,
  actionsIndexBody,
  markdownPage,
  jsonBlock,
  recordingSection,
} from '@/lib/docs';
import { commute } from '@/lib/demo';
import { counts } from '@/lib/facts';
import { labelTableCells } from '@/lib/table-labels';

/** One docs page: its sidebar data and its Markdown body (without the title block). */
interface Page {
  id: string;
  data: {
    title: string;
    description: string;
    section: string;
    order: number;
    searchTerms?: string;
  };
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
async function facts(
  site: URL,
  root: URL,
  locale: Locale,
): Promise<Record<string, string | number>> {
  const text = docsText[locale];
  const liteUrl = new URL(endpointPath.lite, site).href;
  const command = (template: string) =>
    ['```sh', template.replace('{url}', liteUrl), '```'].join('\n');
  const guide = (agent: (typeof agents)[number]) =>
    `### [${agent.name}](${agent.docs})\n\n${installStep(agent.id, locale, liteUrl)}`;
  const train = actionDocs.find((doc) => doc.tool === commute.tool);
  if (!train?.recording) throw new Error('The Swiss train guide needs the recorded connection.');
  return {
    home: localePath(locale, '/'),
    docs: localePath(locale, '/docs'),
    llmsFull: localePath(locale, llmsFullPath),
    liteUrl,
    acceptedMcpMedia: mcpAccept,
    preferredProtocol,
    supportedProtocols: supportedProtocols.map((version) => `\`${version}\``).join(', '),
    handshakeMessages: [
      '```text',
      `{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"${preferredProtocol}","capabilities":{},"clientInfo":{"name":"docs","version":"1"}}}`,
      '{"jsonrpc":"2.0","method":"notifications/initialized"}',
      '{"jsonrpc":"2.0","id":2,"method":"tools/list"}',
      '```',
    ].join('\n'),
    quickStart: command(setup.claude),
    codexStart: command(setup.codex),
    trainRecording: recordingSection(train, locale),
    findExample: jsonBlock(findCompany),
    queryExample: jsonBlock(queryCompany),
    observationGuide: observationGuide[locale],
    envelope: jsonBlock({
      source: 'https://transport.opendata.ch/',
      data: {},
      coverage: 'Switzerland',
      freshness: 'live',
    }),
    fullUrl: new URL(endpointPath.full, site).href,
    ...counts,
    // A whole table, one row per core tool linked to its page, instead of a run of names.
    coreTools: [
      `| ${text.tool} | ${text.answers} |`,
      '| ---- | ------- |',
      ...actionDocs
        .filter((doc) => doc.core)
        .map(
          (doc) =>
            `| [\`${doc.tool}\`](${actionPath(doc.tool, locale)}) | ${actionSummary(doc, locale)} |`,
        ),
    ].join('\n'),
    agents: agents
      .filter((agent) => !isChatApp(agent))
      .map(guide)
      .join('\n\n'),
    chatApps: agents.filter(isChatApp).map(guide).join('\n\n'),
    claudeUrl: new URL(endpointPath.claude, site).href,
    chatgptUrl: new URL(endpointPath.plugin, site).href,
    claudeListing,
    chatgptSetup:
      'https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt',
    // Store reviews are dated observations, not live tool counts.
    directoryCheck: '2026-12-18',
    claudeListed: 30,
    chatgptSubmittedVersion: '2.0.0',
    rateLimit: await rateLimit(root),
    retryAfterSeconds: String(mcpRetryAfterSeconds),
    requestKiB: String(maxRequestBytes / 1024),
    providerSeconds: String(providerTimeoutMs / 1000),
    tableQuerySeconds: String(tableQueryTimeoutMs / 1000),
    providerMB: String(maxProviderBytes / 1_000_000),
    voteFileMB: String(maxVoteFileBytes / 1_000_000),
    resultChars: maxResultChars.toLocaleString(locale),
  };
}

const frontmatter = /^---\n[\s\S]*?\n---\n/;

type Rendered = Awaited<ReturnType<LoaderContext['renderMarkdown']>>;

/** Rendered Markdown whose table cells name their column, for the phone layout. */
const labelled = (rendered: Rendered): Rendered => ({
  ...rendered,
  html: labelTableCells(rendered.html),
});

async function guides(context: LoaderContext, locale: Locale): Promise<Page[]> {
  const { config } = context;
  const values = await facts(new URL(config.site ?? 'http://localhost'), config.root, locale);
  const dir = new URL(guidesDir, config.root);
  const files = (await readdir(dir)).filter((file) => file.endsWith('.md'));
  return Promise.all(
    files.map(async (file) => {
      const raw = await readFile(
        new URL(locale === defaultLocale ? file : `${locale}/${file}`, dir),
        'utf8',
      );
      const text = raw.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match));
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

function actionPages(locale: Locale): Page[] {
  const text = docsText[locale];
  const overview: Page = {
    id: 'actions',
    data: {
      title: text.allActions,
      description: text.overview.replace('{count}', String(counts.actions)),
      section: messages[locale].navActions,
      order: 0,
    },
    body: actionsIndexBody(locale),
  };
  return [
    overview,
    ...actionGroups
      .flatMap((group) => group.actions)
      .map((doc, order) => ({
        id: `actions/${doc.tool}`,
        data: {
          title: doc.tool,
          description: actionSummary(doc, locale),
          section: referenceLabel(doc.group, locale),
          order,
        },
        body: actionBody(doc, locale),
        facts: actionFacts(doc, locale),
      })),
  ];
}

/** Reads every page first, then swaps the store at once, so a reload never serves half of it. */
async function loadDocs(context: LoaderContext): Promise<void> {
  const entries: Parameters<LoaderContext['store']['set']>[0][] = [];
  for (const locale of locales) {
    const pages = [...(await guides(context, locale)), ...actionPages(locale)];
    for (const page of pages) {
      const id = `${locale}/${page.id}`;
      const data = await context.parseData({ id, data: { ...page.data, locale, slug: page.id } });
      entries.push({
        id,
        data,
        body: markdownPage(page.data.title, page.data.description, page.facts ?? '', page.body),
        rendered: page.rendered ?? labelled(await context.renderMarkdown(page.body)),
      });
    }
  }
  context.store.clear();
  for (const entry of entries) context.store.set(entry);
}

/** `astro dev` only: the loader reads guides itself, so it also has to watch them. */
function watchGuides(context: LoaderContext): void {
  const { config, logger, watcher } = context;
  if (!watcher) return;
  const dir = fileURLToPath(new URL(guidesDir, config.root));
  // One reload at a time, so an older one cannot finish last.
  let reloading = Promise.resolve();
  const reload = (path: string) => {
    if (!path.startsWith(dir) || !path.endsWith('.md')) return;
    reloading = reloading
      .then(() => loadDocs(context))
      .catch((error: unknown) => logger.error(`Failed to reload the guides: ${String(error)}`));
  };
  watcher.add(dir);
  watcher.on('change', reload).on('add', reload).on('unlink', reload);
}

/** The docs collection: hand-written guides plus one generated page per action. */
export function docsLoader(): Loader {
  return {
    name: 'docs-loader',
    async load(context) {
      await loadDocs(context);
      watchGuides(context);
    },
  };
}
