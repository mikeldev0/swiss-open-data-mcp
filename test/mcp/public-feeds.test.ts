import { expect, it } from 'vitest';
import { weekStart, coversDay } from '@/mcp/sources/smard';
import { cacheSeconds } from '@/mcp/provider-policy';
import { ProviderHttpError, transientReadError } from '@/mcp/http';

it.each([
  ['2026-03-29', '2026-03-22T23:00Z', 92],
  ['2026-10-25', '2026-10-18T22:00Z', 100],
  ['2027-01-01', '2026-12-27T23:00Z', 96],
] as const)('checks the Swiss week and quarter hours on %s', (day, monday, size) => {
  const start = weekStart(day);
  expect(start).toBe(Date.parse(monday));
  const offset = (new Date(day).getUTCDay() + 6) % 7;
  const unix_seconds = Array.from(
    { length: size },
    (_, i) => start / 1000 + offset * 86400 + i * 900,
  );
  const price = unix_seconds.map(() => 0);
  expect(coversDay({ unix_seconds, price }, day)).toBe(true);
  expect(coversDay({ unix_seconds: unix_seconds.slice(1), price: price.slice(1) }, day)).toBe(
    false,
  );
  expect(coversDay({ unix_seconds, price: [] }, day)).toBe(false);
});
it('respects origin cache restrictions and elapsed age', () => {
  expect(
    cacheSeconds(new Headers({ 'Cache-Control': 'public, max-age=100', Age: '20' }), 300),
  ).toBe(80);
  expect(cacheSeconds(new Headers({ 'Cache-Control': 'no-store' }), 300)).toBe(0);
  expect(cacheSeconds(new Headers({ Age: '301' }), 300)).toBe(0);
});
it('limits recovery to transient failures', () => {
  expect(transientReadError(new ProviderHttpError(503))).toBe(true);
  for (const code of [403, 404, 429])
    expect(transientReadError(new ProviderHttpError(code))).toBe(false);
  expect(transientReadError(new SyntaxError())).toBe(false);
});
