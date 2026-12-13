import type { APIRoute } from 'astro';
import { getAbsoluteLocaleUrl } from 'astro:i18n';
import { repositoryUrl } from '@root/site.config';
import { stripTags } from '@/lib/text';
import { locales } from '@/i18n/locales';
import { messages } from '@/i18n/messages';
import { endpointPath } from '@/mcp/names';
import { actionPath, markdownPath } from '@/lib/docs';
import { guideSections, pagePath } from '@/lib/docs-pages';
import { actions } from '@/mcp/sources';
import { counts, faq, localize, tools } from '@/lib/facts';

/** A plain-text map of the server for language models (https://llmstxt.org). */
export const GET: APIRoute = async ({ site }) => {
  const text = localize(messages.en);
  const body = `# Swiss Open Data MCP

> ${text.meta}

- MCP endpoint: ${new URL(endpointPath.lite, site).href} (Streamable HTTP, POST, no API key): ${counts.tools} read-only tools including core tools plus a search gateway.
- Full endpoint: ${new URL(endpointPath.full, site).href}: ${counts.fullTools} read-only tools, with every action as its own tool, for clients that load MCP tools on demand. Connect one of the two, never both.
- Source code: ${repositoryUrl} (MIT)
- Complete source catalogue (includes catalogue-only entries): ${repositoryUrl}/blob/main/src/mcp/catalog.ts
- Requests are rate-limited per IP; results are capped and include a source link.
- Data keeps each provider's licence and terms. Check original sources before relying on live departures.

## Read-only tools on /mcp

${tools.map((tool) => `- \`${tool.name}\`: ${tool.description}`).join('\n')}

## Actions (tools on /mcp/full; on /mcp through swiss_find_actions and swiss_query_source)

${actions
  .map(
    (a) =>
      `- [\`${a.tool}\`](${new URL(markdownPath(actionPath(a.tool)), site).href}) (${a.source}.${a.operation}; ${a.freshness}; ${a.coverage}): ${a.description}`,
  )
  .join('\n')}

## Docs

Every docs page has a Markdown twin: replace the final slash of its address with .md.

${(await guideSections())
  .flatMap((section) => section.pages)
  .map((page) => `- [${page.data.title}](${new URL(markdownPath(pagePath(page)), site).href})`)
  .join('\n')}
- [Every docs page in one file](${new URL('/llms-full.txt', site).href})
- [Search index](${new URL('/docs/search.json', site).href}): JSON with each page's title, section, description, address and headings

## Pages

${locales.map((code) => `- [${messages[code].docTitle}](${getAbsoluteLocaleUrl(code)})`).join('\n')}

## FAQ

${faq(text)
  .map(({ q, a }) => `### ${q}\n\n${stripTags(a)}`)
  .join('\n\n')}
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
