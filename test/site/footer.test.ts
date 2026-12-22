import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, it, vi } from 'vitest';
import { siteUrl } from '@root/site.config';
import { localePath, locales } from '@/i18n/locales';
import DocsLayout from '@/layouts/DocsLayout.astro';
import { docsPath } from '@/lib/docs';

vi.mock('astro:content', () => ({ getCollection: async () => [] }));

const container = await AstroContainer.create({ astroConfig: { site: siteUrl } });

it.each(locales)('renders one localized footer outside the docs content (%s)', async (locale) => {
  for (const slug of ['endpoints', 'actions/swiss_elevation']) {
    const html = await container.renderToString(DocsLayout, {
      props: {
        title: slug === 'endpoints' ? 'MCP endpoints' : 'swiss_elevation',
        locale,
        slug,
        description: 'Docs',
        path: docsPath(slug, locale),
        headings: [],
      },
      slots: { default: '<article>Documentation</article>' },
    });
    const footer = /<\/main>[\s\S]*?(<footer class="bottom"[^>]*>[\s\S]*?<\/footer>)/.exec(
      html,
    )?.[1];
    expect(html.match(/<footer class="bottom"/g)).toHaveLength(1);
    expect(footer).toContain(`href="${localePath(locale, '/#install')}"`);
    expect(footer).toContain(`href="${docsPath('endpoints', locale)}"`);
    expect(footer).toContain(`href="${docsPath('privacy', locale)}"`);
  }
});
