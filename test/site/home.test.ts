import { siteUrl } from '../../site.config';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import Home from '../../src/pages/[...locale].astro';
import { languageTags, locales } from '../../src/i18n/locales';

const container = await AstroContainer.create({ astroConfig: { site: siteUrl } });

describe.each(locales)('landing page (%s)', (locale) => {
  it('is fully translated, crawlable and linked to its alternates', async () => {
    const html = await container.renderToString(Home, { props: { locale } });
    expect(html).toContain(`<html lang="${languageTags[locale]}"`);
    expect(html).not.toMatch(/\{(tools|fullTools|actions|live|sources)\}/);
    expect(html).not.toMatch(/<(h1|h2|h3|p|dt|dd|li|small|strong)[^>]*><\/\1>/);
    expect(html).toMatch(/<link rel="canonical" href="https:\/\/[^"]+">/);
    expect(html.match(/<link rel="alternate" hreflang=/g)).toHaveLength(locales.length + 1);
    const json = /<script type="application\/ld\+json">(.*?)<\/script>/.exec(html)?.[1] ?? '{}';
    expect(JSON.parse(json)['@graph'][1].mainEntity).toHaveLength(3);
    expect(html).toContain('claude mcp add --transport http --scope user swiss-open-data');
    expect(html).toContain('swiss_zurich_waste_calendar');
  });
});
