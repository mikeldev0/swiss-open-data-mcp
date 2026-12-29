import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { siteUrl } from '@root/site.config';
import { locales, localeParam } from '@/i18n/locales';
import { messages } from '@/i18n/messages';
import { guideFacts, readPublicRateLimit } from '@/lib/docs-loader';
import { counts, fullTools, localize, resolveFacts, tools } from '@/lib/facts';
import { sources } from '@/mcp/catalog';
import { actions } from '@/mcp/sources';
import { discoveryLimits } from '@/constants/discovery';
import { coreTools } from '@/mcp/names';

it('counts all actions on Full and only the curated actions on Lite', () => {
  const names = actions.map(({ tool }) => tool);
  expect(fullTools.map(({ name }) => name)).toEqual(expect.arrayContaining(names));
  expect(
    tools
      .map(({ name }) => name)
      .filter((name) => names.includes(name))
      .toSorted(),
  ).toEqual(coreTools.toSorted());
  expect(counts.toolsWithFeedback).toBe(tools.length + 1);
  expect(counts.fullToolsWithFeedback).toBe(fullTools.length + 1);
  expect(counts.actions).toBe(actions.length);
  expect(counts.sources).toBe(sources.length);
  expect(counts.live).toBe(sources.filter((s) => s.status === 'live').length);
});

const rate = await readPublicRateLimit(new URL('../../', import.meta.url));

it.each(locales)('renders the active catalogue, gateway and Worker limits in %s', (locale) => {
  const values = guideFacts(new URL(siteUrl), rate, locale);
  const guide = (slug: string) => {
    const file = `src/content/docs/${localeParam(locale) ?? ''}/${slug}.md`;
    return resolveFacts(readFileSync(file, 'utf8'), values, file);
  };

  expect(localize(messages[locale]).actionsMore).toContain(String(actions.length));
  expect(guide('endpoints')).toContain(String(counts.fullToolsWithFeedback));
  const quota = guide('limits')
    .split('\n')
    .find((line) => line.startsWith('|') && line.includes(String(rate.limit)));
  expect(quota).toContain(String(rate.period));
  const gateway = guide('gateway').replace(/```[\s\S]*?```/g, '');
  for (const limit of Object.values(discoveryLimits))
    expect(gateway).toMatch(new RegExp(`\\b${limit}\\b`));
});

it('rejects unknown guide facts without changing literal JSON Schema patterns', () => {
  const pattern = String.raw`\p{L}\P{Letter}\d{4}`;
  expect(resolveFacts(pattern, {}, 'limits.md')).toBe(pattern);
  expect(() => resolveFacts('{missingLimit}', {}, 'limits.md')).toThrow(/missingLimit.*limits\.md/);
});
