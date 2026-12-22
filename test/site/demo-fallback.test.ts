import { runInNewContext } from 'node:vm';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import Demo from '@/components/Demo.astro';
import { messages } from '@/i18n/messages';
import { enableDemo } from '@/lib/demo-view';

const container = await AstroContainer.create();
const html = await container.renderToString(Demo, { props: { text: messages.en, locale: 'en' } });
const inline = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';

/** Runs the inline script before first paint, with just the DOM it touches. */
function firstPaint() {
  const turns = Array.from({ length: 6 }, () => ({ hidden: false }));
  const controls = { hidden: true };
  const dataset: Record<string, string> = {};
  const chat = { dataset, querySelectorAll: () => turns, querySelector: () => controls };
  const listeners = new Map<string, () => void>();
  runInNewContext(inline, {
    document: {
      currentScript: { previousElementSibling: chat },
      addEventListener: (type: string, listener: () => void) => listeners.set(type, listener),
    },
  });
  return {
    dataset,
    contentLoaded: () => listeners.get('DOMContentLoaded')?.(),
    state: () => ({
      shown: turns.filter((turn) => !turn.hidden).length,
      controls: !controls.hidden,
    }),
  };
}

describe('demo before and without its module', () => {
  it('serves every recorded example, with the controls hidden, without JavaScript', () => {
    expect(html).toMatch(/class="prompts" hidden/);
    expect(html).not.toMatch(/<article class="turn"[^>]*hidden/);
  });

  it('folds to one example before paint and keeps it when the module is ready', () => {
    const page = firstPaint();
    expect(page.state()).toEqual({ shown: 1, controls: true });
    page.dataset['ready'] = '';
    page.contentLoaded();
    expect(page.state()).toEqual({ shown: 1, controls: true });
  });

  it('shows every example and no dead controls if the module never gets ready', () => {
    const page = firstPaint();
    page.contentLoaded();
    expect(page.state()).toEqual({ shown: 6, controls: false });
  });

  it('is not marked ready when its labels cannot be read', () => {
    const dataset: Record<string, string> = { labels: '{' };
    const element = { querySelector: () => null };
    const chat = { dataset, querySelectorAll: () => [], querySelector: () => element };
    enableDemo(chat as unknown as HTMLElement); // only the members read before the early return
    expect(dataset).not.toHaveProperty('ready');
  });
});
