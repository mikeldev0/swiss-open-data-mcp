// Progressive enhancement only: the page is complete without JavaScript.
import { siteUrl } from '@root/site.config';
import { copyButtons } from '@/lib/copy';
import { closeOnEscape } from '@/lib/details';
import { enableDemo } from '@/lib/demo-view';
import { foldingMenu } from '@/lib/menu';
import { themeToggle } from '@/lib/theme';

const siteOrigin = new URL(siteUrl).origin;

/** Reuse the prerendered prompts without shipping the client catalogue a second time. */
export function installTextForOrigin(text: string, origin: string): string {
  return text.replaceAll(`${siteOrigin}/`, `${origin}/`);
}

function useCurrentOrigin(): void {
  const { origin } = location;
  if (origin === siteOrigin) return;

  const field = document.querySelector<HTMLInputElement>('#endpoint');
  const manual = document.querySelector('#manual-json');
  if (field) field.value = installTextForOrigin(field.defaultValue, origin);
  if (manual) manual.textContent = installTextForOrigin(manual.textContent ?? '', origin);
  for (const prompt of document.querySelectorAll<HTMLTextAreaElement>('[data-agent-prompt]')) {
    prompt.value = installTextForOrigin(prompt.defaultValue, origin);
  }
}

/** Back to top appears once the visitor has scrolled a little. */
function toTop(): void {
  const button = document.querySelector<HTMLButtonElement>('.to-top');
  if (!button) return;
  button.hidden = false;
  let away: boolean | undefined;
  const update = () => {
    const nearTop = scrollY < 400;
    if (away === nearTop) return;
    away = nearTop;
    button.inert = away;
    button.classList.toggle('away', away);
  };
  addEventListener('scroll', update, { passive: true });
  update();
  button.addEventListener('click', () => {
    document.querySelector<HTMLElement>('.top .brand')?.focus({ preventScroll: true });
    scrollTo({ top: 0 });
  });
}

/** Keep native arrow-key navigation open; pointer picks and Enter close the picker. */
function agentPicker(): void {
  const picker = document.querySelector<HTMLDetailsElement>('.picker');
  const summary = picker?.querySelector('summary');
  if (!picker || !summary) return;

  const close = () => {
    picker.open = false;
    summary.focus({ preventScroll: true });
  };
  picker.addEventListener('click', (event) => {
    // Native arrow-key selection also fires click, but with detail 0.
    if (event.detail > 0 && event.target instanceof HTMLInputElement) close();
  });
  picker.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    event.target.checked = true;
    close();
  });
  closeOnEscape(picker);
}

/** A little scrolling inside an install prompt softens its fade, as a click does (CSS). */
function readablePrompts(): void {
  for (const prompt of document.querySelectorAll<HTMLTextAreaElement>('[data-agent-prompt]')) {
    const read = () => prompt.setAttribute('data-read', '');
    prompt.addEventListener('scroll', read, { passive: true, once: true });
  }
}

/** On phones the navigation and preferences fold behind the burger. */
function topMenu(): void {
  const button = document.querySelector<HTMLButtonElement>('.top-menu-toggle');
  const panel = document.querySelector<HTMLElement>('.top-menu');
  if (button && panel) foldingMenu(button, panel);
}

export function enhance(): void {
  themeToggle();
  topMenu();
  agentPicker();
  toTop();
  useCurrentOrigin();
  copyButtons();
  readablePrompts();
  for (const chat of document.querySelectorAll<HTMLElement>('[data-demo]')) enableDemo(chat);
}
