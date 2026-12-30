import { chatgptListing, claudeListing, municipalListings, siteUrl } from '@root/site.config';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import { actionPath, docsPath } from '@/lib/docs';
import { messages } from '@/i18n/messages';
import Home from '@/pages/[...locale].astro';
import { languageTags, localePath, locales, ogLocales } from '@/i18n/locales';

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
    const graph = JSON.parse(json)['@graph'];
    expect(graph[0].inLanguage).toBe(languageTags[locale]);
    expect(graph[0].isBasedOn['@id']).toBe(graph[3]['@id']);
    expect(graph[1].mainEntity).toHaveLength(3);
    const privacyAnswer = graph[1].mainEntity[1].acceptedAnswer.text;
    expect(privacyAnswer).toContain('Opendata.ch');
    expect(html).toContain(`<dd>${privacyAnswer}</dd>`);
    expect(graph[2]).toMatchObject({ '@type': 'WebSite', url: `${siteUrl}/` });
    expect(graph[3]).toMatchObject({ '@type': 'SoftwareSourceCode' });
    expect(html).toContain(`property="og:locale" content="${ogLocales[locale]}"`);
    expect(html.match(/property="og:locale:alternate"/g)).toHaveLength(locales.length - 1);
    expect(html).toContain('claude mcp add --transport http --scope user swiss-open-data');
    expect(html).toContain('swiss_zurich_waste_calendar');
    expect(html).toContain(`href="${docsPath('', locale)}"`);
    const listings = /<p class="municipal-listings"[^>]*>[\s\S]*?<\/p>/.exec(html)?.[0];
    for (const url of [...Object.values(municipalListings), claudeListing, chatgptListing])
      expect(listings).toContain(`href="${url}"`);
    const footer = /<footer class="bottom"[^>]*>[\s\S]*?<\/footer>/.exec(html)?.[0];
    expect(html.match(/<footer\b/g)).toHaveLength(1);
    expect(html).toMatch(/<\/main>\s*<footer class="bottom"/);
    expect(footer).toContain(`href="${localePath(locale, '/#install')}"`);
    expect(footer).toContain(`href="${docsPath('endpoints', locale)}"`);
    expect(footer).toContain(messages[locale].footEndpoints);
    expect(footer).toContain(`href="${docsPath('privacy', locale)}"`);
    expect(footer).not.toMatch(/href="\/mcp(?:\/full)?"/);
    expect(html).toContain(`href="${actionPath('swiss_zurich_waste_calendar', locale)}"`);
    expect(html).toContain('data-vt="description" data-vt-tool="swiss_zurich_waste_calendar"');
    expect(html).toContain('swiss_send_feedback');
    const tags = [...html.matchAll(/<span class="tag" data-demo-freshness[^>]*>([^<]*)<\/span>/g)];
    expect(tags.map((tag) => tag[1]?.trim())).toEqual(Array(6).fill(messages[locale].demoRecorded));
    expect(html.match(/data-demo-stamp/g)).toHaveLength(6);
    // The stylesheet colours action tags by their status attribute, not by a class.
    const statuses = html.matchAll(/<span class="tag" data-status="(\w+)" data-vt="freshness"/g);
    expect(new Set(Array.from(statuses, (status) => status[1]))).toContain('live');
    const turns = html.split('<article class="turn">').slice(1);
    expect(turns).toHaveLength(6);
    expect(html.match(/<button type="button" data-turn=/g)).toHaveLength(turns.length);
    expect(turns[0]).toContain('<template data-demo-error>');
    expect(turns[0]).toContain(messages[locale].demoTrainError);
    expect(turns[0]).toContain(`<a href="https://www.sbb.ch/en">${messages[locale].demoSbb}</a>`);
    expect(turns.slice(1).join('')).not.toContain('data-demo-error');
    expect(html).toContain(`<nav aria-label="${messages[locale].navPrimary}">`);
    expect(html.split('<article class="turn">')[0]).toMatch(/data-demo-run.*role="status"/s);
    expect(html).toContain('0.91978');
  });
});
