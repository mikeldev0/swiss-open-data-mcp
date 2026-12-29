import { describe, expect, it } from 'vitest';
import { docsExamplesPath } from '@/constants/docs';
import { exampleManifest } from '@/lib/docs-examples';
import { runSmoke, smokeTestTimeoutMs } from '@test/smoke/run';

// npm test excludes this directory. Direct Vitest runs also require an explicit deployment.
const base = process.env['SMOKE_URL'];

describe.skipIf(!base)('read-only checks on a deployment', () => {
  it.each([
    ['/health', { status: 'ok' }],
    [docsExamplesPath, exampleManifest()],
  ] as const)(
    'serves the expected JSON at %s',
    async (path, expected) => {
      const response = await fetch(new URL(path, base), {
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual(expected);
    },
    10_000,
  );

  it(
    'discovers all public profiles and checks a positive lookup and the reviewed examples',
    async () => {
      expect(Object.fromEntries(await runSmoke(new URL(base!)))).toEqual({});
    },
    smokeTestTimeoutMs,
  );
});
