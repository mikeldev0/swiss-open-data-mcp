// Copy buttons: progressive enhancement, hidden until this runs.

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
  const message = (copied ? dataset['copiedMsg'] : dataset['selectedMsg']) ?? '';
  if (feedback) feedback.textContent = message;
  // Where the page has a hint beside the button, the next step stays readable there.
  const hint = button.parentElement?.querySelector('[data-copy-hint]');
  if (hint) hint.textContent = message;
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

async function copy(button: HTMLButtonElement, feedback: HTMLElement | null): Promise<void> {
  const target = document.getElementById(button.dataset['copy'] ?? '');
  if (!target) return;
  try {
    await navigator.clipboard.writeText(
      isField(target) ? target.value : (target.textContent ?? ''),
    );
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
