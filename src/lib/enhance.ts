// Progressive enhancement only: the page is complete without JavaScript.
import { endpointPath } from '@/mcp/names';
import { agents, installPrompt, manualConfig } from '@/lib/agents';
import { copyButtons } from '@/lib/copy';
import { closeOnEscape } from '@/lib/details';
import { enableDemo } from '@/lib/demo-view';
import { foldingMenu } from '@/lib/menu';
import { themeToggle } from '@/lib/theme';

/** Points the endpoint and every install prompt at the origin serving the page (also local dev). */
function useCurrentOrigin(): void {
  const field = document.querySelector<HTMLInputElement>('#endpoint');
  const manual = document.querySelector('#manual-json');
  const endpoint = new URL(endpointPath.lite, location.origin).href;
  if (field) field.value = endpoint;
  if (manual) manual.textContent = manualConfig(location.origin);
  for (const agent of agents) {
    const prompt = document.querySelector<HTMLTextAreaElement>(`[data-agent-prompt="${agent.id}"]`);
    if (prompt) prompt.value = installPrompt(agent, location.origin);
  }
}

/** Back to top appears once the visitor has scrolled a little. */
function toTop(): void {
  const button = document.querySelector<HTMLButtonElement>('.to-top');
  if (!button) return;
  button.hidden = false;
  let away: boolean | undefined;
  const update = () => {
    if (away === (away = scrollY < 400)) return;
    button.inert = away;
    button.classList.toggle('away', away);
  };
  addEventListener('scroll', update, { passive: true });
  update();
  button.addEventListener('click', () => scrollTo({ top: 0 }));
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
  for (const chat of document.querySelectorAll<HTMLElement>('[data-demo]')) enableDemo(chat);
}
