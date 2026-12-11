import { describe, expect, it } from 'vitest';
import { httpPrompt } from '../../src/lib/http-prompt';
import { handleMcp } from '../../src/mcp/handler';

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

const upstream = async () =>
  Response.json({
    station: { name: 'Zürich HB' },
    stationboard: [{ to: 'Bern', number: '1', category: 'IC', stop: { platform: '3' } }],
  });
async function run(body: object) {
  const response = await handleMcp(
    new Request(endpoint!, { method: 'POST', headers, body: JSON.stringify(body) }),
    { fetcher: upstream },
  );
  expect(response.status).toBe(200);
  const message = (await response.json()) as { result: Record<string, unknown>; error?: unknown };
  expect(message.error).toBeUndefined();
  return message.result;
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
  it('runs both actual pasted bodies through the production handler with fixture departures', async () => {
    expect(payloads.map((p) => p.method)).toEqual(['tools/list', 'tools/call']);
    const list = await run(payloads[0]);
    expect(list.tools).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'swiss_departures' })]),
    );
    const call = await run(payloads[1]);
    expect(call.isError).toBeFalsy();
    expect(call.structuredContent).toMatchObject({
      source: 'https://transport.opendata.ch/',
      freshness: 'live',
      data: { departures: [{ to: 'Bern', platform: '3' }] },
    });
  });
});
