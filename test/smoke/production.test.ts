import { describe, expect, it } from 'vitest';
import { runSmoke, smokeTestTimeoutMs } from '@test/smoke/run';

// Mocked providers cannot catch a provider that rejects Cloudflare's shared egress (CoinPaprika
// answered HTTP 402 in production while every test passed). Run the reviewed public examples and
// profile checks against a deployment: `npm run smoke`, or the Smoke workflow. Skipped in `npm test`.
const base = process.env['SMOKE_URL'];

async function deployment(path: string | URL | Request, init?: RequestInit) {
  const { mode: _browserOnly, ...rest } = init ?? {};
  return fetch(new URL(String(path), base), rest);
}

describe.skipIf(!base)('read-only checks on a deployment', () => {
  it(
    'discovers all public profiles and checks a positive lookup and the reviewed examples',
    async () => {
      expect(Object.fromEntries(await runSmoke(deployment))).toEqual({});
    },
    smokeTestTimeoutMs,
  );
});
