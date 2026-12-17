import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import { siteUrl } from '@root/site.config';
import Install from '@/components/Install.astro';
import { locales, localePath } from '@/i18n/locales';
import { messages } from '@/i18n/messages';
import { agents } from '@/lib/agents';

const container = await AstroContainer.create({ astroConfig: { site: siteUrl } });

describe.each(locales)('installer compatibility (%s)', (locale) => {
  it('distinguishes evidence levels and keeps unverified chat apps out of the picker', async () => {
    const text = messages[locale];
    const html = await container.renderToString(Install, { props: { text, locale } });
    expect(html).toContain('id="http-access"');
    expect(html).toContain(text.httpAccessH);
    expect(html).toContain('data-copy="http-prompt"');
    expect(html).toContain(text.copyHttpPrompt);
    expect(html).toContain('id="http-prompt"');
    const listing = 'href="https://claude.ai/directory/connectors/swiss-open-data-mcp"';
    expect(html.split(listing)).toHaveLength(2);
    expect(html.indexOf(listing)).toBeLessThan(html.indexOf('id="agent-claude-code"'));
    expect(html).toContain(text.connectClaude);
    expect(html).toContain(text.compatibilityH);
    for (const section of ['claude', 'chatgpt', 'meta-muse']) {
      expect(html).toContain(`href="${localePath(locale, '/docs/install/')}#${section}"`);
    }
    expect(html).toContain(text.compatibilitySources);
    expect(html).toContain('href="#demo"');
    for (const [id, name] of [
      ['instinct', 'Instinct'],
      ['dots', 'OpenAI Dots'],
      ['claude-duet', 'Claude Duet'],
    ] as const) {
      expect(html).toContain(name);
      expect(html).not.toContain(`id="agent-${id}"`);
      expect(html).not.toContain(`data-agent-prompt="${id}"`);
    }
    expect(html.match(/id="agent-meta-muse"/g)).toHaveLength(1);
    const museGroup = html
      .split(/<div class="picker-group"[^>]*>/)
      .slice(1)
      .find((group) => group.includes('id="agent-meta-muse"'));
    expect(museGroup).toContain(text.groupChat);
    expect(museGroup).toContain('src="/agents/meta-muse.png"');
    for (const agent of agents) {
      const prompt = html
        .split('data-agent="')
        .find(
          (part) => part.startsWith(`${agent.id}"`) && part.includes(`id="prompt-${agent.id}"`),
        );
      expect(prompt).toContain(agent.tested ? text.supportTested : text.supportDocumented);
      expect(prompt).toContain(`href="${agent.docs}"`);
    }
  });
});
