import { expect, it, onTestFinished, vi } from 'vitest';
import { call, connectHttp } from '@test/helpers';
import recorded from '@test/fixtures/providers.json';

const downloaded = '2026-12-16T03:04:05.000Z';
const cases = [
  {
    tool: 'swiss_geo_search',
    args: { query: 'Bern' },
    body: '{"results":[]}',
    credit: 'swissBOUNDARIES3D (municipalities)',
  },
  {
    tool: 'swiss_parliament_search',
    args: { business_number: '19.050' },
    body: '{"d":[]}',
    credit: 'Parlamentsdienste der Bundesversammlung, Bern. Downloaded at ' + downloaded,
    notice: 'not a determination of law',
  },
  {
    tool: 'swiss_basel_dog_areas',
    args: { latitude: 47.55, longitude: 7.59 },
    body: '{"results":[]}',
    credit: 'Geodaten Kanton Basel-Stadt, Kantonales Veterinäramt, Hundesignalisation',
    notice: 'Published signage only',
  },
  {
    tool: 'swiss_food_product',
    args: { ...recorded.swiss_food_product.args, include_allergens: true },
    body: recorded.swiss_food_product.body,
    credit: 'https://world.openfoodfacts.org/product/7613035974685',
    notice: 'Check the packaging for allergens',
  },
  {
    tool: 'swiss_health_financing',
    args: { year: 2022, funding_source: 'cantons' },
    body: 'Q,F,UNIT,FREQ,TIME_PERIOD,OBS_VALUE,MULT,OBS_STATUS\nQ_2,F_1,CHF,A,2022,15551.972,6,A',
    credit: 'DF_COU_HEALTH_FINANCING',
    notice: 'Published national aggregates only',
  },
  {
    tool: 'swiss_municipality_lookup',
    args: { bfs_code: '0261', date: '2025-01-02' },
    body: 'HistoricalCode,BfsCode,ValidFrom,ValidTo,Level,Parent,Name,ShortName\n303,261,01.01.1934,,3,101,Zürich,Zürich',
    credit: 'Federal Statistical Office (FSO), Swiss official commune’s historicized list',
  },
];

it.each(cases)(
  'preserves the provider credit for $tool in both directories',
  async ({ tool, args, body, credit, notice }) => {
    vi.useFakeTimers({ now: new Date(downloaded), toFake: ['Date'] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const fetcher = async () => new Response(body);
    const base = new URL('https://test.example/mcp/full');
    const full = await connectHttp(base, { profile: 'full', fetcher });
    const original = (await call(full, tool, args)).structuredContent;
    expect(original?.attribution).toContain(credit);
    for (const profile of ['plugin', 'claude'] as const) {
      const url = new URL(profile === 'plugin' ? 'openai' : 'claude', base);
      const client = await connectHttp(url, { profile, fetcher });
      const result = await call(client, tool, args);
      expect(result.structuredContent).toEqual({
        ...original,
        attribution: expect.stringContaining(original?.attribution ?? credit),
      });
      if (notice) expect(result.structuredContent?.attribution).toContain(notice);
      expect(JSON.parse(result.content[0]?.text ?? 'null')).toEqual(result.structuredContent);
    }
  },
);
