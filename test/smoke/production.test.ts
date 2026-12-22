import { describe, expect, it } from 'vitest';
import { smokeFailures, smokeIds } from '@test/smoke/checks';

// Mocked providers cannot catch a provider that rejects Cloudflare's shared egress (CoinPaprika
// answered HTTP 402 in production while every test passed). Run the reviewed public examples and
// profile checks against a deployment: `npm run smoke`, or the Smoke workflow. Skipped in `npm test`.
const base = process.env['SMOKE_URL'];
// The public endpoints allow 24 requests per minute per IP.
const spacingMs = 2600;
const retryAfterMs = 30_000;
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const spacing = () => pause(spacingMs);

async function deployment(path: string | URL | Request, init?: RequestInit) {
  const { mode: _browserOnly, ...rest } = init ?? {};
  return fetch(new URL(String(path), base), rest);
}

describe.skipIf(!base)('read-only checks on a deployment', () => {
  it(
    'discovers all public profiles and checks a positive lookup and the reviewed examples',
    async () => {
      const first = await smokeFailures(smokeIds, deployment, spacing);
      if (!first.size) return;
      // One slow answer is not an outage: STAT-TAB asks callers to repeat an uncached query.
      await pause(retryAfterMs);
      expect(
        Object.fromEntries(await smokeFailures([...first.keys()], deployment, spacing)),
      ).toEqual({});
    },
    2 * smokeIds.length * (spacingMs + 32_000) + retryAfterMs,
  );
});
