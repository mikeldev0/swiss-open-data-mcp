import type { JsonValue } from '@/lib/json';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { locales } from '@/i18n/locales';
import { actionBody, actionDocs, jsonBlock } from '@/lib/docs';
import {
  exampleById,
  exampleHints,
  exampleId,
  exampleManifest,
  findCompany,
  queryCompany,
  runExample,
} from '@/lib/docs-examples';
import { createExampleLoader } from '@/lib/docs-run';
import { GET as getExamples } from '@/pages/docs/examples.json';
import { docsExamplesPath } from '@/constants/docs';
import { DemoRateLimitError, ExampleToolError } from '@/lib/mcp-example';
import { handleMcp } from '@/mcp/handler';
import { feedbackTool, findActionsTool, queryTool } from '@/mcp/names';
import { connect, noUpstream } from '@test/helpers';

const ids = (markdown: string) =>
  Array.from(markdown.matchAll(/```json\n([\s\S]*?)\n```/g), ([, code]) => exampleId(code ?? ''));

const response = (result: JsonValue) => Response.json({ jsonrpc: '2.0', id: 1, result });

function waitForAbort(signal?: AbortSignal | null) {
  return new Promise<Response>((_resolve, reject) => {
    signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
}

describe('docs examples', () => {
  it.each(locales)('matches only reviewed calls in the generated %s reference', (locale) => {
    for (const action of actionDocs) {
      const requests = ids(actionBody(action, locale));
      const expected = action.core ? [action.tool] : [action.tool, 'lite:' + action.tool];
      expect(requests, action.tool).toEqual(
        action.example === undefined ? expected.map(() => undefined) : expected,
      );
    }
    expect(ids(jsonBlock(findCompany))).toEqual([findActionsTool]);
    expect(ids(jsonBlock(queryCompany))).toEqual(['lite:swiss_company_lookup']);
  });

  it('uses registered read-only tools with the exact reviewed arguments in both profiles', async () => {
    const lite = await connect(noUpstream);
    const full = await connect(noUpstream, 'full');
    const readOnly = (await full.listTools()).tools
      .filter((t) => t.annotations?.readOnlyHint)
      .map((t) => t.name);
    const gateway = (await lite.listTools()).tools
      .filter((t) => t.annotations?.readOnlyHint)
      .map((t) => t.name);
    expect(gateway).toEqual(expect.arrayContaining([queryTool, findActionsTool]));
    for (const action of actionDocs) {
      const direct = exampleById(action.tool);
      if (action.example === undefined) {
        expect(direct).toBeUndefined();
        expect(exampleById('lite:' + action.tool)).toBeUndefined();
        continue;
      }
      expect(direct?.profile).toBe('full');
      expect(readOnly).toContain(direct?.params.name);
      const args = direct?.params.arguments;
      expect(args).toEqual(action.example);
      expect(action.input.safeParse(args).success, action.tool).toBe(true);
      if (!action.core)
        expect(exampleById('lite:' + action.tool)).toEqual({
          profile: 'lite',
          params: {
            name: queryTool,
            arguments: { source: action.source, operation: action.operation, params: args },
          },
        });
    }
  });

  it('loads the fixed manifest on demand and retries a failed request without using code as arguments', async () => {
    const id = 'lite:swiss_company_lookup';
    const snippet = JSON.stringify(queryCompany, null, 2);
    expect(JSON.parse(exampleHints(jsonBlock(queryCompany)))).toEqual({ [snippet]: id });
    const fetchManifest = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockImplementation(async () => getExamples());
    const load = createExampleLoader(fetchManifest);
    expect(fetchManifest).not.toHaveBeenCalled();
    await expect(load(id, snippet)).rejects.toThrow();
    await expect(load(id, snippet)).resolves.toEqual(exampleById(id));
    expect(fetchManifest).toHaveBeenCalledTimes(2);
    expect(fetchManifest).toHaveBeenLastCalledWith(docsExamplesPath, {
      mode: 'same-origin',
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-cache',
      signal: expect.any(AbortSignal),
    });
    await expect(load(id, snippet.replace('Swisscom AG', 'another name'))).rejects.toThrow();
    await expect(load(feedbackTool, snippet)).rejects.toThrow();

    const stale = createExampleLoader(
      vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(
          Response.json({
            ...exampleManifest(),
            [id]: { profile: 'full', params: queryCompany },
          }),
        )
        .mockImplementation(async () => getExamples()),
    );
    await expect(stale(id, snippet)).rejects.toThrow();
    await expect(stale(id, snippet)).resolves.toEqual(exampleById(id));
  });

  it('releases a stalled manifest fetch at its deadline and lets the next click retry', async () => {
    const controller = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(controller.signal);
    onTestFinished(() => timeout.mockRestore());
    const fetchManifest = vi
      .fn<typeof fetch>()
      .mockImplementationOnce((_url, init) => waitForAbort(init?.signal))
      .mockImplementation(async () => getExamples());
    const load = createExampleLoader(fetchManifest);
    const id = 'lite:swiss_company_lookup';
    const snippet = JSON.stringify(queryCompany, null, 2);
    const pending = load(id, snippet);
    controller.abort(new DOMException('Deadline', 'TimeoutError'));
    await expect(pending).rejects.toMatchObject({ name: 'TimeoutError' });
    await expect(load(id, snippet)).resolves.toEqual(exampleById(id));
  });

  it('executes the two Zefix forms with a real MCP handler and deterministic provider', async () => {
    const provider = vi.fn<typeof fetch>(async () =>
      Response.json({
        results: {
          bindings: [
            {
              company: { value: 'https://register.ld.admin.ch/zefix/company/434694' },
              name: { value: 'Swisscom AG' },
              uid: { value: 'CHE102753938' },
            },
          ],
        },
      }),
    );
    const handler = vi.fn<typeof fetch>((path, init) =>
      handleMcp(new Request(new URL(String(path), 'https://swiss-mcp.test'), init), {
        profile: path === '/mcp/full' ? 'full' : 'lite',
        fetcher: provider,
      }),
    );
    const full = await runExample('swiss_company_lookup', handler);
    const lite = await runExample('lite:swiss_company_lookup', handler);
    expect(lite).toEqual(full);
    expect(lite.status).toBe('published');
    expect(lite.json).toContain('CHE102753938');
    expect(handler.mock.calls.map(([path]) => path)).toEqual(['/mcp/full', '/mcp']);
    for (const [, opts] of handler.mock.calls)
      expect(opts).toMatchObject({
        method: 'POST',
        credentials: 'omit',
        mode: 'same-origin',
        redirect: 'error',
        cache: 'no-store',
      });
    expect(provider).toHaveBeenCalledTimes(2);
    const catalogue = await runExample(findActionsTool, handler);
    expect(catalogue.json).toContain('swiss_company_lookup');
    expect(provider).toHaveBeenCalledTimes(2);
  });

  it('executes the Coinbase quote forms with a real MCP handler and deterministic provider', async () => {
    const time = Math.floor(Date.now() / 1000);
    const provider = vi.fn<typeof fetch>(async () =>
      Response.json({
        data: {
          base: 'BTC',
          currency: 'CHF',
          prices: [
            { price: '38772.27', time: String(time - 300) },
            { price: '40610.10', time: String(time - 86_400) },
          ],
        },
      }),
    );
    const handler = vi.fn<typeof fetch>((path, init) =>
      handleMcp(new Request(new URL(String(path), 'https://swiss-mcp.test'), init), {
        profile: path === '/mcp/full' ? 'full' : 'lite',
        fetcher: provider,
      }),
    );
    const updated = new Date((time - 300) * 1000).toISOString();
    const crypto = await runExample('swiss_crypto_quote', handler);
    const liteCrypto = await runExample('lite:swiss_crypto_quote', handler);
    expect(liteCrypto).toEqual(crypto);
    expect(crypto.status).toBe('live');
    expect(JSON.parse(crypto.json)).toMatchObject({
      source: 'https://www.coinbase.com/',
      freshness: 'live',
      data: { coin_id: 'btc-bitcoin', symbol: 'BTC', quote: 'CHF', price: 38772.27, updated },
    });
    const bitcoin = await runExample('swiss_bitcoin_chf', handler);
    const liteBitcoin = await runExample('lite:swiss_bitcoin_chf', handler);
    expect(liteBitcoin).toEqual(bitcoin);
    expect(bitcoin.status).toBe('live');
    expect(JSON.parse(bitcoin.json)).toMatchObject({
      source: 'https://www.coinbase.com/',
      freshness: 'live',
      data: { price_chf: 38772.27, change_24h_percent: -4.53, updated },
    });
    expect(handler.mock.calls.map(([path]) => path)).toEqual([
      '/mcp/full',
      '/mcp',
      '/mcp/full',
      '/mcp',
    ]);
    expect(provider).toHaveBeenCalledTimes(4);
  });

  it('never evaluates text, changed inputs, templates, or writes', async () => {
    const fetcher = vi.fn<typeof fetch>();
    const snippet = JSON.stringify(queryCompany, null, 2);
    // What a page shows when an action has no reviewed example: never a runnable call.
    const template = JSON.stringify(
      { name: 'swiss_crypto_quote', arguments: { coin_id: '<string>' } },
      null,
      2,
    );
    expect(exampleId(snippet)).toBe('lite:swiss_company_lookup');
    for (const code of [
      'npm install',
      feedbackTool,
      'swiss_query_source',
      template,
      snippet.replace('Swisscom AG', 'another name'),
    ]) {
      expect(exampleId(code)).toBeUndefined();
      await expect(runExample(code, fetcher)).rejects.toThrow('Unknown example');
    }
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('reports a counted result with no rows as empty', async () => {
    const data = { total_matching_records: 0, returned: 0, collections: [] };
    const structuredContent = { source: 'https://example.org/', freshness: 'published', data };
    await expect(
      runExample('swiss_zurich_waste_calendar', async () => response({ structuredContent })),
    ).resolves.toMatchObject({ status: 'empty' });
  });

  it('separates rate limits, provider errors, empty, stale and successful responses without retries', async () => {
    const data = {
      source: 'https://example.org/',
      freshness: 'live',
      data: { time_utc: '202612161830' },
    };
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockResolvedValueOnce(
        response({
          isError: true,
          content: [{ type: 'text', text: 'Provider HTTP 402: no quote.' }],
        }),
      )
      .mockResolvedValueOnce(response({ structuredContent: { ...data, data: [] } }))
      .mockResolvedValueOnce(
        response({
          structuredContent: { ...data, freshness: 'published', stale_reason: 'older snapshot' },
        }),
      )
      .mockResolvedValueOnce(
        response({
          structuredContent: {
            ...data,
            freshness: 'estimated',
            data: { status: 'no_exact_forecast' },
          },
        }),
      )
      .mockResolvedValueOnce(response({ structuredContent: data }))
      .mockResolvedValueOnce(response({ structuredContent: data }))
      .mockResolvedValueOnce(response({ structuredContent: data }));
    const query = () => runExample('swiss_weather_now', fetcher);
    await expect(query()).rejects.toBeInstanceOf(DemoRateLimitError);
    // The tool's own message reaches the page, so visitors see why instead of "try later".
    await expect(query()).rejects.toMatchObject({
      constructor: ExampleToolError,
      toolText: 'Provider HTTP 402: no quote.',
    });
    await expect(query()).resolves.toMatchObject({ status: 'empty' });
    const stale = await query();
    expect(stale.status).toBe('stale');
    expect(JSON.parse(stale.json)).toMatchObject({
      freshness: 'published',
      stale_reason: 'older snapshot',
      data: { time_utc: '202612161830' },
    });
    await expect(runExample('swiss_weather_forecast', fetcher)).resolves.toMatchObject({
      status: 'empty',
    });
    await expect(query()).resolves.toMatchObject({ status: 'observation' });
    await expect(runExample('lite:swiss_weather_now', fetcher)).resolves.toMatchObject({
      status: 'observation',
    });
    await expect(runExample('swiss_departures', fetcher)).resolves.toMatchObject({
      status: 'live',
    });
    expect(fetcher).toHaveBeenCalledTimes(8);
  });
});
