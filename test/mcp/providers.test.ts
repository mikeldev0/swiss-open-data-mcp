import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import recorded from '@test/fixtures/providers.json';
import { call, connect } from '@test/helpers';

// One real response per provider, recorded on 2026-12-11 and trimmed (see fixtures/providers.json).
// Each action is replayed against it: the request goes to the recorded URL and the tool's output is
// pinned by a snapshot. Then the same provider fails, and the tool must say so instead of answering.
const fixtures = Object.entries(recorded) as [
  string,
  { args: Record<string, unknown>; url: string; body: string },
][];

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-11T00:21:36+01:00'), toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
});

describe.each(fixtures)('%s', (tool, { args, url, body }) => {
  it('maps the recorded provider response', async () => {
    const requested: string[] = [];
    const client = await connect(async (input) => {
      requested.push(String(input));
      return new Response(body, { status: 200 });
    }, 'full');
    try {
      const res = await call(client, tool, args);
      expect(res.isError, res.content[0]?.text).toBeFalsy();
      expect(requested).toEqual([url]);
      expect(res.structuredContent?.source).toMatch(/^https:\/\//);
      expect(res.structuredContent?.coverage).toBeTruthy();
      expect(res.structuredContent?.freshness).toBeTruthy();
      expect(res.structuredContent?.data).toMatchSnapshot();
    } finally {
      await client.close();
    }
  });

  it('reports a provider failure as an error', async () => {
    const client = await connect(async () => new Response('down', { status: 503 }), 'full');
    try {
      const res = await call(client, tool, args);
      expect(res.isError).toBe(true);
      expect(res.content[0]?.text).toContain('503');
    } finally {
      await client.close();
    }
  });
});
