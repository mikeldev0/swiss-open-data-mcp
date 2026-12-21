import { describe, expect, it } from 'vitest';
import { runExample } from '@/lib/docs-run';
import { exampleIds } from '@/lib/docs-examples';
import { ExampleToolError } from '@/lib/mcp-example';

// Mocked providers cannot catch a provider that rejects Cloudflare's shared egress (CoinPaprika
// answered HTTP 402 in production while every test passed). Run the reviewed public examples
// against a deployment: `npm run smoke`, or the Smoke workflow. Skipped in `npm test`.
const base = process.env['SMOKE_URL'];
// The public endpoints allow 24 requests per minute per IP.
const spacingMs = 2600;
const retryAfterMs = 30_000;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function deployment(path: string | URL | Request, init?: RequestInit) {
  const { mode: _browserOnly, ...rest } = init ?? {};
  return fetch(new URL(String(path), base), rest);
}

/** A tool error carries the provider's reason, which is what a failed run needs to show. */
function reason(error: unknown) {
  if (error instanceof ExampleToolError && error.toolText) return error.toolText;
  return error instanceof Error ? error.message : String(error);
}

async function failuresOf(ids: string[]) {
  const failures = new Map<string, string>();
  for (const id of ids) {
    await runExample(id, deployment).catch((error: unknown) => failures.set(id, reason(error)));
    await pause(spacingMs);
  }
  return failures;
}

describe.skipIf(!base)('reviewed examples on a deployment', () => {
  it(
    'answer with data on every profile',
    async () => {
      const first = await failuresOf(exampleIds());
      if (!first.size) return;
      // One slow answer is not an outage: STAT-TAB asks callers to repeat an uncached query.
      await pause(retryAfterMs);
      expect(Object.fromEntries(await failuresOf([...first.keys()]))).toEqual({});
    },
    2 * exampleIds().length * (spacingMs + 32_000) + retryAfterMs,
  );
});
