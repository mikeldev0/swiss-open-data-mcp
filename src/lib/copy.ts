// Copy buttons: progressive enhancement, hidden until this runs.

function relabel(label: Element | null, text: string): void {
  if (!label || label.textContent.trim() === text) return;
  label.textContent = text;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  label.animate(
    { opacity: [0, 1], filter: ['blur(3px)', 'none'] },
    { duration: 250, easing: 'ease-out' },
  );
}

/** Where there is room beside the button, the next step is visible too. */
function showHint(head: Element, message: string): void {
  const hint = head.querySelector('[data-copy-hint]');
  if (!hint) return;
  hint.textContent = message;
  head.setAttribute('data-hint', '');
}

/** Shows the outcome on the button and announces it to screen readers. */
function report(button: HTMLButtonElement, feedback: HTMLElement | null, copied: boolean): void {
  const { dataset } = button;
  const label = button.querySelector('[data-copy-label]');
  const head = button.closest('.prompt-head');
  // The button keeps its size while the shorter outcome is shown.
  button.style.minWidth ||= `${button.offsetWidth}px`;
  const outcome = copied
    ? { label: dataset['copied'], message: dataset['copiedMsg'] }
    : { label: dataset['selected'], message: dataset['selectedMsg'] };
  relabel(label, outcome.label ?? '');
  button.toggleAttribute('data-copy-success', copied);
  // Back to the resting label and icon, so the next copy shows its feedback again.
  clearTimeout(Number(dataset['reset']));
  dataset['reset'] = String(
    window.setTimeout(() => {
      relabel(label, dataset['label'] ?? '');
      button.removeAttribute('data-copy-success');
      button.style.minWidth = '';
      head?.removeAttribute('data-hint');
    }, 3000),
  );
  const message = outcome.message ?? '';
  if (feedback) feedback.textContent = message;
  if (head) showHint(head, message);
}

type CopyField = HTMLInputElement | HTMLTextAreaElement;
const isField = (target: HTMLElement): target is CopyField =>
  target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;

function selectSource(target: HTMLElement): void {
  if (!isField(target)) {
    getSelection()?.selectAllChildren(target);
    return;
  }
  // The page Markdown is a field in a dialog; reveal it before selecting.
  const dialog = target.closest('dialog');
  if (dialog && !dialog.open) dialog.showModal();
  target.focus();
  target.select();
}

function copyText(target: HTMLElement): string {
  if (isField(target)) return target.value;
  // Rendered prose has paragraph breaks, unlike verbatim code where whitespace must be preserved.
  return target.hasAttribute('data-copy-prose') ? target.innerText.trim() : target.textContent;
}

async function copy(button: HTMLButtonElement, feedback: HTMLElement | null): Promise<void> {
  const target = document.getElementById(button.dataset['copy'] ?? '');
  if (!target) return;
  try {
    await navigator.clipboard.writeText(copyText(target));
    report(button, feedback, true);
  } catch {
    // Clipboard access can be refused; select the text so the user can copy it.
    selectSource(target);
    report(button, feedback, false);
  }
}

/** Wires every [data-copy] button; the outcome is announced in #feedback. */
export function copyButtons(): void {
  const feedback = document.getElementById('feedback');
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
    button.hidden = false;
    button.addEventListener('click', () => void copy(button, feedback));
  }
}
