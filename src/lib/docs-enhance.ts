// Progressive enhancement for the docs: every page reads and navigates without JavaScript.
import { copyButtons } from '@/lib/copy';
import { closeOnEscape } from '@/lib/details';
import { searchDialog } from '@/lib/docs-search-dialog';
import { foldingMenu } from '@/lib/menu';
import { themeToggle } from '@/lib/theme';

/** Adds a [data-copy] button to each code block; copyButtons() wires it like every other. */
function codeCopy(): void {
  const template = document.querySelector<HTMLTemplateElement>('#code-copy');
  const copy = template?.content.querySelector('button');
  if (!copy) return;

  for (const [index, code] of document.querySelectorAll('.prose pre > code').entries()) {
    const pre = code.parentElement;
    if (!pre) continue;
    code.id ||= `code-${index + 1}`;
    const button = document.importNode(copy, true);
    button.dataset['copy'] = code.id;
    // Only the pre scrolls, so Copy stays in reach even on long lines.
    const block = document.createElement('div');
    block.className = 'code-block';
    pre.replaceWith(block);
    block.appendChild(pre);
    block.appendChild(button);
  }
}

/** On narrow screens the sidebar folds behind the Menu button. */
function menu(): void {
  const button = document.querySelector<HTMLButtonElement>('.docs-menu');
  const nav = document.querySelector<HTMLElement>('.docs-nav');
  if (button && nav) foldingMenu(button, nav);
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

/** Use the sidebar's section links in the mobile sheet, including localized anchors. */
function contentsSheet(): void {
  const button = document.querySelector<HTMLButtonElement>('.toc-trigger');
  const dialog = document.querySelector<HTMLDialogElement>('.toc-sheet');
  const list = document.querySelector('.docs-toc-list');
  if (!button || !dialog || !list) return;

  button.hidden = false;
  button.addEventListener('click', () => {
    button.focus({ preventScroll: true });
    dialog.showModal();
  });
  dialog.appendChild(list.cloneNode(true));
  dialog.addEventListener('click', (event) => {
    // Older mobile browsers ignore closedby. This sheet spans the full width.
    const outside = event.target === dialog && event.clientY < dialog.getBoundingClientRect().top;
    if (outside || event.target instanceof HTMLAnchorElement) dialog.close();
  });
}

export function docsEnhance(): void {
  themeToggle();
  codeCopy();
  copyButtons();
  menu();
  copyMenu();
  contentsSheet();
  searchDialog();
}
