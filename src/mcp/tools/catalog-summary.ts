import { z } from 'zod';
import { InputError } from '@/mcp/http';
import {
  identifier,
  recordParams,
  type Field,
  type recordOptions,
} from '@/mcp/tools/catalog-query';

/** Opendatasoft aggregation and export links, built only from the dataset's own field list. */
export const summaryOptions = z.object({
  group_by: identifier
    .optional()
    .describe(
      'One row per value (a count unless aggregate is set). If total_count is null, page with offset until fewer rows than limit',
    ),
  aggregate: z
    .strictObject({
      function: z.enum(['count', 'sum', 'avg', 'min', 'max']),
      field: identifier.optional().describe('Numeric field; optional for count'),
    })
    .optional(),
  export: z
    .enum(['csv', 'geojson'])
    .optional()
    .describe('Return a download link for the filtered records instead of records'),
});

type Query = z.infer<typeof recordOptions> & z.infer<typeof summaryOptions>;
type Aggregate = NonNullable<Query['aggregate']>;
const numeric = new Set(['int', 'double']);
const geometry = new Set(['geo_point_2d', 'geo_shape']);

/** Field names are only checked when the query names one, so plain reads stay one request. */
export function needsSchema(query: Query): boolean {
  const { fields, filters, sort, group_by, aggregate } = query;
  return Boolean(fields ?? filters ?? sort ?? group_by ?? aggregate ?? query.export === 'geojson');
}

function metric({ function: fn, field }: Aggregate, types: Map<string, string>): string {
  if (field === undefined) {
    if (fn !== 'count') throw new InputError(`${fn} needs a numeric field`);
    return 'count(*) as count';
  }
  const type = types.get(field);
  if (type === undefined) throw new InputError('Unknown dataset field: ' + field);
  if (fn !== 'count' && !numeric.has(type)) throw new InputError(`${fn} needs a numeric field`);
  return `${fn}(${field}) as ${fn}`;
}

/** Grouped rows are sorted by the aggregate unless the caller sorts by the group itself. */
function groupOrder(query: Query, types: Map<string, string>, alias: string) {
  const group = query.group_by;
  if (group !== undefined && !types.has(group))
    throw new InputError('Unknown dataset field: ' + group);
  if (query.sort && query.sort.field !== group)
    throw new InputError('Sort aggregated rows by the group_by field only');
  if (group === undefined) return undefined;
  return query.sort ? `${group} ${query.sort.direction}` : `${alias} desc`;
}

/** Without group_by Opendatasoft repeats the single aggregate row up to the limit, so ask for one. */
export function summaryParams(query: Query, fields: Field[]) {
  if (query.fields) throw new InputError('Use group_by or aggregate instead of fields');
  if (query.export) throw new InputError('Exports contain records, not aggregates');
  const types = new Map(fields.map((f) => [f.name, f.type]));
  const aggregate = query.aggregate ?? { function: 'count' };
  const group = query.group_by;
  return {
    select: [group, metric(aggregate, types)].filter(Boolean).join(','),
    where: recordParams({ filters: query.filters }, fields).where,
    group_by: group,
    order_by: groupOrder(query, types, aggregate.function),
    ...(group === undefined && { limit: 1, offset: undefined }),
  };
}

/**
 * Opendatasoft's total_count only counts the groups on the page. The total is known once a page is
 * not full, unless it is an empty page past the end.
 */
export function groupTotal<Row>(page: { results: Row[] }, limit: number, offset = 0) {
  const rows = page.results.length;
  const last = rows < limit && (rows > 0 || offset === 0);
  return { ...page, total_count: last ? offset + rows : null };
}

export function exportLink(
  endpoint: string,
  format: 'csv' | 'geojson',
  params: Record<string, string | undefined>,
  fields: Field[],
): string {
  if (format === 'geojson' && !fields.some((f) => geometry.has(f.type)))
    throw new InputError('This dataset has no geometry field for GeoJSON');
  const url = new URL(`${endpoint}/exports/${format}`);
  for (const [key, value] of Object.entries(params)) if (value) url.searchParams.set(key, value);
  return url.href;
}
