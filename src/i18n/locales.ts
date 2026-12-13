/** Site languages; astro.config.ts reads them too. English is served at the root. */
export const locales = ['en', 'de', 'fr', 'it', 'rm', 'es'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';

/** The default locale has no URL prefix. */
export const localeParam = (locale: Locale) => (locale === defaultLocale ? undefined : locale);
export const localePath = (locale: Locale, path: string) =>
  locale === defaultLocale ? path : `/${locale}${path}`;

/** BCP 47 tags for hreflang and the sitemap. */
export const languageTags: Record<Locale, string> = {
  en: 'en',
  de: 'de-CH',
  fr: 'fr-CH',
  it: 'it-CH',
  rm: 'rm-CH',
  es: 'es',
};

export const ogLocales: Record<Locale, string> = {
  en: 'en_GB',
  de: 'de_CH',
  fr: 'fr_CH',
  it: 'it_CH',
  rm: 'rm_CH',
  es: 'es_ES',
};
