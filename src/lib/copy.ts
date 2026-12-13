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

/** Wires every [data-copy] button; the outcome is announced in #feedback. */
export function copyButtons(): void {
  const feedback = document.getElementById('feedback');
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
    button.hidden = false;
    button.addEventListener('click', () => void copy(button, feedback));
  }
}
