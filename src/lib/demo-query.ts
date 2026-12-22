import { isJsonArray, type JsonValue } from '@/lib/json';
import { invalid, object, readExample } from '@/lib/mcp-example';
export { DemoRateLimitError } from '@/lib/mcp-example';
import { commute, hike, money, parking, votes, waste } from '@/lib/demo';
import type { Freshness } from '@/mcp/sources/operation';

const demos = { commute, parking, hike, waste, votes, money };
export type DemoKey = keyof typeof demos;

export type DemoResult = ReturnType<typeof project> & {
  provenance: {
    freshness: Freshness | null;
    staleReason: string | null;
    fetchedAt: string | null;
  };
};

type ParkingReading = Pick<ReturnType<typeof parkingRow>, 'stale' | 'publishedAt'>;

export function parkingFreshness({ stale, publishedAt }: ParkingReading, now = Date.now()) {
  if (stale) return 'stale';
  return stale === false && publishedAt && Date.parse(publishedAt) <= now ? 'live' : 'unverified';
}

/** One freshness for the car parks on screen, which can each be in a different state. */
function selectionFreshness(
  rows: readonly ParkingReading[],
  reported: Exclude<DemoResult['provenance']['freshness'], null> | 'unverified',
  now: number,
) {
  const states = new Set(rows.map((row) => parkingFreshness(row, now)));
  if (states.size === 1 && states.has('stale')) return 'stale';
  if (reported !== 'live') return reported;
  if (!states.has('live')) return 'unverified';
  return states.size === 1 ? 'live' : 'mixed';
}

/** The freshness of what the visitor can see, not of records outside the selection. */
export function demoFreshness(result: DemoResult, now = Date.now()) {
  const { freshness, staleReason } = result.provenance;
  if (staleReason) return 'stale';
  if (!result.rows.length) return 'unverified';
  const reported = freshness ?? 'unverified';
  return result.kind === 'parking' ? selectionFreshness(result.rows, reported, now) : reported;
}

function label(value: JsonValue | undefined): string {
  if (typeof value !== 'string' || value.length > 100 || !value.trim()) {
    invalid();
  }
  return value;
}

function day(value: JsonValue | undefined): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !validDay(value))
    invalid();
  return value;
}

function validDay(value: string): boolean {
  const time = new Date(value);
  return Number.isFinite(time.getTime()) && time.toISOString().slice(0, 10) === value;
}

function readTimestamp(value: JsonValue | undefined): string | null {
  return typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:?\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    validDay(value.slice(0, 10))
    ? value
    : null;
}

function timestamp(value: JsonValue | undefined): string {
  return readTimestamp(value) ?? invalid();
}

function commuteRow(value: JsonValue | undefined) {
  const { from, to, products } = object(value);
  const { departure, platform, delay } = object(from);
  if (!isJsonArray(products) || !products.length || products.length > 6) invalid();
  if (delay != null && (typeof delay !== 'number' || !Number.isFinite(delay))) invalid();
  return {
    departs: timestamp(departure),
    arrives: timestamp(object(to).arrival),
    train: products.map(label).join(' · '),
    platform: platform == null || platform === '' ? null : label(platform),
    delay: delay ?? null,
  };
}

function wasteRows(values: readonly JsonValue[]) {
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

function moneyRow(value: JsonValue | undefined) {
  const { month, chf, per } = object(value);
  if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) invalid();
  if (typeof chf !== 'number' || !Number.isFinite(chf) || chf <= 0) invalid();
  // SNB sends rates as JSON numbers, per 1 or 100 units; do not round or assume per 1.
  if (per !== 1 && per !== 100) invalid();
  return { month, chf: String(chf), per: `EUR ${per}` };
}

function amount(value: JsonValue | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) invalid();
  return value;
}

function parkingRow(value: JsonValue | undefined) {
  const { name, free, total, stale, published_utc } = object(value);
  // A car park can report its free spaces without its size, or neither.
  return {
    name: label(name),
    free: free == null ? null : amount(free),
    total: total == null ? null : amount(total),
    stale: typeof stale === 'boolean' ? stale : null,
    publishedAt: readTimestamp(published_utc),
  };
}

function profile(value: JsonValue | undefined) {
  const { distance_m, ascent_m, descent_m, points } = object(value);
  if (!isJsonArray(points) || points.length < 2 || points.length > 50) invalid();
  return {
    distance: amount(distance_m),
    ascent: amount(ascent_m),
    descent: amount(descent_m),
    points: points.map((point): [number, number] => {
      const { distance_m: along, elevation_m } = object(point);
      return [amount(along), amount(elevation_m)];
    }),
  };
}

function voteRow(value: JsonValue | undefined) {
  const { id, accepted, national } = object(value);
  const { yes_percent } = object(national);
  if (typeof accepted !== 'boolean') invalid();
  const yes = amount(yes_percent);
  if (yes > 100) invalid();
  return { id: amount(id), yes, accepted };
}

function list(value: JsonValue | undefined): readonly JsonValue[] {
  if (!isJsonArray(value)) invalid();
  return value;
}

function project(key: DemoKey, data: JsonValue | undefined) {
  switch (key) {
    case 'parking':
      return { kind: key, rows: list(object(data).car_parks).map(parkingRow) } as const;
    case 'hike':
      return { kind: key, rows: [profile(data)] } as const;
    case 'votes':
      return { kind: key, rows: list(object(data).proposals).map(voteRow) } as const;
    case 'commute':
      return { kind: key, rows: list(data).map(commuteRow).slice(0, commute.rows.length) } as const;
    case 'waste':
      return { kind: key, rows: wasteRows(list(data)) } as const;
    case 'money':
      return { kind: key, rows: list(data).map(moneyRow).slice(-1) } as const;
  }
}

function provenance({
  freshness,
  stale_reason,
  fetched_at,
}: ReturnType<typeof object>): DemoResult['provenance'] {
  return {
    freshness:
      freshness === 'live' || freshness === 'published' || freshness === 'estimated'
        ? freshness
        : null,
    staleReason: typeof stale_reason === 'string' ? stale_reason.trim() || null : null,
    fetchedAt: readTimestamp(fetched_at),
  };
}

/** One read-only tool call, with the recorded scenarios as fixed inputs. Never called on import. */
export async function queryDemo(key: DemoKey, fetcher: typeof fetch = fetch): Promise<DemoResult> {
  const { tool, input } = demos[key];
  const result = await readExample(
    { profile: 'full', params: { name: tool, arguments: input } },
    fetcher,
  );
  return { ...project(key, result.data), provenance: provenance(result) };
}
