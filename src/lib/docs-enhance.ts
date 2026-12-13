// Progressive enhancement for the docs: every page reads and navigates without JavaScript.
import { copyButtons } from '@/lib/copy';
import { closeOnEscape } from '@/lib/details';
import { searchDialog } from '@/lib/docs-search-dialog';
import { themeToggle } from '@/lib/theme';

/** Adds a [data-copy] button to each code block; copyButtons() wires it like every other. */
function codeCopy(): void {
  for (const [index, code] of document.querySelectorAll('.prose pre > code').entries()) {
    code.id ||= `code-${index + 1}`;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'code-copy';
    button.hidden = true;
    Object.assign(button.dataset, {
      copy: code.id,
      label: 'Copy',
      copied: 'Copied',
      selected: 'Selected',
      copiedMsg: 'Code copied',
      selectedMsg: 'Code selected. Press Ctrl+C or ⌘C to copy it.',
    });
    const label = document.createElement('span');
    label.dataset['copyLabel'] = '';
    label.textContent = 'Copy';
    button.appendChild(label);
    code.parentElement?.appendChild(button);
  }
}

/** On narrow screens the sidebar folds behind the Menu button. */
function menu(): void {
  const button = document.querySelector<HTMLButtonElement>('.docs-menu');
  const nav = document.querySelector<HTMLElement>('.docs-nav');
  if (!button || !nav) return;
  button.hidden = false;
  nav.dataset['collapsible'] = '';
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    nav.toggleAttribute('data-open', open);
  });
}

/** The copy menu closes on Escape and when focus or a click leaves it. */
function copyMenu(): void {
  const menuEl = document.querySelector<HTMLDetailsElement>('.copy-menu');
  if (!menuEl) return;
  document.addEventListener('click', (event) => {
    if (!menuEl.contains(event.target as Node)) menuEl.open = false;
  });
  closeOnEscape(menuEl);
}

export function docsEnhance(): void {
  themeToggle();
  codeCopy();
  copyButtons();
  menu();
  copyMenu();
  searchDialog();
}
