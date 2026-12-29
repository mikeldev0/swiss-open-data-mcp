import { transportRetentionNotice } from '@/mcp/sources/transport-options';
import type { JsonObject } from '@/lib/json';
import { InitializeResultSchema } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { handleMcp } from '@/mcp/handler';
import {
  coreTools,
  endpointPath,
  gatewayTools,
  findActionsTool,
  catalogSearchTool,
  datasetRecordsTool,
} from '@/mcp/names';
import { actions } from '@/mcp/sources';
import { connect } from '@test/helpers';

type PublicProfile = keyof typeof endpointPath;

const origin = 'https://swiss-mcp.test';

/** One raw JSON-RPC request, as a client pinned to an older protocol version sends it. */
function post(profile: PublicProfile, message: JsonObject) {
  return handleMcp(
    new Request(new URL(endpointPath[profile], origin), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, ...message }),
    }),
    { profile },
  );
}

async function initialize(profile: PublicProfile, protocolVersion: string) {
  const response = await post(profile, {
    method: 'initialize',
    params: { protocolVersion, capabilities: {}, clientInfo: { name: 'old', version: '1' } },
  });
  return z.object({ result: InitializeResultSchema }).parse(await response.json());
}

describe.each(['lite', 'full'] as const)('%s profile', (profile) => {
  it('does not advertise list-changed notifications it cannot emit', async () => {
    const { capabilities } = (await initialize(profile, '2025-06-18')).result;
    expect(capabilities.tools?.listChanged).toBe(false);
    expect(capabilities.resources?.listChanged).toBe(false);
    expect(capabilities.prompts?.listChanged).toBe(false);
  });

  it('advertises the read-only catalogue with concise descriptions', async () => {
    const client = await connect(profile);
    const { tools } = await client.listTools();
    if (profile === 'lite') {
      expect(tools.map((tool) => tool.name).toSorted()).toEqual(
        [
          ...coreTools,
          ...gatewayTools,
          findActionsTool,
          catalogSearchTool,
          datasetRecordsTool,
        ].toSorted(),
      );
    } else {
      const names = tools.map((tool) => tool.name);
      expect(names).toEqual(expect.arrayContaining(actions.map((a) => a.tool)));
      expect(names).not.toContain('swiss_query_source');
      expect(new Set(names).size).toBe(names.length);
    }
    expect(tools.every((t) => t.annotations?.readOnlyHint)).toBe(true);
    expect(tools.some((t) => t.annotations?.title)).toBe(false);
    expect(tools.every((t) => t.name.startsWith('swiss_'))).toBe(true);
    expect(tools.every((t) => (t.description ?? '').length <= 140)).toBe(true);
  });
});
it.each([
  ['lite', true],
  ['full', true],
  // Directory tools accept published stop IDs only, never a private address.
  ['plugin', false],
  ['claude', false],
] as const)('states transport query retention on %s: %s', async (profile, stated) => {
  const { instructions } = (await initialize(profile, '2025-11-25')).result;
  expect(instructions?.includes(transportRetentionNotice)).toBe(stated);
});
it('gives every action a unique tool name and a one-sentence card', () => {
  expect(new Set(actions.map((a) => a.tool)).size).toBe(actions.length);
  for (const a of actions) {
    expect(a.tool, a.tool).toMatch(/^swiss_[a-z_]+$/);
    expect(a.description.match(/\. /g), a.tool).toBeNull();
    expect(a.coverage.length, a.tool).toBeGreaterThan(0);
  }
});
