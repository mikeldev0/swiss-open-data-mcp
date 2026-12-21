import cloudflare from '@astrojs/cloudflare';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import { siteUrl } from './site.config';
import { defaultLocale, languageTags, locales } from './src/i18n/locales';

export default defineConfig({
  site: siteUrl,
  // No sessions are used; this keeps the adapter from provisioning a KV namespace.
  session: false,
  // The site uses no astro:assets images, so skip the image runtime in the Worker.
  adapter: cloudflare({ imageService: 'passthrough' }),
  i18n: {
    locales: [...locales],
    defaultLocale,
    routing: { prefixDefaultLocale: false },
  },
  // Both themes as CSS variables; src/styles/docs.css picks one with the page's colour scheme.
  markdown: {
    shikiConfig: { themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false },
  },
  integrations: [
    sitemap({
      filter: (page) => !page.endsWith('/not-found/'),
      i18n: { defaultLocale, locales: languageTags },
    }),
  ],
});
