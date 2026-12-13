import { describe, expect, it, vi } from 'vitest';
import { createApi } from '../../src/mcp/http';
import { officialData } from '../../src/mcp/sources/official-data';

function provider(data: unknown) {
  const calls = vi.fn(
    async (_url: RequestInfo | URL) =>
      new Response(typeof data === 'string' ? data : JSON.stringify(data)),
  );
  return { api: createApi(calls), calls };
}
const value = (raw: string) => ({ value: raw });
describe('bounded official data queries', () => {
  it('resolves exact SR in the requested language without interpreting repeated numbers as a single current law', async () => {
    const op = officialData.fedlex.act;
    expect(op.input.safeParse({ identifier: 'foo) UNION {' }).success).toBe(false);
    const rows = ['1999', '1874'].map((year) => ({
      act: value(`https://fedlex.data.admin.ch/eli/cc/${year}/404`),
      sr: value('101'),
      title: value('Constitution'),
      date: value(year + '-01-01'),
    }));
    const { api, calls } = provider({ results: { bindings: rows } });
    const data = await op.run(api, op.input.parse({ identifier: '101', language: 'fr' }));
    expect(data).toMatchObject([
      { sr: '101', language: 'fr' },
      { sr: '101', language: 'fr' },
    ]);
    expect(decodeURIComponent(String(calls.mock.calls[0]))).toContain('/fr');
    expect(op.input.safeParse({ identifier: 'eli/cc/1999/404' }).success).toBe(true);
  });
  it.each([
    'https://fedlex.data.admin.ch.example.org/eli/cc/1999/404',
    'https://fedlex.data.admin.ch/eli/cc/1999/404/de',
    'https://fedlex.data.admin.ch/eli/cc/1999/404?x=1',
    'https://fedlex.data.admin.ch/eli/cc/1999/404> UNION {',
  ])('rejects non-canonical ELI %s', (eli) => {
    expect(officialData.fedlex.act.input.safeParse({ identifier: eli }).success).toBe(false);
    expect(officialData.fedlex.versions.input.safeParse({ eli }).success).toBe(false);
  });

  it('restricts versions to exact ELI, requested inclusive date and capped page size', async () => {
    const op = officialData.fedlex.versions;
    expect(op.input.safeParse({ eli: 'https://example.test/' }).success).toBe(false);
    const { api, calls } = provider({ results: { bindings: [] } });
    expect(
      await op.run(
        api,
        op.input.parse({ eli: 'eli/cc/1999/404', through: '2024-12-31', limit: 2 }),
      ),
    ).toEqual([]);
    const query = new URL(String(calls.mock.calls[0]?.[0])).searchParams.get('query');
    expect(query).toContain('?date <= "2024-12-31"');
    expect(query).toContain('LIMIT 2');
  });
  it('quotes only the requested standard household category by BFS ID and tariff year, keeping the operator and unit', async () => {
    const op = officialData.elcom.household;
    expect(
      op.input.safeParse({ year: 2025, municipality_id: 261, category: 'business' }).success,
    ).toBe(false);
    const { api, calls } = provider({
      results: { bindings: [{ operator: value('operator/565'), total: value('24.241') }] },
    });
    const result = await op.run(
      api,
      op.input.parse({ year: 2025, municipality_id: 261, category: 'H4' }),
    );
    expect(result).toMatchObject({
      unit: 'Rp./kWh',
      tariffs: [{ operator: 'operator/565', total: '24.241' }],
    });
    const query = new URL(String(calls.mock.calls[0]?.[0])).searchParams.get('query');
    for (const text of ['municipality/261>', 'category/H4>', '"2025"', 'product/standard>'])
      expect(query).toContain(text);
  });
  it('shows supported table dimensions first, then preserves the units and missing values of the requested FSO observations', async () => {
    const op = officialData.bfs.health_financing;
    const { api, calls } = provider(
      'DATAFLOW,Q,F,UNIT,FREQ,TIME_PERIOD,OBS_VALUE,MULT,OBS_STATUS,DECIMALS\nseries,Q_2,F_1,CHF,A,2022,15551.972,6,A,3',
    );
    expect(await op.run(api, op.input.parse({}))).toMatchObject({
      funding_sources: ['total', 'confederation', 'cantons', 'communes'],
    });
    expect(calls).not.toHaveBeenCalled();
    const params = op.input.parse({ year: 2022, funding_source: 'cantons' });
    expect(await op.run(api, params)).toMatchObject({
      observations: [{ value: 15551.972, unit: 'CHF', power_of_ten: 6, status: 'A' }],
    });
    expect(String(calls.mock.calls[0])).toContain('Q_2.F_1.CHF.A?startPeriod=2022&endPeriod=2022');
    await expect(
      op.run(
        provider('Q,F,UNIT,FREQ,TIME_PERIOD,OBS_VALUE,MULT,OBS_STATUS\nQ_2,F_1,CHF,A,2022,,6,M')
          .api,
        params,
      ),
    ).resolves.toMatchObject({ observations: [{ value: null, status: 'M' }] });
    await expect(
      op.run(
        provider('Q,F,UNIT,FREQ,TIME_PERIOD,OBS_VALUE,MULT,OBS_STATUS\nQ_2,F_1,CHF,A,1990,2,6,A')
          .api,
        params,
      ),
    ).rejects.toThrow('Unexpected FSO series');
  });
});
