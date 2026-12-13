import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { locales, localeParam } from '@/i18n/locales';
import { messages } from '@/i18n/messages';
import { counts, fullTools, localize, tools } from '@/lib/facts';
import { sources } from '@/mcp/catalog';
import { actions } from '@/mcp/sources';

// Add an action to an existing source without changing the curated Lite profile.
vi.mock(import('@/mcp/sources/official-data'), async (original) => {
  const { officialData } = await original();
  const fedlex = officialData.fedlex;
  return {
    officialData: {
      ...officialData,
      fedlex: { ...fedlex, sample: { ...fedlex.act, tool: 'swiss_sample' } },
    },
  };
});

it('counts a new action on Full without adding a Lite tool or a source', () => {
  expect(fullTools.map((t) => t.name)).toContain('swiss_sample');
  expect(tools.map((t) => t.name)).not.toContain('swiss_sample');
  expect(counts.actions).toBe(actions.length);
  expect(counts.sources).toBe(sources.length);
  expect(counts.live).toBe(sources.filter((s) => s.status === 'live').length);
});

it.each(locales)('uses the registry totals in %s rather than a snapshot', (locale) => {
  const guide = readFileSync(`src/content/docs/${localeParam(locale) ?? ''}/endpoints.md`, 'utf8');
  for (const key of Object.keys(counts)) expect(guide).toContain(`{${key}}`);
  expect(localize(messages[locale]).actionsMore).toContain(String(actions.length));
});
