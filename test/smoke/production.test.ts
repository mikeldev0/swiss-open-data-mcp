import { describe, expect, it } from 'vitest';
import { runExample } from '@/lib/docs-run';
import { exampleIds } from '@/lib/docs-examples';

// Mocked providers cannot catch a provider that rejects Cloudflare's shared egress (CoinPaprika
// answered HTTP 402 in production while every test passed). Run the reviewed public examples
// against a deployment: `npm run smoke`, or the Smoke workflow. Skipped in `npm test`.
const base = process.env['SMOKE_URL'];
// The public endpoints allow 24 requests per minute per IP.
const spacingMs = 2600;

async function deployment(path: string | URL | Request, init?: RequestInit) {
  const { mode: _browserOnly, ...rest } = init ?? {};
  return fetch(new URL(String(path), base), rest);
}

describe.skipIf(!base)('reviewed examples on a deployment', () => {
  it(
    'answer with data on every profile',
    async () => {
      const failures: string[] = [];
      for (const id of exampleIds()) {
        await runExample(id, deployment).catch((error: unknown) => {
          failures.push(`${id}: ${error instanceof Error ? error.message : String(error)}`);
        });
        await new Promise((resolve) => setTimeout(resolve, spacingMs));
      }
      expect(failures).toEqual([]);
    },
    exampleIds().length * (spacingMs + 25_000),
  );
});
