import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, it } from 'vitest';
import DocsActionCatalog from '@/components/DocsActionCatalog.astro';
import { actionPurposes } from '@/i18n/reference';
import { locales } from '@/i18n/locales';
import { catalogGroups } from '@/lib/docs';

const container = await AstroContainer.create();

it.each(locales)('renders one localized destination per catalogue action (%s)', async (locale) => {
  const groups = catalogGroups(locale);
  const headings = groups.map(({ label }, index) => ({
    depth: 2,
    slug: `section-${index}`,
    text: label,
  }));
  const html = await container.renderToString(DocsActionCatalog, { props: { locale, headings } });
  for (const { rows } of groups) {
    for (const { tool, href } of rows) {
      expect(html.split(`href="${href}"`)).toHaveLength(2);
      expect(html).toContain(`<code>${tool}</code>`);
      expect(html).toContain(actionPurposes[tool]?.[locale]);
    }
  }
  for (const { slug } of headings) expect(html).toContain(`aria-labelledby="${slug}"`);
});
