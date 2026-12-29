import { expect, it } from 'vitest';
import { locales, languageTags } from '@/i18n/locales';
import { actionBody, actionDocs } from '@/lib/docs';

import { trailMaxSpanDegrees as span } from '@/constants/providers';
it('documents the area that a trail query actually accepts in every language', () => {
  const trails = actionDocs.find((action) => action.tool === 'swiss_trail_closures')!;
  expect(trails.input.safeParse({ bbox: [7, 46, 7 + span, 46 + span] }).success).toBe(true);
  for (const bbox of [
    [7, 46, 7 + span + 0.01, 46 + span],
    [7, 46, 7 + span, 46 + span + 0.01],
  ]) {
    expect(trails.input.safeParse({ bbox }).success).toBe(false);
  }
  for (const locale of locales) {
    expect(actionBody(trails, locale)).toContain(`${span.toLocaleString(languageTags[locale])}°`);
  }
});
