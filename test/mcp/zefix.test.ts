import { expect, it, vi } from 'vitest';
import { call, connect, noUpstream } from '@test/helpers';
const uid = 'CHE102753938';
const cell = (value: string) => ({ value });
it.each(['lite', 'full'] as const)(
  'finds an exact company on %s and cites only the register',
  async (profile) => {
    const seen = new Set<string>();
    const client = await connect(async (url) => {
      const u = new URL(String(url));
      seen.add(u.searchParams.get('query') ?? '');
      expect(u.origin + u.pathname).toBe('https://ld.admin.ch/query');
      return Response.json({
        results: {
          bindings: [
            {
              company: cell('https://register.ld.admin.ch/zefix/company/434694'),
              name: cell('Swisscom AG'),
              uid: cell(uid),
              seat: cell('Ittigen'),
              canton: cell('BE'),
            },
          ],
        },
      });
    }, profile);
    const { tools } = await client.listTools();
    expect(tools.some((t) => t.name === 'swiss_company_lookup')).toBe(profile === 'full');
    const args = { query: profile === 'lite' ? 'CHE-102.753.938' : 'Swisscom AG', limit: 1 };
    const res =
      profile === 'full'
        ? await call(client, 'swiss_company_lookup', args)
        : await call(client, 'swiss_query_source', {
            source: 'zefix',
            operation: 'search',
            params: args,
          });
    expect(res.structuredContent?.data).toEqual([
      {
        name: 'Swisscom AG',
        uid,
        seat: 'Ittigen',
        canton: 'BE',
        source: 'https://register.ld.admin.ch/zefix/company/434694',
      },
    ]);
    expect([...seen][0]).toContain(
      profile === 'lite' ? 'VALUES ?uid { "CHE102753938" }' : 'VALUES ?name { "Swisscom AG" }',
    );
  },
);
it('rejects malformed identifiers before calling the provider', async () => {
  const provider = vi.fn(noUpstream);
  const client = await connect(provider, 'full');
  const result = await call(client, 'swiss_company_lookup', { query: 'CHE-102.753.93' });
  expect(result.isError).toBe(true);
  expect(result.content[0]?.text).toContain('UID');
  expect(provider).not.toHaveBeenCalled();
});
it.each(['Swisscom', 'swisscom ag', 'Che-Design "ABC" AG'])(
  'guides an exact-name miss for %s without changing the query',
  async (name) => {
    const client = await connect(async (url) => {
      expect(new URL(String(url)).searchParams.get('query')).toContain(
        'VALUES ?name { ' + JSON.stringify(name) + ' }',
      );
      return Response.json({ results: { bindings: [] } });
    }, 'full');
    const miss = await client.callTool({
      name: 'swiss_company_lookup',
      arguments: { query: name },
    });
    expect(miss.structuredContent).toMatchObject({
      data: [],
      hint: expect.stringContaining('Swisscom AG'),
    });
  },
);
