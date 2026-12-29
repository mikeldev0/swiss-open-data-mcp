import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, it } from 'vitest';
import Demo from '@/components/Demo.astro';
import { messages } from '@/i18n/messages';
const container = await AstroContainer.create();
const html = await container.renderToString(Demo, { props: { text: messages.en, locale: 'en' } });
it('serves every recorded example, with the controls hidden, without JavaScript', () => {
  expect(html).toMatch(/class="prompts" hidden/);
  expect(html).not.toMatch(/<article class="turn"[^>]*hidden/);
});
