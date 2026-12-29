import { JSONRPCResultResponseSchema } from '@modelcontextprotocol/sdk/types.js';
import { describe, expect, it } from 'vitest';
import { departuresExample } from '@/constants/examples';
import { httpPrompt } from '@/lib/http-prompt';
import { handleMcp } from '@/mcp/handler';

const origin = 'https://swissdatamcp.ch';
const text = httpPrompt(origin);
const headers = Object.fromEntries(
  [...text.matchAll(/^(Content-Type|Accept|MCP-Protocol-Version): (.+)$/gm)].map(([, k, v]) => [
    k,
    v,
  ]),
);
const endpoint = /POST to (https:\/\/[^ ]+) with/.exec(text)?.[1];
const payloads = [...text.matchAll(/^\d+\. [^\n]*? (\{"jsonrpc".+\})$/gm)].map(([, raw]) =>
  JSON.parse(raw!),
);

async function run(body: object) {
  const response = await handleMcp(
    new Request(endpoint!, { method: 'POST', headers, body: JSON.stringify(body) }),
  );
  expect(response.status).toBe(200);
  return JSONRPCResultResponseSchema.parse(await response.json()).result;
}

describe('copyable stateless HTTP recipe', () => {
  it('communicates permission, no persistence, and provider error handling', () => {
    expect(endpoint).toBe(origin + '/mcp');
    expect(headers).toEqual({
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': '2025-11-25',
    });
    expect(text).toContain('Do not install anything');
    expect(text).toContain('not permitted, stop');
    expect(text).toContain('result.isError');
  });
  it('discovers the advertised tool and checks the pasted arguments against the reviewed example', async () => {
    expect(payloads.map((p) => p.method)).toEqual(['tools/list', 'tools/call']);
    const list = await run(payloads[0]);
    expect(list.tools).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'swiss_departures' })]),
    );

    expect(payloads[1].params).toEqual({ name: 'swiss_departures', arguments: departuresExample });
  });
});
