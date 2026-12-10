// Progressive enhancement only: the page is complete without JavaScript.
import { agentPrompt } from './prompt';

/** Points the endpoint and the agent prompt at the origin serving the page (also local dev). */
function useCurrentOrigin(): void {
  const field = document.querySelector<HTMLInputElement>('#endpoint');
  const prompt = document.querySelector<HTMLTextAreaElement>('#agent-prompt');
  if (!field || !prompt) return;
  const endpoint = new URL('/mcp', location.origin).href;
  prompt.value = agentPrompt(endpoint);
  field.value = endpoint;
}

/** Shows the outcome on the button and announces it to screen readers. */
function report(button: HTMLButtonElement, feedback: HTMLElement | null, copied: boolean): void {
  const { dataset } = button;
  const label = button.querySelector('[data-copy-label]');
  if (label) label.textContent = (copied ? dataset['copied'] : dataset['selected']) ?? '';
  button.toggleAttribute('data-copy-success', copied);
  if (feedback)
    feedback.textContent = (copied ? dataset['copiedMsg'] : dataset['selectedMsg']) ?? '';
}

async function copy(button: HTMLButtonElement, feedback: HTMLElement | null): Promise<void> {
  const target = document.getElementById(button.dataset['copy'] ?? '');
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
  try {
    await navigator.clipboard.writeText(target.value);
    report(button, feedback, true);
  } catch {
    // Clipboard access can be refused; select the text so the user can copy it.
    target.focus();
    target.select();
    report(button, feedback, false);
  }
}

function revealOnScroll(): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.classList.add('arrive');
      observer.unobserve(target);
    }
  });
  for (const node of document.querySelectorAll('.reveal')) observer.observe(node);
}

export function enhance(): void {
  useCurrentOrigin();
  const feedback = document.getElementById('feedback');
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
    button.hidden = false;
    button.addEventListener('click', () => void copy(button, feedback));
  }
  revealOnScroll();
}
