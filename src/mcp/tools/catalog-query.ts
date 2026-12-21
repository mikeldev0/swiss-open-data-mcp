import { z } from 'zod';
import { InputError } from '@/mcp/http';

export const identifier = z.string().regex(/^[A-Za-z_][A-Za-z0-9_]{0,79}$/);
const operators = { eq: '=', lt: '<', lte: '<=', gt: '>', gte: '>=' } as const;
const scalar = z.union([z.string().max(160), z.number(), z.boolean()]);
export const recordOptions = z.object({
  fields: z.array(identifier).min(1).max(16).optional(),
  filters: z
    .array(
      z.strictObject({
        field: identifier,
        op: z.enum(['eq', 'lt', 'lte', 'gt', 'gte']),
        value: scalar,
      }),
    )
    .min(1)
    .max(8)
    .optional(),
  sort: z.strictObject({ field: identifier, direction: z.enum(['asc', 'desc']) }).optional(),
});

export interface Field {
  name: string;
  type: string;
}
function validComparison(
  type: string | undefined,
  op: keyof typeof operators,
  value: z.infer<typeof scalar>,
) {
  switch (type) {
    case 'int':
      return Number.isSafeInteger(value);
    case 'double':
      return typeof value === 'number';
    case 'boolean':
      return op === 'eq' && typeof value === 'boolean';
    case 'date':
      return z.iso.date().safeParse(value).success;
    case 'datetime':
      return z.iso.datetime({ offset: true }).safeParse(value).success;
    case 'text':
    case 'keyword':
      return op === 'eq' && typeof value === 'string';
    default:
      return false;
  }
}
export function recordParams(options: z.infer<typeof recordOptions>, fields: Field[]) {
  const available = new Map(fields.map((f) => [f.name, f.type]));
  function field(name: string) {
    if (!available.has(name)) throw new InputError('Unknown dataset field: ' + name);
    return name;
  }
  const where = options.filters
    ?.map(({ field: name, op, value }) => {
      const key = field(name);
      const type = available.get(name);
      if (!validComparison(type, op, value))
        throw new InputError('Unsupported comparison or value type for ' + name);
      return key + ' ' + operators[op] + ' ' + JSON.stringify(value);
    })
    .join(' AND ');
  return {
    select: options.fields?.map(field).join(','),
    where,
    order_by: options.sort && field(options.sort.field) + ' ' + options.sort.direction,
  };
}
