import { CallToolResultSchema, ListToolsResultSchema } from '@modelcontextprotocol/sdk/types.js';
import { expect } from 'vitest';
import { mcpAccept, mcpProtocolHeader, preferredProtocol } from '@/constants/mcp';
import { exampleById, exampleIds, runExample } from '@/lib/docs-examples';
import { isJsonObject, parseJson, type JsonObject } from '@/lib/json';
import { ExampleToolError } from '@/lib/mcp-example';
import { fullTools, tools as liteTools } from '@/lib/facts';
import { directoryTools } from '@/mcp/directory';
import { endpointPath, feedbackTool } from '@/mcp/names';

const postalTool = 'swiss_postal_codes';
const profiles = [
  { path: endpointPath.lite, names: liteTools.map((tool) => tool.name), feedback: true },
  { path: endpointPath.full, names: fullTools.map((tool) => tool.name), feedback: true },
  { path: endpointPath.claude, names: [...directoryTools.claude.keys()], feedback: false },
  { path: endpointPath.plugin, names: [...directoryTools.plugin.keys()], feedback: false },
];

async function request(path: string, fetcher: typeof fetch, method: string, params?: JsonObject) {
  const response = await fetcher(path, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: {
      'Content-Type': 'application/json',
      Accept: mcpAccept,
      [mcpProtocolHeader]: preferredProtocol,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  if (response.status !== 200) throw new Error(`${method}: HTTP ${response.status}`);
  const message = parseJson(await response.text());
  if (!isJsonObject(message) || message.jsonrpc !== '2.0' || message.id !== 1 || 'error' in message)
    throw new Error(`${method}: invalid JSON-RPC response`);
  return message.result;
}

type Pause = () => Promise<void>;

async function checkProfile(
  { path, names, feedback }: (typeof profiles)[number],
  fetcher: typeof fetch,
  pause: Pause,
) {
  const { tools } = ListToolsResultSchema.parse(await request(path, fetcher, 'tools/list'));
  // The optional feedback write is never called. Directory profiles must not expose it.
  const reads = tools.filter((tool) => !feedback || tool.name !== feedbackTool);
  expect(reads.map((tool) => tool.name).toSorted(), path).toEqual(names.toSorted());
  for (const tool of reads) {
    expect(tool.annotations, tool.name).toMatchObject({
      readOnlyHint: true,
      destructiveHint: false,
    });
  }
  console.log(`[smoke] ${path} advertised ${reads.length} read-only tools`);
  // One stable positive lookup per profile; unlike live searches, 8001 cannot legitimately be empty.
  await pause();
  const result = CallToolResultSchema.parse(
    await request(path, fetcher, 'tools/call', {
      name: postalTool,
      arguments: { postcode: '8001', limit: 1 },
    }),
  );
  expect(result.isError).not.toBe(true);
  expect(result.structuredContent, 'Expected published 8001 Zürich from OpenPLZ').toMatchObject({
    source: expect.stringMatching(/^https:\/\/(www\.)?openplzapi\.org\/en\/switzerland\/?$/),
    freshness: 'published',
    data: expect.arrayContaining([expect.objectContaining({ postalCode: '8001', name: 'Zürich' })]),
  });
  expect(result.structuredContent?.['stale_reason']).toBeUndefined();
}

export const smokeIds = [
  ...profiles.map(({ path }) => path),
  // Already covered by the stronger 8001 check on Full.
  ...exampleIds().filter((id) => id !== postalTool),
];

function caseLabel(id: string) {
  const example = exampleById(id);
  return example ? `${endpointPath[example.profile]} ${id}` : id;
}

/** Keep provider diagnostics, and don't classify legitimate empty/stale docs examples as outages. */
export async function smokeFailures(
  ids: string[],
  fetcher: typeof fetch,
  pause: Pause,
  attempt: 'first' | 'retry',
) {
  const failures = new Map<string, string>();
  for (const id of ids) {
    console.log(`[smoke ${attempt}] start ${caseLabel(id)}`);
    try {
      const profile = profiles.find(({ path }) => path === id);
      if (profile) await checkProfile(profile, fetcher, pause);
      else await runExample(id, fetcher);
    } catch (error) {
      const detail = error instanceof ExampleToolError && error.toolText;
      const reason = detail || (error instanceof Error ? error.message : String(error));
      failures.set(id, reason);
      console.log(`[smoke ${attempt}] fail ${caseLabel(id)}: ${JSON.stringify(reason)}`);
    }
    await pause();
  }
  return failures;
}
