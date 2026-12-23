import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, it, vi } from 'vitest';
import { siteUrl } from '@root/site.config';
import { locales, type Locale } from '@/i18n/locales';
import { actionPurposes } from '@/i18n/reference';
import { actionPath } from '@/lib/docs';
import DocPage from '@/pages/[...locale]/docs/[...slug].astro';

// The body is unrelated to navigation; render the real page, pager and header around it.
vi.mock('astro:content', () => ({
  getCollection: async () => [],
  render: async () => ({ Content: 'p', headings: [] }),
}));

const container = await AstroContainer.create({ astroConfig: { site: siteUrl } });
const entry = (tool: string, locale: Locale) => ({
  data: { title: tool, slug: `actions/${tool}`, locale, section: 'Maps', description: '' },
  body: '',
});

it.each(locales)(
  'names the previous and next actions like their destination headings (%s)',
  async (locale) => {
    const previous = 'swiss_place_names';
    const next = 'swiss_map_layer_at_point';
    const page = await container.renderToString(DocPage, {
      props: {
        entry: entry('swiss_trail_closures', locale),
        previous: entry(previous, locale),
        next: entry(next, locale),
      },
    });
    for (const [direction, tool] of [
      ['prev', previous],
      ['next', next],
    ] as const) {
      const link = page.match(new RegExp(`<a ([^>]*rel="${direction}"[^>]*)>([\\s\\S]*?)</a>`));
      const label = actionPurposes[tool]?.[locale];
      expect(link?.[1]).toContain(`href="${actionPath(tool, locale)}"`);
      expect(link?.[2]).toContain(label);
      expect(link?.[2]).not.toContain(tool);
      const destination = await container.renderToString(DocPage, {
        props: { entry: entry(tool, locale) },
      });
      expect(destination.match(/<h1>([\s\S]*?)<\/h1>/)?.[1]?.trim()).toBe(label);
    }
  },
);
