import { isJsonArray, isJsonObject, parseJson, type JsonObject, type JsonValue } from '@/lib/json';
import { maxResultChars, mcpAccept, mcpProtocolHeader, preferredProtocol } from '@/constants/mcp';
import { readBoundedBody } from '@/mcp/http';
import { endpointPath, queryTool, type Profile } from '@/mcp/names';

// Results repeat the serialized JSON in structuredContent and text content. Either copy
// costs up to 3 UTF-8 bytes per UTF-16 code unit, including text escaping, plus the RPC envelope.
const maxExampleResponseBytes = maxResultChars * 2 * 3 + 1024;

export type RequestExample = {
  profile: Profile;
  params: { name: string; arguments: JsonObject };
};

/** Tools that can outlast the default 8 s because of how their provider answers. */
const slowTools: Readonly<Record<string, number>> = {
  // Three 6 s provider attempts plus 600 ms of backoff.
  swiss_transport_connections: 20_000,
  // Table metadata (6 s), then a query STAT-TAB may compute for 25 s.
  swiss_fso_read_table: 32_000,
};

function exampleTimeout({ name, arguments: args }: RequestExample['params']) {
  // The Swiss day fallback gets its own six-second provider budget.
  if (
    name === 'swiss_electricity_spot_price' ||
    (name === queryTool && args['source'] === 'energy-charts' && args['operation'] === 'spot_price')
  )
    return 14000;
  // Lite routes the same STAT-TAB operation through the generic gateway.
  const action =
    name === queryTool && args['source'] === 'bfs' && args['operation'] === 'read_table'
      ? 'swiss_fso_read_table'
      : name;
  return slowTools[action] ?? 8000;
}

export class DemoRateLimitError extends Error {
  constructor() {
    super('Demo request rate limited');
    this.name = 'DemoRateLimitError';
  }
}
/** A tool error. `toolText` is the tool's own prewritten message: show it as text, never markup. */
export class ExampleToolError extends Error {
  constructor(readonly toolText = '') {
    super('Invalid demo response');
  }
}

export function invalid(): never {
  throw new Error('Invalid demo response');
}

export function object(value: JsonValue | undefined): JsonObject {
  if (!isJsonObject(value)) invalid();
  return value;
}

function firstText({ content }: JsonObject) {
  const first = isJsonArray(content) ? content[0] : undefined;
  const text = isJsonObject(first) ? first['text'] : undefined;
  return typeof text === 'string' ? text.slice(0, 1000) : '';
}

function unpack(message: JsonValue) {
  const rpc = object(message);
  if (rpc.jsonrpc !== '2.0' || rpc.id !== 1 || 'error' in rpc) invalid();
  const result = object(rpc.result);
  if (result.isError === true) throw new ExampleToolError(firstText(result));
  if ('isError' in result && result.isError !== false) invalid();
  return object(result.structuredContent);
}

/** Only for the site's fixed examples. One request against the same rate-limited MCP as clients. */
export async function readExample({ profile, params }: RequestExample, fetcher: typeof fetch) {
  const response = await fetcher(endpointPath[profile], {
    method: 'POST',
    mode: 'same-origin',
    credentials: 'omit',
    referrerPolicy: 'origin',
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(exampleTimeout(params)),
    headers: {
      'Content-Type': 'application/json',
      Accept: mcpAccept,
      [mcpProtocolHeader]: preferredProtocol,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params }),
  });
  if (response.status === 429) throw new DemoRateLimitError();
  if (response.status !== 200) throw new Error('Demo request failed');
  const reader = response.body?.getReader();
  if (!reader) invalid();
  const body = await readBoundedBody(reader, maxExampleResponseBytes);
  if (body === null) invalid();
  return unpack(parseJson(body));
}
