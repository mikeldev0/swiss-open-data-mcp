import { describe, expect, it } from 'vitest';
import { createApi, readBoundedBody } from '@/mcp/http';
import { result } from '@/mcp/result';
import { isoDate } from '@/mcp/schema';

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
  it('uses the media type required by the fixed Fedlex endpoint', async () => {
    const api = createApi(async (_url, init) => {
      expect(new Headers(init?.headers).get('Accept')).toBe('application/sparql-results+json');
      return Response.json({ results: { bindings: [] } });
    });
    await expect(
      api('https://fedlex.data.admin.ch/sparqlendpoint', { query: 'fixture' }),
    ).resolves.toEqual({ results: { bindings: [] } });
  });

  it('caches only shared public feeds at the edge, and never their errors', async () => {
    const seen = new Map<string, RequestInit['cf']>();
    const api = createApi(async (url, init) => {
      seen.set(String(url), init?.cf);
      return Response.json({});
    });
    await api('https://aws.slf.ch/api/bulletin/caaml/en/json');
    await api('https://api.energy-charts.info/price', { bzn: 'CH' });
    await api('https://api3.geo.admin.ch/rest/services/height', { easting: 2600000 });
    await api('https://ogd-static.voteinfo-app.ch/v1/ogd/day.json');
    expect(Object.fromEntries(seen)).toEqual({
      'https://aws.slf.ch/api/bulletin/caaml/en/json': {
        cacheEverything: true,
        cacheTtlByStatus: { '200': 60, '400-599': -1 },
      },
      'https://api.energy-charts.info/price?bzn=CH': {
        cacheEverything: true,
        cacheTtlByStatus: { '200': 300, '400-599': -1 },
      },
      'https://api3.geo.admin.ch/rest/services/height?easting=2600000': undefined,
      'https://ogd-static.voteinfo-app.ch/v1/ogd/day.json': {
        cacheEverything: true,
        cacheTtlByStatus: { '200': 300, '400-599': -1 },
      },
    });
  });

  it('decodes an explicitly requested Latin-1 provider feed without changing the UTF-8 default', async () => {
    const api = createApi(
      async () => new Response(Uint8Array.from([0x5a, 0xfc, 0x72, 0x69, 0x63, 0x68])),
    );
    await expect(api('https://example.test/latin1', {}, 'text-latin1')).resolves.toBe('Zürich');
  });

  it('preserves repeated parameters and keeps quote POSTs fixed and bounded', async () => {
    const seen: { url: string; init?: RequestInit | undefined }[] = [];
    const api = createApi(async (url, init) => {
      seen.push({ url: String(url), init });
      return Response.json({ ok: true });
    });
    await api('https://example.test/connections', { 'via[]': ['Biel', 'Bern'] });
    expect(new URL(seen[0]!.url).searchParams.getAll('via[]')).toEqual(['Biel', 'Bern']);
    const url = 'https://transport.opendata.ch/v1/fare';
    const table = 'https://www.pxweb.bfs.admin.ch/api/v1/en/px-x-0102010000_101/';
    for (const other of [`${table}px-x-0102010000_102.px`, `${table}px-x-0102010000_101.px?x=1`])
      await expect(api.postJson(other, {})).rejects.toThrow('Unexpected POST endpoint');
    await expect(api.postJson(url, { sections: ['fixture'] })).resolves.toEqual({ ok: true });
    expect(seen[1]?.init).toMatchObject({
      method: 'POST',
      redirect: 'manual',
      body: '{"sections":["fixture"]}',
    });
    expect(new Headers(seen[1]?.init?.headers).get('Content-Type')).toBe('application/json');
    expect(seen[1]?.init?.signal).toBeInstanceOf(AbortSignal);
    await expect(api.postJson(url, 'ü'.repeat(150_000))).rejects.toThrow(/size limit/);
    await expect(api.postJson('https://example.test/', {})).rejects.toThrow(/Unexpected/);
    expect(seen).toHaveLength(2);
  });

  it.each([
    ['https://example.test/', 1_500_000],
    // Same provider outside the fixed publication path, then a lookalike host.
    ['https://ogd-static.voteinfo-app.ch/other.json', 1_500_000],
    ['https://ogd-static.voteinfo-app.ch.example.test/v1/ogd/day.json', 1_500_000],
    ['https://ogd-static.voteinfo-app.ch/v1/ogd/day.json', 12_000_000],
  ])('accepts %s up to its byte limit and cancels the stream beyond it', async (url, limit) => {
    const full = createApi(async () => new Response(new Uint8Array(limit).fill(32)));
    await expect(full(url, {}, 'text')).resolves.toHaveLength(limit);
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(limit + 1));
      },
      cancel() {
        cancelled = true;
      },
    });
    const api = createApi(async () => new Response(body));
    await expect(api(url)).rejects.toThrow(/exceeds size limit/);
    expect(cancelled).toBe(true);
    expect(body.locked).toBe(false);
  });

  it('fail closed on redirects with their status', async () => {
    const api = createApi(
      async () =>
        new Response(null, { status: 302, headers: { Location: 'https://elsewhere.test/' } }),
    );
    await expect(api('https://example.test/')).rejects.toThrow('Provider HTTP 302');
  });

  it('follow only the City of Zürich CKAN download redirect chain', async () => {
    const seen: string[] = [];
    const api = createApi(async (url) => {
      seen.push(String(url));
      if (seen.length === 1)
        return new Response(null, {
          status: 302,
          headers: {
            Location: 'https://ckan-prod.zurich.datopian.com/dataset/x/resource/y/download/z.csv',
          },
        });
      if (seen.length === 2)
        return new Response(null, {
          status: 302,
          headers: { Location: 'https://proxy-server.datopian.com/z.csv?sig=1' },
        });
      if (seen.length === 3)
        return new Response(null, {
          status: 302,
          headers: { Location: 'https://bucket.eu.r2.cloudflarestorage.com/z.csv?sig=1' },
        });
      return new Response('\uFEFF"PLZ","Abholdatum"\n8001,"2026-12-18"');
    });
    const csv = await api('https://data.stadt-zuerich.ch/dataset/x/download/z.csv', {}, 'text');
    expect(csv).toContain('8001');
    expect(seen).toHaveLength(4);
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
