import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import type { Messages } from '../i18n/messages';
import { sources } from '../mcp/catalog';
import { makeServer } from '../mcp/server';
import { gatewayTools } from '../mcp/names';

/** The tool list comes from the server itself, so the site cannot drift from it. */
async function listTools(): Promise<Tool[]> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'site-build', version: '1.0.0' });
  await makeServer().connect(serverSide);
  await client.connect(clientSide);
  const { tools } = await client.listTools();
  await client.close();
  return tools;
}

export const tools = await listTools();
export const liveSources = sources.filter((s) => s.status === 'live');
export const counts = {
  tools: tools.length,
  core: tools.length - gatewayTools.length,
  gateway: gatewayTools.length,
  live: liveSources.length,
  sources: sources.length,
};

/** Fills {tools}, {core}, {gateway}, {live} and {sources} in translated copy. */
const fill = (value: string) =>
  value.replace(/\{(\w+)\}/g, (_, name: keyof typeof counts) => String(counts[name]));

export function localize(text: Messages): Messages {
  return Object.fromEntries(Object.entries(text).map(([k, v]) => [k, fill(v)])) as Messages;
}

export const faq = (text: Messages) =>
  ([1, 2, 3] as const).map((n) => ({ q: text[`f${n}q`], a: text[`f${n}a`] }));
