import { describe, expect, it } from 'vitest';
import { recordOptions, recordParams } from '@/mcp/tools/catalog-query';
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
});
