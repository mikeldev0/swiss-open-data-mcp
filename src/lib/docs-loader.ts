import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { JSONRPC_VERSION } from '@modelcontextprotocol/sdk/types.js';
import type { JsonObject } from '@/lib/json';
import type { Loader, LoaderContext } from 'astro/loaders';
import { parse as parseJsonc, type ParseError } from 'jsonc-parser';
import { z } from 'zod';
import {
  chatgptListing,
  claudeListing,
  municipalListings,
  repositoryUrl,
  siteName,
} from '@root/site.config';
import { discoveryLimits } from '@/constants/discovery';
import { llmsFullPath } from '@/constants/docs';
import { externalRetention } from '@/constants/retention';
import {
  maxRequestBytes,
  maxResultChars,
  mcpAccept,
  mcpProtocolHeader,
  mcpRetryAfterSeconds,
  preferredProtocol,
  resultTooLargeMessage,
  supportedProtocols,
} from '@/constants/mcp';
import {
  maxProviderBytes,
  maxVoteFileBytes,
  providerTimeoutMs,
  tableQueryTimeoutMs,
} from '@/constants/providers';
import {
  catalogSearchTool,
  datasetRecordsTool,
  describeTool,
  endpointPath,
  feedbackTool,
  findActionsTool,
  findTool,
  queryTool,
} from '@/mcp/names';
import { directoryTools } from '@/mcp/directory';
import { geoAdminOperations } from '@/mcp/sources/places';
import { stopOperations } from '@/mcp/sources/transport-stops';
import { ProviderHttpError } from '@/mcp/http';
import { upstreamUnavailableMessage } from '@/mcp/tool-failure';
import { findCompany, queryCompany, wikipediaPagination } from '@/lib/docs-examples';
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
import { counts, resolveFacts } from '@/lib/facts';
import { promptParts } from '@/lib/doc-prompts';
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

/** Keep each JSON fence inside its numbered Markdown step, including its closing fence. */
const handshakeStep = (message: JsonObject) =>
  jsonBlock({ jsonrpc: JSONRPC_VERSION, ...message }).replaceAll('\n', '\n   ');

const rateWindow = z.object({ limit: z.int().positive(), period: z.int().positive() });
const workerLimits = z.object({
  ratelimits: z.array(z.object({ name: z.string(), simple: rateWindow })),
});
type RateWindow = z.infer<typeof rateWindow>;

/** Read the public binding from Wrangler JSONC, not from a similarly named limiter or a comment. */
export async function readPublicRateLimit(root: URL): Promise<RateWindow> {
  const text = await readFile(new URL('wrangler.jsonc', root), 'utf8');
  const errors: ParseError[] = [];
  const config: unknown = parseJsonc(text, errors, { allowTrailingComma: true });
  if (errors.length) throw new Error('Invalid JSONC in wrangler.jsonc');
  const binding = workerLimits.parse(config).ratelimits.find(({ name }) => name === 'RATE_LIMITER');
  if (!binding) throw new Error('Public API documentation requires the RATE_LIMITER binding.');
  return binding.simple;
}

const exclusiveTools = (profile: 'claude' | 'plugin', other: 'claude' | 'plugin') =>
  [...directoryTools[profile].keys()]
    .filter((name) => !directoryTools[other].has(name))
    .map((name) => `\`${name}\``)
    .join(', ') || '—';

/** Values the guides quote, taken from the code so the prose cannot drift from the server. */
export function guideFacts(
  site: URL,
  rate: RateWindow,
  locale: Locale,
): Record<string, string | number> {
  const text = docsText[locale];
  const liteUrl = new URL(endpointPath.lite, site).href;
  const command = (template: string) =>
    ['```sh', template.replace('{url}', liteUrl), '```'].join('\n');
  const guide = (agent: (typeof agents)[number]) =>
    `### [${agent.name}](${agent.docs})\n\n${installStep(agent.id, locale, liteUrl)}`;
  const train = actionDocs.find((doc) => doc.tool === commute.tool);
  if (!train?.recording) throw new Error('The Swiss train guide needs the recorded connection.');
  return {
    ...discoveryLimits,
    ...externalRetention,
    ...wikipediaPagination,
    catalogSearchTool,
    datasetRecordsTool,
    geoSearchTool: geoAdminOperations.search.tool,
    findActionsTool,
    describeTool,
    feedbackTool,
    findTool,
    queryTool,
    mcpProtocolHeader,
    repositoryUrl,
    siteName,
    departuresTool: stopOperations.departures.tool,
    commuteTool: commute.tool,
    claudeOnly: exclusiveTools('claude', 'plugin'),
    chatgptOnly: exclusiveTools('plugin', 'claude'),
    resultTooLargeMessage,
    upstreamUnavailableMessage,
    providerErrorExample: new ProviderHttpError(503).message,
    trainOrigin: commute.input.from,
    trainDestination: commute.input.to,
    trainLimit: commute.input.limit,
    home: localePath(locale, '/'),
    docs: localePath(locale, '/docs'),
    llmsFull: localePath(locale, llmsFullPath),
    liteUrl,
    acceptedMcpMedia: mcpAccept,
    preferredProtocol,
    supportedProtocols: supportedProtocols.map((version) => `\`${version}\``).join(', '),
    initializeRequest: handshakeStep({
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: preferredProtocol,
        capabilities: {},
        clientInfo: { name: 'docs', version: '1' },
      },
    }),
    initializedNotification: handshakeStep({ method: 'notifications/initialized' }),
    listToolsRequest: handshakeStep({ id: 2, method: 'tools/list' }),
    quickStart: command(setup.claude),
    codexStart: command(setup.codex),
    trainRecording: recordingSection(train, locale),
    findExample: jsonBlock(findCompany),
    queryExample: jsonBlock(queryCompany),
    observationGuide: observationGuide[locale],
    envelope: jsonBlock({
      source: commute.source,
      data: {},
      coverage: commute.coverage,
      freshness: commute.freshness,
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
    chatgptListing,
    ...municipalListings,
    chatgptSetup:
      'https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt',
    // Store reviews are dated observations, not live tool counts.
    directoryCheck: '2026-12-18',
    claudeListed: 30,
    chatgptListedVersion: '2.0.0',
    rateLimit: rate.limit,
    rateLimitPeriod: rate.period,
    retryAfterSeconds: mcpRetryAfterSeconds,
    requestKiB: String(maxRequestBytes / 1024),
    providerSeconds: String(providerTimeoutMs / 1000),
    tableQuerySeconds: String(tableQueryTimeoutMs / 1000),
    providerMB: String(maxProviderBytes / 1_000_000),
    voteFileMB: String(maxVoteFileBytes / 1_000_000),
    resultChars: maxResultChars.toLocaleString(locale),
  };
}

const frontmatter = /^---\n[\s\S]*?\n---\n/;
/** The website keeps its native disclosure; the Markdown twin keeps the heading and all steps. */
const disclosure =
  /^<details class="doc-disclosure">\s*<summary>\s*(### [^\n]+)\n\s*<\/summary>\s*([\s\S]*?)\s*<\/details>$/gm;

type Rendered = Awaited<ReturnType<LoaderContext['renderMarkdown']>>;

/** Rendered Markdown whose table cells name their column, for the phone layout. */
const labelled = (rendered: Rendered, locale: Locale): Rendered => ({
  ...rendered,
  html: labelTableCells(rendered.html, docsText[locale].recording),
});

async function guides(context: LoaderContext, locale: Locale, rate: RateWindow): Promise<Page[]> {
  const { config } = context;
  const values = guideFacts(new URL(config.site ?? 'http://localhost'), rate, locale);
  const dir = new URL(guidesDir, config.root);
  const files = (await readdir(dir)).filter((file) => file.endsWith('.md'));
  return Promise.all(
    files.map(async (file) => {
      const raw = await readFile(
        new URL(locale === defaultLocale ? file : `${locale}/${file}`, dir),
        'utf8',
      );
      const text = resolveFacts(raw, values, `${locale}/${file}`);
      const rendered = labelled(await context.renderMarkdown(text), locale);
      return {
        id: file.replace(/\.md$/, ''),
        data: rendered.metadata?.frontmatter as Page['data'],
        body: promptParts(text.replace(frontmatter, '').replace(disclosure, '$1\n\n$2').trim())
          .map((part) => part.text)
          .join(''),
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
  const rate = await readPublicRateLimit(context.config.root);
  const entries: Parameters<LoaderContext['store']['set']>[0][] = [];
  for (const locale of locales) {
    const pages = [...(await guides(context, locale, rate)), ...actionPages(locale)];
    for (const page of pages) {
      const id = `${locale}/${page.id}`;
      const data = await context.parseData({ id, data: { ...page.data, locale, slug: page.id } });
      entries.push({
        id,
        data,
        body: markdownPage(page.data.title, page.data.description, page.facts ?? '', page.body),
        rendered: page.rendered ?? labelled(await context.renderMarkdown(page.body), locale),
      });
    }
  }
  context.store.clear();
  for (const entry of entries) context.store.set(entry);
}

/** Files read outside the module graph also need to refresh the guides during development. */
function watchGuides(context: LoaderContext): void {
  const { config, logger, watcher } = context;
  if (!watcher) return;
  const dir = fileURLToPath(new URL(guidesDir, config.root));
  const workerConfig = fileURLToPath(new URL('wrangler.jsonc', config.root));
  // One reload at a time, so an older one cannot finish last.
  let reloading = Promise.resolve();
  const reload = (path: string) => {
    if (path !== workerConfig && !(path.startsWith(dir) && path.endsWith('.md'))) return;
    reloading = reloading
      .then(() => loadDocs(context))
      .catch((error: unknown) => logger.error(`Failed to reload the guides: ${String(error)}`));
  };
  watcher.add([dir, workerConfig]);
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
