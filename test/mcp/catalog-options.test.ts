import { describe, expect, it } from 'vitest';
import { recordOptions, recordParams } from '@/mcp/tools/catalog-query';
import { connect, call } from '@test/helpers';

describe('catalogue parameters', () => {
  it('only emits validated field names and typed comparisons from the dataset schema', () => {
    const fields = [
      { name: 'year', type: 'int' },
      { name: 'label', type: 'text' },
    ];
    const query = recordOptions.parse({
      fields: ['label'],
      sort: { field: 'year', direction: 'desc' },
      filters: [{ field: 'year', op: 'gte', value: 2024 }],
    });
    expect(recordParams(query, fields)).toEqual({
      select: 'label',
      order_by: 'year desc',
      where: 'year >= 2024',
    });
    expect(() => recordParams({ ...query, fields: ['not_a_field'] }, fields)).toThrow(
      'Unknown dataset field',
    );
    expect(() =>
      recordParams(
        { ...query, filters: [{ field: 'year', op: 'eq', value: '2024 OR true' }] },
        fields,
      ),
    ).toThrow('value type');
    expect(
      recordOptions.safeParse({ sort: { field: 'year desc, password', direction: 'asc' } }).success,
    ).toBe(false);
  });
  it.each(['swiss', 'basel'])(
    'keeps the page count separate from an unknown %s total',
    async (portal) => {
      const client = await connect(
        async () =>
          Response.json(
            portal === 'swiss'
              ? { success: true, result: { results: [{ name: 'example' }] } }
              : { results: [{ dataset_id: 'example', has_records: true }] },
          ),
        'full',
      );
      const result = await call(client, 'swiss_catalog_search', {
        portal,
        query: 'example',
        limit: 1,
        offset: 20,
      });
      expect(result.structuredContent?.data).toMatchObject({
        total_matching_records: null,
        returned: 1,
      });
    },
  );
  it('sends CKAN pagination and literal facets, and cites the package metadata', async () => {
    let upstream: URL | undefined;
    const client = await connect(async (url) => {
      upstream = new URL(String(url));
      return Response.json({
        success: true,
        result: {
          count: 42,
          results: [
            { name: 'example', title: 'Example' },
            { name: 'invalid id', title: 'No links' },
          ],
        },
      });
    }, 'full');
    const result = await call(client, 'swiss_catalog_search', {
      portal: 'swiss',
      query: 'test:*',
      organization: 'sbb',
      tag: 'open data',
      offset: 5,
    });
    expect(upstream?.searchParams.get('start')).toBe('5');
    expect(upstream?.searchParams.get('fq')).toBe('organization:"sbb" AND tags:"open data"');
    expect(upstream?.searchParams.get('q')).toBe('"test:*"');
    expect(result.structuredContent?.data).toEqual({
      total_matching_records: 42,
      returned: 2,
      datasets: [
        {
          id: 'example',
          title: 'Example',
          link: 'https://opendata.swiss/dataset/example',
          metadata_link: 'https://opendata.swiss/api/3/action/package_show?id=example',
        },
        { id: 'invalid id', title: 'No links' },
      ],
    });
  });
});
