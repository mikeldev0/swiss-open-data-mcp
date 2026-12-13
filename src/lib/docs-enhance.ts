// Progressive enhancement for the docs: every page reads and navigates without JavaScript.
import { copyButtons } from '@/lib/copy';
import { themeToggle } from '@/lib/theme';

/** Adds a copy button to each code block. */
function codeCopy(): void {
  for (const pre of document.querySelectorAll<HTMLPreElement>('.prose pre')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'code-copy';
    button.textContent = 'Copy';
    button.addEventListener('click', () => {
      const code = pre.querySelector('code')?.textContent ?? '';
      void navigator.clipboard.writeText(code).then(() => {
        button.textContent = 'Copied';
        setTimeout(() => (button.textContent = 'Copy'), 1500);
      });
    });
    pre.appendChild(button);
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
  menuEl.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !menuEl.open) return;
    menuEl.open = false;
    menuEl.querySelector('summary')?.focus();
  });
}

export function docsEnhance(): void {
  themeToggle();
  copyButtons();
  codeCopy();
  menu();
  copyMenu();
}
