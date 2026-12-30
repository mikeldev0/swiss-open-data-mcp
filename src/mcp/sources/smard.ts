import { swissTimeZone } from '@/constants/swiss';
import { z } from 'zod';
import type { Api } from '@/mcp/http';
import { todayInZurich } from '@/mcp/sources/swiss-date';

const zurich = new Intl.DateTimeFormat('sv-SE', { timeZone: swissTimeZone });
const dayOf = (seconds: number) => zurich.format(seconds * 1000);

// A complete Swiss delivery day has 92, 96 or 100 quarter-hours across clock changes.
export function coversDay(
  { price, unix_seconds: times }: { price: number[]; unix_seconds: number[] },
  day: string,
) {
  const first = times[0];
  const last = times.at(-1);
  if (!first || !last || price.length !== times.length) return false;
  return (
    dayOf(first - 1) !== day &&
    dayOf(first) === day &&
    dayOf(last) === day &&
    dayOf(last + 900) !== day &&
    first % 900 === 0 &&
    times.every((time, index) => time === first + index * 900)
  );
}

// SMARD series 259 is the Swiss bidding zone. Files start at local midnight on Monday.
export function weekStart(day: string) {
  const monday = new Date(day);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const midnight = monday.getTime();
  const summer = midnight - 7200000;
  return zurich.format(summer) === zurich.format(midnight) ? summer : midnight - 3600000;
}

const weekly = z.object({
  series: z.array(z.tuple([z.int().positive(), z.number().nullable()])).max(676),
});

export async function swissDay(api: Api) {
  const day = todayInZurich();
  const start = weekStart(day);
  const url = `https://www.smard.de/app/chart_data/259/DE/259_DE_quarterhour_${start}.json`;
  const { data } = await api(url, {}, 'publication');
  const { series } = weekly.parse(data);
  const rows = series.filter(([ms]) => zurich.format(ms) === day);
  const curve = {
    unit: 'EUR / MWh',
    unix_seconds: rows.map(([ms]) => ms / 1000),
    price: rows.flatMap(([, value]) => (value === null ? [] : [value])),
  };
  if (series[0]?.[0] !== start || todayInZurich() !== day || !coversDay(curve, day))
    throw new Error('Incomplete Swiss delivery day');
  return { curve, day, url };
}
