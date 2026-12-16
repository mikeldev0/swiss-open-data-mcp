import { invalid, object, readExample } from '@/lib/mcp-example';
export { DemoRateLimitError } from '@/lib/mcp-example';
import { commute, money, waste } from '@/lib/demo';

const demos = { commute, waste, money };
export type DemoKey = keyof typeof demos;

type CommuteRow = {
  departs: string;
  arrives: string;
  train: string;
  platform: string | null;
  delay: number | null;
};
type WasteRow = { date: string; waste: string[] };
type MoneyRow = { month: string; chf: string; per: string };
export type DemoResult =
  | { kind: 'commute'; rows: CommuteRow[] }
  | { kind: 'waste'; rows: WasteRow[] }
  | { kind: 'money'; rows: MoneyRow[] };

function label(value: unknown): string {
  if (typeof value !== 'string' || value.length > 100 || !value.trim()) {
    invalid();
  }
  return value;
}

function day(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) invalid();
  const time = new Date(value);
  if (!Number.isFinite(time.getTime()) || time.toISOString().slice(0, 10) !== value) invalid();
  return value;
}

function timestamp(value: unknown): string {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:?\d{2})$/.test(value) ||
    !Number.isFinite(Date.parse(value))
  ) {
    invalid();
  }
  day(value.slice(0, 10));
  return value;
}

function commuteRow(value: unknown): CommuteRow {
  const { from, to, products } = object(value);
  const { departure, platform, delay } = object(from);
  if (!Array.isArray(products) || !products.length || products.length > 6) invalid();
  if (delay != null && (typeof delay !== 'number' || !Number.isFinite(delay))) invalid();
  return {
    departs: timestamp(departure),
    arrives: timestamp(object(to).arrival),
    train: products.map(label).join(' · '),
    platform: platform == null || platform === '' ? null : label(platform),
    delay: delay ?? null,
  };
}

function wasteRows(values: unknown[]): WasteRow[] {
  const dates = new Map<string, Set<string>>();
  for (const value of values) {
    const { date, waste: kind } = object(value);
    const dateKey = day(date);
    if (typeof kind !== 'string' || !/^[a-z][a-z_]{0,34}$/.test(kind)) invalid();
    const kinds = dates.get(dateKey) ?? new Set<string>();
    kinds.add(kind);
    dates.set(dateKey, kinds);
  }
  return [...dates]
    .toSorted(([a], [b]) => a.localeCompare(b))
    .slice(0, waste.rows.length)
    .map(([date, kinds]) => ({ date, waste: [...kinds] }));
}

function moneyRow(value: unknown): MoneyRow {
  const { month, chf, per } = object(value);
  if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) invalid();
  if (typeof chf !== 'number' || !Number.isFinite(chf) || chf <= 0) invalid();
  // SNB sends rates as JSON numbers, per 1 or 100 units; do not round or assume per 1.
  if (per !== 1 && per !== 100) invalid();
  return { month, chf: String(chf), per: `EUR ${per}` };
}

function project(key: DemoKey, data: unknown[]): DemoResult {
  switch (key) {
    case 'commute':
      return { kind: key, rows: data.map(commuteRow).slice(0, commute.rows.length) };
    case 'waste':
      return { kind: key, rows: wasteRows(data) };
    case 'money':
      return { kind: key, rows: data.map(moneyRow).slice(-1) };
  }
}

/** One read-only tool call, with the recorded scenarios as fixed inputs. Never called on import. */
export async function queryDemo(key: DemoKey, fetcher: typeof fetch = fetch): Promise<DemoResult> {
  const { tool, input } = demos[key];
  const { data } = await readExample(
    { profile: 'full', params: { name: tool, arguments: input } },
    fetcher,
  );
  if (!Array.isArray(data)) invalid();
  return project(key, data);
}
