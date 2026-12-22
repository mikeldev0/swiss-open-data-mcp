import { smokeFailures, smokeIds } from '@test/smoke/checks';

// The GitHub job allows 15 minutes including setup. Leave time to emit the final failure before
// either runner timeout, even if requests or retries use the entire smoke budget.
const smokeBudgetMs = 12 * 60_000;
export const smokeTestTimeoutMs = smokeBudgetMs + 30_000;
// All requests share the same 24-per-minute, per-IP production limit.
const spacingMs = 2600;
const retryAfterMs = 30_000;

function pause(ms: number, signal: AbortSignal) {
  signal.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel);
      resolve();
    }, ms);
    function cancel() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    signal.addEventListener('abort', cancel, { once: true });
  });
}

export async function runSmoke(
  fetcher: typeof fetch,
  { ids = smokeIds, log = console.log, budgetMs = smokeBudgetMs } = {},
) {
  const deadline = new AbortController();
  const { signal } = deadline;
  const timer = setTimeout(
    () => deadline.abort(new Error('Smoke run exhausted its time budget')),
    budgetMs,
  );
  const boundedFetch: typeof fetch = (path, init) => {
    signal.throwIfAborted();
    return fetcher(path, {
      ...init,
      signal: init?.signal ? AbortSignal.any([signal, init.signal]) : signal,
    });
  };
  const spacing = () => pause(spacingMs, signal);
  try {
    const first = await smokeFailures(ids, boundedFetch, spacing, (message) =>
      log(`[smoke first] ${message}`),
    );
    if (!first.size) return first;
    // One slow answer is not an outage: STAT-TAB asks callers to repeat an uncached query.
    await pause(retryAfterMs, signal);
    return await smokeFailures([...first.keys()], boundedFetch, spacing, (message) =>
      log(`[smoke retry] ${message}`),
    );
  } finally {
    clearTimeout(timer);
  }
}
