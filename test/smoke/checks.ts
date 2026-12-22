import { CallToolResultSchema, ListToolsResultSchema } from '@modelcontextprotocol/sdk/types.js';
import { expect } from 'vitest';
import { mcpAccept, mcpProtocolHeader, preferredProtocol } from '@/constants/mcp';
import { exampleById, exampleIds } from '@/lib/docs-examples';
import { runExample } from '@/lib/docs-run';
import { isJsonObject, parseJson, type JsonObject } from '@/lib/json';
import { ExampleToolError } from '@/lib/mcp-example';
import { endpointPath, feedbackTool, queryTool } from '@/mcp/names';

const postalTool = 'swiss_postal_codes';
const catalogueTool = 'swiss_catalog_search';
const rhineTool = 'swiss_basel_rhine_level';
const zurichToilets = 'swiss_zurich_toilets';
const profiles = [
  { path: endpointPath.lite, includes: [queryTool], excludes: [rhineTool] },
  { path: endpointPath.full, includes: [catalogueTool, rhineTool], excludes: [queryTool] },
  {
    path: endpointPath.claude,
    includes: [zurichToilets],
    excludes: [catalogueTool, queryTool, feedbackTool],
  },
  {
    path: endpointPath.plugin,
    includes: [],
    excludes: [zurichToilets, catalogueTool, queryTool, feedbackTool],
  },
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
  { path, includes, excludes }: (typeof profiles)[number],
  fetcher: typeof fetch,
  pause: Pause,
) {
  const { tools } = ListToolsResultSchema.parse(await request(path, fetcher, 'tools/list'));
  const names = tools.map(({ name }) => name);
  for (const name of [postalTool, ...includes])
    expect(names, `tools/list did not advertise ${name}`).toContain(name);
  for (const name of excludes)
    expect(names, `tools/list unexpectedly advertised ${name}`).not.toContain(name);
  expect(tools.find(({ name }) => name === postalTool)?.annotations).toMatchObject({
    readOnlyHint: true,
    destructiveHint: false,
  });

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
  log?: (message: string) => void,
) {
  const failures = new Map<string, string>();
  for (const id of ids) {
    log?.(`start ${caseLabel(id)}`);
    try {
      const profile = profiles.find(({ path }) => path === id);
      if (profile) await checkProfile(profile, fetcher, pause);
      else await runExample(id, fetcher);
    } catch (error) {
      const detail = error instanceof ExampleToolError && error.toolText;
      const reason = detail || (error instanceof Error ? error.message : String(error));
      failures.set(id, reason);
      log?.(`fail ${caseLabel(id)}: ${JSON.stringify(reason)}`);
    }
    await pause();
  }
  return failures;
}
