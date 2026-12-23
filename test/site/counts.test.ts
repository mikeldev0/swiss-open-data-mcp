import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { siteUrl } from '@root/site.config';
import { locales, localeParam } from '@/i18n/locales';
import { messages } from '@/i18n/messages';
import { guideFacts, readPublicRateLimit } from '@/lib/docs-loader';
import { counts, fullTools, localize, resolveFacts, tools } from '@/lib/facts';
import { sources } from '@/mcp/catalog';
import { actions } from '@/mcp/sources';

// Add an action to an existing source without changing the curated Lite profile.
vi.mock(import('@/mcp/sources/official-data'), async (original) => {
  const all = await original();
  const fedlex = all.fedlexOperations;
  return {
    ...all,
    fedlexOperations: { ...fedlex, sample: { ...fedlex.act, tool: 'swiss_sample' } },
  };
});

// Distinct values make prose that copied deployment defaults fail, without changing production.
const searchLimits = vi.hoisted(() => ({
  defaultActionMatches: 7,
  maxActionMatches: 13,
  maxSourceMatches: 17,
}));
vi.mock('@/constants/discovery', () => ({ discoveryLimits: searchLimits }));

it('counts a new action on Full without adding a Lite tool or a source', () => {
  expect(fullTools.map((t) => t.name)).toContain('swiss_sample');
  expect(tools.map((t) => t.name)).not.toContain('swiss_sample');
  expect(counts.actions).toBe(actions.length);
  expect(counts.sources).toBe(sources.length);
  expect(counts.live).toBe(sources.filter((s) => s.status === 'live').length);
});

const rate = await readPublicRateLimit(new URL('../fixtures/docs-site/', import.meta.url));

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
    .find((line) => line.startsWith('|') && line.includes('137'));
  expect(quota).toMatch(/\b10\b/);
  const gateway = guide('gateway').replace(/```[\s\S]*?```/g, '');
  for (const limit of Object.values(searchLimits))
    expect(gateway).toMatch(new RegExp(`\\b${limit}\\b`));
});

it('rejects unknown guide facts without changing literal JSON Schema patterns', () => {
  expect(() => localize({ ...messages.en, actionsMore: '{missingCount}' })).toThrow(
    /missingCount.*actionsMore/,
  );
  const pattern = String.raw`\p{L}\P{Letter}\d{4}`;
  expect(resolveFacts(pattern, {}, 'limits.md')).toBe(pattern);
  expect(() => resolveFacts('{missingLimit}', {}, 'limits.md')).toThrow(/missingLimit.*limits\.md/);
});
