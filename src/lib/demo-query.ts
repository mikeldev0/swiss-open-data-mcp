import { readBoundedBody } from '@/mcp/http';
import { endpointPath } from '@/mcp/names';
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

export class DemoRateLimitError extends Error {
  constructor() {
    super('Demo request rate limited');
    this.name = 'DemoRateLimitError';
  }
}

function invalid(): never {
  throw new Error('Invalid demo response');
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid();
  return value as Record<string, unknown>;
}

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

function unpack(message: unknown): unknown[] {
  const rpc = object(message);
  if (rpc.jsonrpc !== '2.0' || rpc.id !== 1 || 'error' in rpc) invalid();
  const result = object(rpc.result);
  if ('isError' in result && result.isError !== false) invalid();
  const { data } = object(result.structuredContent);
  if (!Array.isArray(data)) invalid();
  return data;
}

/** One read-only tool call, with the recorded scenarios as fixed inputs. Never called on import. */
export async function queryDemo(key: DemoKey, fetcher: typeof fetch = fetch): Promise<DemoResult> {
  const { tool, input } = demos[key];
  const response = await fetcher(endpointPath.full, {
    method: 'POST',
    mode: 'same-origin',
    credentials: 'same-origin',
    redirect: 'error',
    cache: 'no-store',
    // Trains can take three 6 s provider attempts plus 600 ms of backoff.
    signal: AbortSignal.timeout(key === 'commute' ? 20_000 : 8000),
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': '2025-11-25',
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: tool, arguments: input },
    }),
  });
  if (response.status === 429) throw new DemoRateLimitError();
  if (!response.ok) throw new Error('Demo request failed');
  const reader = response.body?.getReader();
  if (!reader) invalid();
  const body = await readBoundedBody(reader, 100_000);
  if (body === null) invalid();
  const data = unpack(JSON.parse(body) as unknown);
  return project(key, data);
}
