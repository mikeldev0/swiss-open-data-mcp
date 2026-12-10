import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

export type Fetcher = typeof fetch;

/** A problem with the caller's input; its message is safe to return verbatim. */
export class InputError extends Error {}
type Params = Record<string, string | number | boolean | undefined>;
/** Calls one fixed provider URL. Pass the expected JSON shape, or 'text' for CSV feeds. */
export interface Api {
  <T>(base: string, params?: Params): Promise<T>;
  (base: string, params: Params, format: 'text'): Promise<string>;
}

const userAgent = 'SwissOpenDataMCP/0.2 (public open-data integration)';
const maxProviderBytes = 1_500_000;
const maxResultChars = 100_000;

function endpoint(base: string, params: Params = {}): URL {
  const url = new URL(base);
  for (const [key, value] of Object.entries(params))
    if (value !== undefined) url.searchParams.set(key, String(value));
  return url;
}

export function createApi(fetcher: Fetcher): Api {
  return (async (base: string, params?: Params, format: 'json' | 'text' = 'json') => {
    const response = await fetcher(endpoint(base, params).href, {
      // Workers reject redirect: 'error'; a 3xx still fails below because it is not ok.
      redirect: 'manual',
      signal: AbortSignal.timeout(6000),
      headers: {
        Accept: format === 'json' ? 'application/json' : 'text/plain',
        'User-Agent': userAgent,
      },
    });
    if (!response.ok) throw new Error(`Provider HTTP ${response.status}`);
    const reader = response.body?.getReader();
    if (!reader) throw new Error('Provider returned an empty body');
    const body = await readBoundedBody(reader, maxProviderBytes);
    if (body === null) throw new Error('Provider response exceeds size limit');
    return format === 'json' ? JSON.parse(body) : body;
  }) as Api;
}

/** Where the data applies and how current it is, sent with each action's result. */
export interface Provenance {
  coverage: string;
  freshness: string;
}

/** Wraps provider data with its citation link (and provenance), as text and structured content. */
export function result(source: string, data: unknown, provenance?: Provenance): CallToolResult {
  const structuredContent = { source, data, ...provenance };
  const text = JSON.stringify(structuredContent);
  if (text.length > maxResultChars) throw new Error('Result too large; lower the limit');
  return { content: [{ type: 'text', text }], structuredContent };
}

export function toolError(text: string): CallToolResult {
  return { isError: true, content: [{ type: 'text', text }] };
}

/** Reads a stream up to maxBytes; returns null when it is larger. */
export async function readBoundedBody(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  maxBytes: number,
): Promise<string | null> {
  let total = 0;
  let buffer = '';
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return buffer + decoder.decode();
      total += value.byteLength;
      if (total > maxBytes) return null;
      buffer += decoder.decode(value, { stream: true });
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
}
