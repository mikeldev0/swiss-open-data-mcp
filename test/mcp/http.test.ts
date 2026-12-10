import { describe, expect, it } from 'vitest';
import { createApi, readBoundedBody, result } from '../../src/mcp/http';
import { isoDate } from '../../src/mcp/schema';

function readerFor(chunks: Uint8Array[]) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  }).getReader();
}

describe('readBoundedBody', () => {
  it('accepts the exact limit and decodes UTF-8 split across chunks', async () => {
    const bytes = new TextEncoder().encode('Zürich');
    const chunks = [bytes.slice(0, 2), bytes.slice(2)];
    expect(await readBoundedBody(readerFor(chunks), 7)).toBe('Zürich');
    expect(await readBoundedBody(readerFor([bytes]), 6)).toBeNull();
  });
});

describe('provider requests', () => {
  it('reject oversized provider bodies', async () => {
    const api = createApi(async () => new Response('x'.repeat(1_500_001)));
    await expect(api('https://example.test/')).rejects.toThrow(/exceeds size limit/);
  });

  it('fail closed on redirects with their status', async () => {
    const api = createApi(
      async () =>
        new Response(null, { status: 302, headers: { Location: 'https://elsewhere.test/' } }),
    );
    await expect(api('https://example.test/')).rejects.toThrow('Provider HTTP 302');
  });

  it('use manual redirects, a timeout and query parameters', async () => {
    let seen: { url: URL; init: RequestInit | undefined } | undefined;
    const api = createApi(async (url, init) => {
      seen = { url: new URL(String(url)), init };
      return Response.json({ ok: true });
    });
    await api('https://example.test/path', { q: 'Bern', skip: undefined });
    expect(seen?.init?.redirect).toBe('manual');
    expect(seen?.init?.signal).toBeInstanceOf(AbortSignal);
    expect(seen?.url.search).toBe('?q=Bern');
  });
});

describe('results and schemas', () => {
  it('reject oversized MCP results', () => {
    expect(() => result('source', 'x'.repeat(100_000))).toThrow(/lower the limit/);
  });

  it('validate real calendar dates including leap years', () => {
    expect(isoDate.safeParse('2025-02-29').success).toBe(false);
    expect(isoDate.safeParse('2024-02-29').success).toBe(true);
  });
});
