import { expect, it } from 'vitest';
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
    try {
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
    } finally {
      await client.close();
    }
  },
);
it('rejects malformed identifiers before calling the provider', async () => {
  const client = await connect(noUpstream, 'full');
  try {
    expect((await call(client, 'swiss_company_lookup', { query: 'CHE-102.753.93' })).isError).toBe(
      true,
    );
  } finally {
    await client.close();
  }
});
it('keeps register punctuation literal and returns no invented match', async () => {
  const name = 'Che-Design "ABC" AG';
  const client = await connect(async (url) => {
    expect(new URL(String(url)).searchParams.get('query')).toContain(
      'VALUES ?name { ' + JSON.stringify(name) + ' }',
    );
    return Response.json({ results: { bindings: [] } });
  }, 'full');
  try {
    expect(
      (await call(client, 'swiss_company_lookup', { query: name })).structuredContent?.data,
    ).toEqual([]);
  } finally {
    await client.close();
  }
});
