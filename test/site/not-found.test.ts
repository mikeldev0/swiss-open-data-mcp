import { readFile } from 'node:fs/promises';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, it, vi } from 'vitest';
import { siteUrl } from '@root/site.config';
import { locales, localePath } from '@/i18n/locales';
import { notFoundText } from '@/i18n/not-found';
import { docsPath } from '@/lib/docs';
import { foldingMenu } from '@/lib/menu';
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
  }
});

function menuElement(attributes: Record<string, string> = {}) {
  const values = new Map(Object.entries(attributes));
  const dataset: DOMStringMap = {};
  return Object.assign(new EventTarget(), {
    dataset,
    hasAttribute: (name: string) => values.has(name),
    getAttribute: (name: string) => values.get(name) ?? null,
    setAttribute(name: string, value: string) {
      values.set(name, value);
    },
    removeAttribute: (name: string) => values.delete(name),
    toggleAttribute(name: string, force?: boolean) {
      const add = force ?? !values.has(name);
      if (add) values.set(name, '');
      else values.delete(name);
      return add;
    },
    focus: vi.fn(),
  });
}

it('initializes the actual 404 menu closed and restores focus after Escape', async () => {
  const html = await container.renderToString(NotFoundPage);
  const control = /<button[^>]*aria-controls="top-menu"[^>]*>/.exec(html)?.[0];
  expect(control).toContain('aria-expanded="false"');
  expect(control).toMatch(/\binert\b/);
  expect(html).toContain('id="top-menu"');

  // The shared header must wire up the menu on the 404, not just on the homepage.
  const header = await readFile(
    new URL('../../src/components/Header.astro', import.meta.url),
    'utf8',
  );
  expect(header).toMatch(/<script>[\s\S]*?\bfoldingMenu\(/);
  // ...and what that script looks up must exist on this page.
  expect(header).toContain("querySelector<HTMLButtonElement>('.top-menu-toggle')");
  expect(header).toContain("getElementById('top-menu')");
  expect(control).toMatch(/class="[^"]*\btop-menu-toggle\b/);

  const button = menuElement({ inert: '', 'aria-expanded': 'false' });
  const panel = menuElement();
  const document = new EventTarget();
  vi.stubGlobal('document', document);
  try {
    foldingMenu(button as EventTarget as HTMLButtonElement, panel as EventTarget as HTMLElement);
    expect(button.hasAttribute('inert')).toBe(false);
    expect(panel.dataset['collapsible']).toBe('');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(panel.hasAttribute('data-open')).toBe(false);

    // Activating a native button with Enter generates a click.
    button.dispatchEvent(new Event('click'));
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(panel.hasAttribute('data-open')).toBe(true);
    document.dispatchEvent(Object.assign(new Event('keydown'), { key: 'Escape' }));
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(panel.hasAttribute('data-open')).toBe(false);
    expect(button.focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
  } finally {
    vi.unstubAllGlobals();
  }
});
