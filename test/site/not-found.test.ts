import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, it } from 'vitest';
import { siteUrl } from '@root/site.config';
import { locales, localePath } from '@/i18n/locales';
import { notFoundText } from '@/i18n/not-found';
import { docsPath } from '@/lib/docs';

import NotFoundPage from '@/pages/404.astro';

const container = await AstroContainer.create({ astroConfig: { site: siteUrl } });

it('carries every language, each with links to its own pages', async () => {
  const html = await container.renderToString(NotFoundPage);
  const parts = html.split(/<template data-locale=/);
  expect(parts).toHaveLength(locales.length);
  for (const [i, locale] of locales.entries()) {
    expect(parts[i]).toContain(notFoundText[locale].title);
    expect(parts[i]).toContain(`class="not-found-home" href="${localePath(locale, '/')}"`);
    expect(parts[i]).toContain(`href="${docsPath('actions', locale)}"`);
    const footer = /<\/main>\s*(<footer class="bottom"[^>]*>[\s\S]*?<\/footer>)/.exec(
      parts[i] ?? '',
    )?.[1];
    expect(parts[i]?.match(/<footer\b/g)).toHaveLength(1);
    expect(footer).toContain(`href="${localePath(locale, '/#install')}"`);
    expect(footer).toContain(`href="${docsPath('endpoints', locale)}"`);
    expect(footer).toContain(`href="${docsPath('privacy', locale)}"`);
  }
});
