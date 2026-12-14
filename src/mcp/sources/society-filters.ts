import { z } from 'zod';
import { InputError } from '@/mcp/http';
import { isoDate } from '@/mcp/schema';

export const pageOffset = z.number().int().min(0).max(1000).optional();
export const dateRange = { start: isoDate.optional(), end: isoDate.optional() };

export function checkRange(start?: string, end?: string, maxDays?: number) {
  if (!start || !end) return;
  const tooLong =
    maxDays !== undefined && (Date.parse(end) - Date.parse(start)) / 86_400_000 >= maxDays;
  if (start > end || tooLong) throw new InputError('Invalid or excessively long date range.');
}
