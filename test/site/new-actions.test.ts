import { expect, it } from 'vitest';
import { release, remainingMs } from '@/lib/new-actions';
import { actions } from '@/mcp/sources';

it('announces only catalogue actions with a UTC release time', () => {
  expect(release.startedAt).toMatch(/Z$/);
  expect(Number.isFinite(Date.parse(release.startedAt))).toBe(true);
  for (const tool of release.tools)
    expect(actions.some((action) => action.tool === tool)).toBe(true);
});

it('closes the whole batch exactly seven days after launch, even over a clock change', () => {
  const start = '2026-03-26T23:59:59Z';
  const remaining = (date: string) => remainingMs(start, Date.parse(date));
  expect(remaining('2026-03-26T23:59:58Z')).toBe(0);
  expect(remaining(start)).toBe(7 * 24 * 60 * 60 * 1000);
  expect(remaining('2026-04-02T23:59:58Z')).toBe(1000);
  expect(remaining('2026-04-02T23:59:59Z')).toBe(0);
});
