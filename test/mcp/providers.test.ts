import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { version } from '@root/package.json';
import { repositoryUrl } from '@root/site.config';
import type { Fetcher } from '@/mcp/http';
import recorded from '@test/fixtures/providers.json';
import { call, connect, connectHttp } from '@test/helpers';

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

function expectProductCredit(res: Awaited<ReturnType<typeof call>>) {
  const credit = res.structuredContent?.attribution;
  expect(credit).toContain('Open Food Facts and its contributors');
  expect(credit).toContain('https://opendatacommons.org/licenses/odbl/1-0/');
  expect(credit).toContain('https://world.openfoodfacts.org/product/7613035974685');
  expect(JSON.parse(res.content[0]!.text)).toEqual(res.structuredContent);
}

describe.each(fixtures)('%s', (tool, { args, url, body }) => {
  it('maps the recorded provider response', async () => {
    const requested: string[] = [];
    const userAgents: (string | null)[] = [];
    const fetcher: Fetcher = async (input, init) => {
      requested.push(String(input));
      userAgents.push(new Headers(init?.headers).get('User-Agent'));
      return new Response(body, { status: 200 });
    };
    const needsContact = tool === 'swiss_food_product' || tool === 'swiss_alemannic_wikipedia';
    const client = needsContact
      ? await connectHttp(new URL('https://test.example/mcp/full'), { profile: 'full', fetcher })
      : await connect(fetcher, 'full');
    const res = await call(client, tool, args);
    expect(res.isError, res.content[0]?.text).toBeFalsy();
    expect(requested).toEqual([url]);
    if (needsContact) {
      expect(userAgents).toEqual([`SwissOpenDataMCP/${version} (${repositoryUrl}/issues)`]);
    } else {
      expect(userAgents).not.toContain(`SwissOpenDataMCP/${version} (${repositoryUrl}/issues)`);
    }
    if (tool === 'swiss_food_product') expectProductCredit(res);
    expect(res.structuredContent?.source).toMatch(/^https:\/\//);
    expect(res.structuredContent?.coverage).toBeTruthy();
    expect(res.structuredContent?.freshness).toBeTruthy();
    expect(res.structuredContent?.data).toMatchSnapshot();
  });

  it('reports a provider failure as an error', async () => {
    const client = await connect(async () => new Response('down', { status: 503 }), 'full');
    const res = await call(client, tool, args);
    expect(res.isError).toBe(true);
    expect(res.content[0]?.text).toContain('503');
  });
});
