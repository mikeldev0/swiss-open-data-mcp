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

export async function runSmoke(base: URL) {
  const signal = AbortSignal.timeout(smokeBudgetMs);
  const deployment: typeof fetch = (path, init) => {
    signal.throwIfAborted();
    // Browser examples use same-origin mode and relative paths. Node needs an absolute URL.
    const { mode: _browserOnly, ...rest } = init ?? {};
    return fetch(new URL(String(path), base), {
      ...rest,
      signal: init?.signal ? AbortSignal.any([signal, init.signal]) : signal,
    });
  };
  const spacing = () => pause(spacingMs, signal);
  const first = await smokeFailures(smokeIds, deployment, spacing, 'first');
  if (!first.size) return first;
  // STAT-TAB asks callers to repeat an uncached query. Retry only failed cases.
  await pause(retryAfterMs, signal);
  return smokeFailures([...first.keys()], deployment, spacing, 'retry');
}
