import { describe, expect, it, vi } from 'vitest';
import { call, connect, noUpstream } from '@test/helpers';
import recorded from '@test/fixtures/ckan-zurich.json';

const dataset = 'ugz_luftschadstoffmessung_stundenwerte';
const air2026 = '90410203-4b4f-4a65-9015-1fca2792e04d';
const metadataJson = '676dc3f6-6bd6-4308-88e1-35e3ac20fbd7';

/** Answer the recorded Zürich CKAN calls and keep every upstream URL. */
function zurich(seen: URL[]) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    seen.push(url);
    if (url.pathname.endsWith('/package_show')) {
      return url.searchParams.get('id') === dataset
        ? Response.json(recorded.package_show)
        : Response.json({ success: false }, { status: 404 });
    }
    return Response.json(
      url.searchParams.get('limit') === '0' ? recorded.datastore_fields : recorded.datastore_search,
    );
  });
}

describe('Zürich CKAN dataset records', () => {
  it.each(['lite', 'full'] as const)(
    'answers hourly NO2 at Schimmelstrasse from the first DataStore resource on %s',
    async (profile) => {
      const seen: URL[] = [];
      const client = await connect(zurich(seen), profile);
      const res = await call(client, 'swiss_open_dataset_records', {
        portal: 'zurich',
        dataset,
        filters: [
          { field: 'Standort', op: 'eq', value: 'Zch_Schimmelstrasse' },
          { field: 'Parameter', op: 'eq', value: 'NO2' },
        ],
        sort: { field: 'Datum', direction: 'desc' },
        limit: 24,
      });
      expect(res.isError).toBeUndefined();
      const rows = seen.at(-1);
      expect(rows?.hostname).toBe('data.stadt-zuerich.ch');
      expect(rows?.searchParams.get('resource_id')).toBe(air2026);
      expect(rows?.searchParams.get('filters')).toBe(
        '{"Standort":"Zch_Schimmelstrasse","Parameter":"NO2"}',
      );
      expect(rows?.searchParams.get('sort')).toBe('Datum desc');
      expect(rows?.searchParams.get('limit')).toBe('24');
      expect(res.structuredContent).toMatchObject({
        source: `https://data.stadt-zuerich.ch/dataset/${dataset}`,
        data: {
          dataset: {
            id: dataset,
            licence: 'Creative Commons CCZero',
            resources: [
              { id: metadataJson, format: 'JSON', datastore_active: false },
              { id: air2026, format: 'CSV', datastore_active: true },
              { format: 'CSV', datastore_active: true },
            ],
          },
          resource: { id: air2026, name: 'ugz_ogd_air_h1_2026.csv' },
          total_matching_records: 8515,
          returned: 2,
          records: [
            {
              Datum: '2026-12-21T18:00+0100',
              Standort: 'Zch_Schimmelstrasse',
              Parameter: 'NO2',
              Einheit: 'µg/m3',
              Wert: '28.21',
            },
            { Datum: '2026-12-21T17:00+0100', Wert: '31.59' },
          ],
        },
      });
      const data = res.structuredContent?.data as { records: object[]; fields: { id: string }[] };
      expect(data.records[0]).not.toHaveProperty('_id');
      expect(data.fields.map((f) => f.id)).not.toContain('_id');
    },
  );

  it('keeps the returned rows when the DataStore does not report a total', async () => {
    const client = await connect(async (input) =>
      Response.json(
        String(input).includes('/package_show')
          ? recorded.package_show
          : { success: true, result: { records: [{ Wert: '31.59' }] } },
      ),
    );
    const res = await call(client, 'swiss_open_dataset_records', {
      portal: 'zurich',
      dataset,
      limit: 1,
      offset: 20,
    });
    expect(res.structuredContent?.data).toMatchObject({
      total_matching_records: null,
      returned: 1,
      records: [{ Wert: '31.59' }],
    });
  });

  it.each([
    [{ resource: metadataJson }, 'Resource has no DataStore table'],
    [{ resource: '00000000-0000-4000-8000-000000000000' }, 'not part of this dataset'],
    [{ filters: [{ field: 'Wert', op: 'gt', value: '30' }] }, 'only support eq'],
    [{ filters: [{ field: 'Wert', op: 'eq', value: 30 }] }, 'value type for Wert'],
    [
      {
        filters: [
          { field: 'Standort', op: 'eq', value: 'Zch_Schimmelstrasse' },
          { field: 'Standort', op: 'eq', value: 'Zch_Stampfenbachstrasse' },
        ],
      },
      'one filter per field',
    ],
    [{ fields: ['_id'] }, 'Unknown dataset field: _id'],
    [{ dataset: 'missing_dataset' }, 'Unknown Zürich dataset'],
  ])('rejects %o with a clear input error', async (args, message) => {
    const seen: URL[] = [];
    const client = await connect(zurich(seen));
    const res = await call(client, 'swiss_open_dataset_records', {
      portal: 'zurich',
      dataset,
      ...args,
    });
    expect(res.isError).toBe(true);
    expect(res.content[0]?.text).toContain(message);
    expect(
      seen.some(
        (url) =>
          url.searchParams.get('limit') !== '0' && url.pathname.endsWith('/datastore_search'),
      ),
    ).toBe(false);
  });

  it('leaves the resource list out once the caller has chosen a resource', async () => {
    const client = await connect(zurich([]));
    const res = await call(client, 'swiss_open_dataset_records', {
      portal: 'zurich',
      dataset,
      resource: air2026,
    });
    expect(res.structuredContent?.data).toMatchObject({
      dataset: { id: dataset, licence: 'Creative Commons CCZero' },
      resource: { id: air2026 },
    });
    expect(res.structuredContent?.data).not.toHaveProperty('dataset.resources');
  });

  it('returns dataset details without rows when no resource has a DataStore table', async () => {
    const client = await connect(async () =>
      Response.json({
        success: true,
        result: {
          ...recorded.package_show.result,
          resources: [recorded.package_show.result.resources[0]],
        },
      }),
    );
    const res = await call(client, 'swiss_open_dataset_records', { portal: 'zurich', dataset });
    expect(res.structuredContent?.data).toMatchObject({
      dataset: { id: dataset, resources: [{ id: metadataJson, datastore_active: false }] },
      note: 'No DataStore table; use a resource url',
    });
  });

  it('keeps resources to Zürich and Opendatasoft summaries off Zürich before any call', async () => {
    const provider = vi.fn(noUpstream);
    const client = await connect(provider);
    for (const [args, message] of [
      [{ portal: 'basel', dataset: '100031', resource: air2026 }, 'only available on Zürich'],
      [{ portal: 'zurich', dataset, resource: 'not-a-uuid' }, 'resource'],
      [{ portal: 'zurich', dataset, group_by: 'Standort' }, 'only available on Opendatasoft'],
      [
        { portal: 'zurich', dataset, aggregate: { function: 'count' } },
        'only available on Opendatasoft',
      ],
      [{ portal: 'zurich', dataset, export: 'csv' }, 'only available on Opendatasoft'],
    ] as const) {
      const res = await call(client, 'swiss_open_dataset_records', args);
      expect(res.isError).toBe(true);
      expect(res.content[0]?.text).toContain(message);
    }
    expect(provider).not.toHaveBeenCalled();
  });
});
