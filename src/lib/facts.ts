import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import type { Messages } from '@/i18n/messages';
import { sources } from '@/mcp/catalog';
import { directoryTools } from '@/mcp/directory';
import { makeServer } from '@/mcp/server';
import { feedbackTool, type Profile } from '@/mcp/names';
import { actions } from '@/mcp/sources';

/** The tool lists come from the server itself, so the site cannot drift from it. */
async function listTools(profile: Profile): Promise<Tool[]> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'site-build', version: '1.0.0' });
  await makeServer(fetch, profile).connect(serverSide);
  try {
    await client.connect(clientSide);
    return (await client.listTools()).tools;
  } finally {
    await client.close();
  }
}

const [lite, full] = await Promise.all([listTools('lite'), listTools('full')]);
// The optional write tool is registered only when the Worker has a tracer.
const withFeedback = (listed: Tool[]) =>
  new Set([...listed.map(({ name }) => name), feedbackTool]).size;
const readOnly = (tool: Tool) => tool.annotations?.readOnlyHint === true;
export const tools = lite.filter(readOnly);
export const fullTools = full.filter(readOnly);
export const liveSources = sources.filter((s) => s.status === 'live');
/** Only what the catalogue verifies: tools each endpoint lists, actions and sources. */
export const counts = {
  tools: tools.length,
  fullTools: fullTools.length,
  claudeTools: directoryTools.claude.size,
  chatgptTools: directoryTools.plugin.size,
  fullUtilities: fullTools.length - actions.length,
  toolsWithFeedback: withFeedback(lite),
  fullToolsWithFeedback: withFeedback(full),
  actions: actions.length,
  live: liveSources.length,
  sources: sources.length,
};

/** Substitute only named copy tokens; leave JSON, regex quantifiers and Unicode properties intact. */
export function resolveFacts(
  text: string,
  values: Record<string, string | number>,
  filename: string,
) {
  return text.replace(/(?<!\\[pP])\{([A-Za-z]\w*)\}/g, (_, key: string) => {
    if (!Object.hasOwn(values, key))
      throw new Error(`Unknown documentation token {${key}} in ${filename}`);
    return String(values[key]);
  });
}

/** Fills catalogue totals in translated homepage copy. */
export function localize(text: Messages): Messages {
  return Object.fromEntries(
    Object.entries(text).map(([key, value]) => [key, resolveFacts(value, counts, key)]),
  ) as Messages;
}

export const faq = (text: Messages) =>
  ([1, 2, 3] as const).map((n) => ({ q: text[`f${n}q`], a: text[`f${n}a`] }));
