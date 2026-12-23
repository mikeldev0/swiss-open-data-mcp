import type { demoLabels } from '@/lib/demo';

type Labels = ReturnType<typeof demoLabels>;

/** One line of a bar answer: the build and a refreshed answer draw the same thing. */
export interface Bar {
  label: string;
  /** Filled part from 0 to 100, or null when the source gives no whole to compare with. */
  percent: number | null;
  value: string;
  tone: 'good' | 'plain';
}

interface CarPark {
  name: string;
  free: number | null;
  total: number | null;
}

export function parkingBar({ name, free, total }: CarPark, labels: Labels): Bar {
  return {
    label: name,
    percent: free !== null && total ? Math.min(100, (free / total) * 100) : null,
    value: `${[free ?? '—', total].filter((part) => part !== null).join(' / ')} ${labels.free}`,
    tone: 'good',
  };
}

interface Vote {
  id: number;
  yes: number;
  accepted: boolean;
}

export function voteBars(rows: readonly Vote[], labels: Labels, locale: string): Bar[] {
  const share = new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const names: Readonly<Partial<Record<number, string>>> = labels;
  return rows.map(({ id, yes, accepted }) => ({
    label: names[id] ?? String(id),
    percent: yes,
    value: `${share.format(yes / 100)} · ${accepted ? labels.accepted : labels.rejected}`,
    tone: accepted ? 'good' : 'plain',
  }));
}

export interface Profile {
  distance: number;
  ascent: number;
  descent: number;
  points: readonly (readonly [distance: number, elevation: number])[];
}

/** Round axis steps, about four per axis, for whatever range the data has. */
function step(range: number): number {
  const power = 10 ** Math.floor(Math.log10(range / 4));
  return power * ([1, 2, 2.5, 5, 10].find((factor) => factor * power * 5 >= range) ?? 10);
}

function ticks(from: number, to: number, by: number): number[] {
  return Array.from({ length: Math.round((to - from) / by) + 1 }, (_, i) => from + i * by);
}

/** Positions in percent of the plot, so the drawing, the axes and the cursor share one scale. */
export function plotProfile({ points }: Profile) {
  const heights = points.map(([, elevation]) => elevation);
  const length = points.at(-1)?.[0] || 1;
  const byHeight = step(Math.max(...heights) - Math.min(...heights) || 1);
  const low = Math.floor(Math.min(...heights) / byHeight) * byHeight;
  const high = Math.max(low + byHeight, Math.ceil(Math.max(...heights) / byHeight) * byHeight);
  const x = (along: number) => (along / length) * 100;
  const y = (elevation: number) => ((high - elevation) / (high - low)) * 100;
  const byLength = step(length);
  return {
    points: points.map(([along, elevation]) => ({ x: x(along), y: y(elevation) })),
    elevations: ticks(low, high, byHeight).map((value) => ({ value, at: y(value) })),
    distances: ticks(0, Math.floor(length / byLength) * byLength, byLength).map((value) => ({
      value,
      at: x(value),
    })),
  };
}

export const profileLine = ({ points }: ReturnType<typeof plotProfile>) =>
  points.map(({ x, y }, i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('');

export const profileArea = (line: string) => `${line}V100H0Z`;

const unit = (locale: string, name: 'meter' | 'kilometer', digits: number) =>
  new Intl.NumberFormat(locale, { style: 'unit', unit: name, maximumFractionDigits: digits });
export const metres = (value: number, locale: string) => unit(locale, 'meter', 0).format(value);
export const kilometres = (value: number, locale: string) =>
  unit(locale, 'kilometer', 1).format(value / 1000);

/** What the cursor says about one point; the slope is the one that leads up to it. */
export function profileReading(
  { points }: Profile,
  index: number,
  locale: string,
): [elevation: string, distance: string, slope: string] {
  const [along, elevation] = points[index] ?? [0, 0];
  const [before, from] = points[index - 1] ?? [along, elevation];
  const slope = along > before ? (elevation - from) / (along - before) : 0;
  const percent = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 0,
    signDisplay: 'exceptZero',
  });
  return [metres(elevation, locale), kilometres(along, locale), percent.format(slope)];
}

export function profileFacts(profile: Profile, labels: Labels, locale: string) {
  const ends = [profile.points[0], profile.points.at(-1)].map((p) => metres(p?.[1] ?? 0, locale));
  return {
    ends,
    rows: [
      [labels.climb, `↑ ${metres(profile.ascent, locale)} · ↓ ${metres(profile.descent, locale)}`],
      [labels.distance, kilometres(profile.distance, locale)],
    ] as const,
  };
}

/** Every kind OpenERZ publishes for the demo postcode; an unknown kind keeps its published name. */
export function wasteNames(kinds: readonly string[], labels: Labels): string {
  const words = new Map([
    ['waste', labels.bags],
    ['cardboard', labels.cardboard],
    ['organic', labels.organic],
    ['paper', labels.paper],
    ['mobile', labels.mobile],
    ['special', labels.special],
  ]);
  return kinds.map((kind) => words.get(kind) ?? kind).join(' · ');
}
