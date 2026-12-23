import { expect, it, vi } from 'vitest';
import { locales, languageTags } from '@/i18n/locales';
import { actionBody, actionDocs } from '@/lib/docs';

// Change the limit only in this test: both the schema and every generated page should follow.
vi.mock('@/constants/providers', async (original) => ({
  ...(await original<typeof import('@/constants/providers')>()),
  trailMaxSpanDegrees: 0.75,
}));

it('documents the area that a trail query actually accepts in every language', () => {
  const trails = actionDocs.find((action) => action.tool === 'swiss_trail_closures')!;
  expect(trails.input.safeParse({ bbox: [7, 46, 7.75, 46.75] }).success).toBe(true);
  for (const bbox of [
    [7, 46, 7.76, 46.75],
    [7, 46, 7.75, 46.76],
  ]) {
    expect(trails.input.safeParse({ bbox }).success).toBe(false);
  }
  for (const locale of locales) {
    expect(actionBody(trails, locale)).toContain(`${(0.75).toLocaleString(languageTags[locale])}°`);
  }
});
