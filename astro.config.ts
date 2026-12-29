import cloudflare from '@astrojs/cloudflare';
import sitemap from '@astrojs/sitemap';
import { defineConfig, fontProviders } from 'astro/config';
import csp from './scripts/csp';
import { siteUrl } from './site.config';
import { defaultLocale, languageTags, localePath, locales } from './src/i18n/locales';

// The two subsets every family ships, so a page only downloads latin-ext when it needs it.
const latin: [string, ...string[]] = [
  'U+0000-00FF',
  'U+0131',
  'U+0152-0153',
  'U+02BB-02BC',
  'U+02C6',
  'U+02DA',
  'U+02DC',
  'U+0304',
  'U+0308',
  'U+0329',
  'U+2000-206F',
  'U+20AC',
  'U+2122',
  'U+2191',
  'U+2193',
  'U+2212',
  'U+2215',
  'U+FEFF',
  'U+FFFD',
];
const latinExt: [string, ...string[]] = [
  'U+0100-02BA',
  'U+02BD-02C5',
  'U+02C7-02CC',
  'U+02CE-02D7',
  'U+02DD-02FF',
  'U+1D00-1DBF',
  'U+1E00-1E9F',
  'U+1EF2-1EFF',
  'U+2020',
  'U+20A0-20AB',
  'U+20AD-20C4',
  'U+2113',
  'U+2C60-2C7F',
  'U+A720-A7FF',
];

const variant = (file: string, weight: string, unicodeRange: [string, ...string[]]) => ({
  weight,
  style: 'normal' as const,
  src: [`./src/assets/fonts/${file}.woff2`] as [string],
  unicodeRange,
});

// A variable family in src/assets/fonts. Latin comes first: HeadBase preloads the first file.
const variableFont = (family: string, weight: string) => ({
  variants: [
    variant(`${family}-latin`, weight, latin),
    variant(`${family}-latin-ext`, weight, latinExt),
  ] as [ReturnType<typeof variant>, ReturnType<typeof variant>],
});

export default defineConfig({
  site: siteUrl,
  // This old entry point opens a real example without redirecting unrelated missing pages.
  redirects: Object.fromEntries(
    locales.map((locale) => [
      localePath(locale, '/docs/examples'),
      localePath(locale, '/docs/swiss-trains/'),
    ]),
  ),
  // No sessions are used; this keeps the adapter from provisioning a KV namespace.
  session: false,
  // The site uses no astro:assets images, so skip the image runtime in the Worker.
  // Vitest renders in Node. Keep the site settings without booting a development Worker.
  ...(process.env['VITEST']
    ? {}
    : { adapter: cloudflare({ imageService: 'passthrough', inspectorPort: 0 }) }),
  i18n: {
    locales: [...locales],
    defaultLocale,
    routing: { prefixDefaultLocale: false },
  },
  // Both themes as CSS variables; src/styles/docs.css picks one with the page's colour scheme.
  markdown: {
    shikiConfig: { themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false },
  },
  // Each family becomes the CSS variable the styles use, with a metric-adjusted local fallback.
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Hanken Grotesk',
      cssVariable: '--sans',
      fallbacks: ['system-ui', 'sans-serif'],
      options: variableFont('hanken-grotesk', '100 900'),
    },
    {
      provider: fontProviders.local(),
      name: 'JetBrains Mono',
      cssVariable: '--mono',
      fallbacks: ['ui-monospace', 'monospace'],
      options: variableFont('jetbrains-mono', '100 800'),
    },
  ],
  integrations: [
    sitemap({
      i18n: { defaultLocale, locales: languageTags },
    }),
    // Last, so it reads the pages as they ship.
    csp(),
  ],
});
