import { describe, expect, it } from 'vitest';
import { call, connect } from '@test/helpers';

/** Trimmed from data.bs.ch dataset 100088 (Basel car parks), 2026-12-21. */
const carParks = {
  fields: [
    { name: 'title', type: 'text' },
    { name: 'free', type: 'int' },
    { name: 'status', type: 'text' },
    { name: 'geo_point_2d', type: 'geo_point_2d' },
  ],
};
const endpoint = 'https://data.bs.ch/api/explore/v2.1/catalog/datasets/100088';

function provider(records: () => Response) {
  const urls: URL[] = [];
  const fetcher = async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    urls.push(url);
    return url.pathname.endsWith('/records') ? records() : Response.json(carParks);
  };
  return { urls, fetcher };
}

describe('Opendatasoft aggregation and exports', () => {
  it('groups by a dataset field and counts each value, largest first', async () => {
    const grouped = {
      total_count: 3,
      results: [
        { status: 'offen', count: 15 },
        { status: 'zu', count: 1 },
        { status: null, count: 1 },
      ],
    };
    const { urls, fetcher } = provider(() => Response.json(grouped));
    const result = await call(await connect(fetcher), 'swiss_open_dataset_records', {
      portal: 'basel',
      dataset: '100088',
      group_by: 'status',
      limit: 10,
    });
    expect(result.structuredContent?.data).toEqual(grouped);
    const records = urls.at(-1)?.searchParams;
    expect(records?.get('select')).toBe('status,count(*) as count');
    expect(records?.get('group_by')).toBe('status');
    expect(records?.get('order_by')).toBe('count desc');
    expect(records?.get('limit')).toBe('10');
  });

  it.each([
    { rows: 2, offset: 0, total: null },
    { rows: 1, offset: 4, total: 5 },
    { rows: 0, offset: 0, total: 0 },
    { rows: 0, offset: 4, total: null },
  ])(
    'reports $total groups for $rows of 2 rows at offset $offset',
    async ({ rows, offset, total }) => {
      const results = Array.from({ length: rows }, (_, i) => ({ status: String(i), count: 1 }));
      const { fetcher } = provider(() => Response.json({ total_count: rows, results }));
      const result = await call(await connect(fetcher), 'swiss_open_dataset_records', {
        portal: 'basel',
        dataset: '100088',
        group_by: 'status',
        limit: 2,
        offset,
      });
      expect(result.structuredContent?.data).toEqual({ total_count: total, results });
    },
  );

  it('answers an ungrouped aggregate with one row and filtered records', async () => {
    const { urls, fetcher } = provider(() =>
      Response.json({ total_count: 3, results: [{ count: 3 }] }),
    );
    const result = await call(await connect(fetcher), 'swiss_open_dataset_records', {
      portal: 'basel',
      dataset: '100088',
      filters: [{ field: 'free', op: 'eq', value: 0 }],
      aggregate: { function: 'count' },
      offset: 20,
    });
    expect(result.structuredContent?.data).toEqual({ total_count: 3, results: [{ count: 3 }] });
    const records = urls.at(-1)?.searchParams;
    expect(records?.get('where')).toBe('free = 0');
    expect(records?.get('limit')).toBe('1');
    expect(records?.has('offset')).toBe(false);
    expect(records?.has('group_by')).toBe(false);
  });

  it('rejects unknown, non-numeric or mixed aggregations before reading records', async () => {
    const { urls, fetcher } = provider(() => Response.json({}));
    const client = await connect(fetcher);
    const invalid = [
      { group_by: 'district' },
      { aggregate: { function: 'sum', field: 'title' } },
      { aggregate: { function: 'avg' } },
      { group_by: 'status', sort: { field: 'free', direction: 'asc' } },
      { group_by: 'status', fields: ['title'] },
      { group_by: 'status', export: 'csv' },
    ];
    for (const args of invalid) {
      const result = await call(client, 'swiss_open_dataset_records', {
        portal: 'basel',
        dataset: '100088',
        ...args,
      });
      expect(result.isError, JSON.stringify(args)).toBe(true);
    }
    expect(urls.some((url) => url.pathname.endsWith('/records'))).toBe(false);
  });

  it('returns filtered export links without downloading, GeoJSON only with geometry', async () => {
    const { urls, fetcher } = provider(() => Response.json({}));
    const client = await connect(fetcher);
    const geojson = await call(client, 'swiss_open_dataset_records', {
      portal: 'basel',
      dataset: '100088',
      filters: [{ field: 'free', op: 'eq', value: 0 }],
      export: 'geojson',
    });
    expect(geojson.structuredContent).toEqual({
      source: 'https://data.bs.ch/explore/dataset/100088',
      data: { format: 'geojson', link: `${endpoint}/exports/geojson?where=free+%3D+0` },
    });
    const csv = await call(client, 'swiss_open_dataset_records', {
      portal: 'sbb',
      dataset: 'verbunde',
      export: 'csv',
    });
    expect(csv.structuredContent?.data).toEqual({
      format: 'csv',
      link: 'https://data.sbb.ch/api/explore/v2.1/catalog/datasets/verbunde/exports/csv',
    });
    expect(urls.map((url) => url.pathname)).toEqual(['/api/explore/v2.1/catalog/datasets/100088']);

    const flat = await connect(async () => Response.json({ fields: [{ name: 'x', type: 'int' }] }));
    const noGeometry = await call(flat, 'swiss_open_dataset_records', {
      portal: 'thurgau',
      dataset: 'sk-stat-83',
      export: 'geojson',
    });
    expect(noGeometry.content[0]?.text).toContain('no geometry');
  });

  it('reports a provider error on an aggregate', async () => {
    const { fetcher } = provider(() => new Response('', { status: 400 }));
    const result = await call(await connect(fetcher), 'swiss_open_dataset_records', {
      portal: 'basel',
      dataset: '100088',
      group_by: 'status',
      aggregate: { function: 'max', field: 'free' },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe('Provider HTTP 400');
  });
});
