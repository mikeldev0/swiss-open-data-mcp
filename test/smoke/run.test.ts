import { afterEach, expect, it, vi } from 'vitest';
import { runSmoke } from '@test/smoke/run';

afterEach(() => vi.useRealTimers());

const budgetError = 'Smoke run exhausted its time budget';
const exampleId = 'swiss_shared_mobility_nearby';

it('logs the first failure immediately and aborts an in-flight retry at the original deadline', async () => {
  vi.useFakeTimers();
  const log = vi.fn<(message: string) => void>();
  const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(null, { status: 503 }));
  const aborted = vi.fn();
  fetcher.mockImplementationOnce((_path, init) => {
    const signal = init?.signal;
    return new Promise((_resolve, reject) => {
      signal?.addEventListener(
        'abort',
        () => {
          aborted();
          reject(signal.reason);
        },
        { once: true },
      );
    });
  });

  const failure = expect(
    runSmoke(fetcher, { ids: ['/mcp/claude'], log, budgetMs: 35_000 }),
  ).rejects.toThrow(budgetError);
  await vi.advanceTimersByTimeAsync(0);
  expect(log.mock.calls.flat()).toEqual([
    '[smoke first] start /mcp/claude',
    '[smoke first] fail /mcp/claude: "tools/list: HTTP 503"',
  ]);
  await vi.advanceTimersByTimeAsync(32_600);
  expect(log).toHaveBeenLastCalledWith('[smoke retry] start /mcp/claude');
  expect(aborted).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(2400);

  await failure;
  expect(aborted).toHaveBeenCalledOnce();
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(log).toHaveBeenLastCalledWith(`[smoke retry] fail /mcp/claude: "${budgetError}"`);
  expect(vi.getTimerCount()).toBe(0);
});

it('does not send a retry when the budget expires during the wait', async () => {
  vi.useFakeTimers();
  const log = vi.fn<(message: string) => void>();
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 503 }));
  const failure = expect(
    runSmoke(fetcher, { ids: ['/mcp/openai'], log, budgetMs: 10_000 }),
  ).rejects.toThrow(budgetError);
  await vi.advanceTimersByTimeAsync(10_000);

  await failure;
  expect(fetcher).toHaveBeenCalledOnce();
  expect(log.mock.calls.flat()).toEqual([
    '[smoke first] start /mcp/openai',
    '[smoke first] fail /mcp/openai: "tools/list: HTTP 503"',
  ]);
  expect(vi.getTimerCount()).toBe(0);
});

it('keeps the first diagnostic when the retry succeeds with a legitimate empty result', async () => {
  vi.useFakeTimers();
  const log = vi.fn<(message: string) => void>();
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(
      Response.json({
        jsonrpc: '2.0',
        id: 1,
        result: {
          structuredContent: { source: 'https://example.test/', freshness: 'live', data: [] },
        },
      }),
    );
  const finished = runSmoke(fetcher, { ids: [exampleId], log });
  await vi.advanceTimersByTimeAsync(35_200);

  expect(await finished).toEqual(new Map());
  expect(log.mock.calls.flat()).toEqual([
    `[smoke first] start /mcp/full ${exampleId}`,
    `[smoke first] fail /mcp/full ${exampleId}: "Demo request failed"`,
    `[smoke retry] start /mcp/full ${exampleId}`,
  ]);
  expect(vi.getTimerCount()).toBe(0);
});
