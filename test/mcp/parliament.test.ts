import { expect, it, onTestFinished, vi } from 'vitest';
import { call, connect } from '@test/helpers';

const business = {
  ID: 20190050,
  BusinessShortNumber: '19.050',
  Title: 'Stabilisierung der AHV (AHV 21)',
  BusinessTypeName: 'Geschäft des Bundesrates',
  BusinessStatusText: 'Erledigt',
  SubmissionDate: '/Date(1566950400000)/',
};

it.each(['full', 'lite'] as const)(
  'credits the source and records download time without changing the array on %s',
  async (profile) => {
    const downloaded = '2026-12-16T03:04:05.000Z';
    vi.useFakeTimers({ now: new Date('2026-12-16T03:00:00.000Z'), toFake: ['Date'] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const client = await connect(async () => {
      vi.setSystemTime(new Date(downloaded));
      return Response.json({
        d: {
          results: profile === 'full' ? [business] : [],
          __count: profile === 'full' ? '1' : '0',
        },
      });
    }, profile);
    const params = { business_number: '19.050', language: 'DE', limit: 1 };
    const result =
      profile === 'full'
        ? await call(client, 'swiss_parliament_search', params)
        : await call(client, 'swiss_query_source', {
            source: 'parliament',
            operation: 'search_business',
            params,
          });

    expect(result.structuredContent).toEqual({
      source:
        'https://www.parlament.ch/de/%C3%BCber-das-parlament/fakten-und-zahlen/open-data-web-services',
      attribution: `Parlamentsdienste der Bundesversammlung, Bern. Downloaded at ${downloaded} (UTC). Independent extract, not an official publication.`,
      coverage: 'Federal Parliament',
      freshness: 'published',
      data: {
        total_matching_records: profile === 'full' ? 1 : 0,
        returned: profile === 'full' ? 1 : 0,
        business:
          profile === 'full'
            ? [
                {
                  number: '19.050',
                  title: 'Stabilisierung der AHV (AHV 21)',
                  type: 'Geschäft des Bundesrates',
                  status: 'Erledigt',
                  submitted: '2019-08-28',
                  link: 'https://www.parlament.ch/de/ratsbetrieb/suche-curia-vista/geschaeft?AffairId=20190050',
                },
              ]
            : [],
      },
    });
    expect(JSON.parse(result.content[0]?.text ?? 'null')).toEqual(result.structuredContent);
  },
);

it.each([
  { name: 'bare array', d: [business], total: null, returned: 1 },
  { name: 'missing count', d: { results: [business] }, total: null, returned: 1 },
  { name: 'empty count', d: { results: [business], __count: '' }, total: null, returned: 1 },
  { name: 'numeric count', d: { results: [business], __count: 21 }, total: 21, returned: 1 },
  { name: 'numeric zero', d: { results: [], __count: 0 }, total: 0, returned: 0 },
])('keeps the OData total separate from one page with $name', async ({ d, total, returned }) => {
  const client = await connect(async () => Response.json({ d }), 'full');
  const result = await call(client, 'swiss_parliament_search', {
    query: 'AHV',
    offset: 20,
    limit: 1,
  });
  expect(result.structuredContent?.data).toMatchObject({
    total_matching_records: total,
    returned,
  });
});

it('links to the page in the requested language and decodes entities in titles', async () => {
  const entry = { ...business, Title: 'Objectifs&nbsp;2030 &amp; climat' };
  const client = await connect(async () => Response.json({ d: [entry] }), 'full');
  const result = await call(client, 'swiss_parliament_search', { query: 'climat', language: 'FR' });
  expect(result.structuredContent?.data).toMatchObject({
    business: [
      {
        title: 'Objectifs 2030 & climat',
        link: 'https://www.parlament.ch/fr/ratsbetrieb/suche-curia-vista/geschaeft?AffairId=20190050',
      },
    ],
  });
});
