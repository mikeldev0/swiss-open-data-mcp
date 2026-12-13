// Progressive enhancement only: the page is complete without JavaScript.
import { endpointPath } from '../mcp/names';
import { agents, installPrompt, manualConfig } from './agents';
import { enableDemo } from './demo-view';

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

/** Shows the outcome on the button and announces it to screen readers. */
function report(button: HTMLButtonElement, feedback: HTMLElement | null, copied: boolean): void {
  const { dataset } = button;
  const label = button.querySelector('[data-copy-label]');
  if (label) label.textContent = (copied ? dataset['copied'] : dataset['selected']) ?? '';
  button.toggleAttribute('data-copy-success', copied);
  // Back to the resting label and icon, so the next copy shows its feedback again.
  clearTimeout(Number(dataset['reset']));
  dataset['reset'] = String(
    setTimeout(() => {
      if (label) label.textContent = dataset['label'] ?? '';
      button.removeAttribute('data-copy-success');
    }, 2000),
  );
  if (feedback)
    feedback.textContent = (copied ? dataset['copiedMsg'] : dataset['selectedMsg']) ?? '';
}

async function copy(button: HTMLButtonElement, feedback: HTMLElement | null): Promise<void> {
  const target = document.getElementById(button.dataset['copy'] ?? '');
  if (!target) return;
  const field = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
  try {
    await navigator.clipboard.writeText(field ? target.value : (target.textContent ?? ''));
    report(button, feedback, true);
  } catch {
    // Clipboard access can be refused; select the text so the user can copy it.
    if (field) {
      target.focus();
      target.select();
    } else {
      getSelection()?.selectAllChildren(target);
    }
    report(button, feedback, false);
  }
}

/** The header button flips between light and dark and remembers the choice on this device. */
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

/** Picking an agent closes the picker; Escape closes it too. */
function agentPicker(): void {
  const picker = document.querySelector<HTMLDetailsElement>('.picker');
  if (!picker) return;
  picker.addEventListener('change', () => (picker.open = false));
  picker.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !picker.open) return;
    picker.open = false;
    picker.querySelector('summary')?.focus();
  });
}

function themeToggle(): void {
  const button = document.querySelector<HTMLButtonElement>('.theme');
  if (!button) return;
  const root = document.documentElement;
  const current = () =>
    root.dataset['theme'] ??
    (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  root.dataset['theme'] = current();
  button.hidden = false;
  const apply = () => {
    const next = current() === 'dark' ? 'light' : 'dark';
    root.dataset['theme'] = next;
    try {
      localStorage.setItem('theme', next);
    } catch {
      // Private modes may refuse storage; the theme still applies to this page.
    }
  };
  button.addEventListener('click', () => {
    if (!document.startViewTransition || !root.classList.contains('motion')) return apply();
    // The new theme grows as a circle from the button until it covers the farthest corner.
    const { left, top, width, height } = button.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add('switching');
    const transition = document.startViewTransition(apply);
    void transition.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 400, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' },
      );
    });
    void transition.finished.finally(() => root.classList.remove('switching'));
  });
}

export function enhance(): void {
  themeToggle();
  agentPicker();
  toTop();
  useCurrentOrigin();
  const feedback = document.getElementById('feedback');
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
    button.hidden = false;
    button.addEventListener('click', () => void copy(button, feedback));
  }
  for (const chat of document.querySelectorAll<HTMLElement>('[data-demo]')) enableDemo(chat);
}
