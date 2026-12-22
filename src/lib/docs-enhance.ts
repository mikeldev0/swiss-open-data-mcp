// Progressive enhancement for the docs: every page reads and navigates without JavaScript.
import { copyButtons } from '@/lib/copy';
import { closeOnEscape } from '@/lib/details';
import { searchDialog } from '@/lib/docs-search-dialog';
import { attachExample } from '@/lib/docs-run';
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
    attachExample(block, code);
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
  const closeOutside = (event: Event) => {
    if (menuEl.open && !event.composedPath().includes(menuEl)) menuEl.open = false;
  };
  document.addEventListener('click', closeOutside);
  document.addEventListener('focusin', closeOutside);
  closeOnEscape(menuEl);
  const trigger = menuEl.querySelector('summary');
  const dialog = document.querySelector<HTMLDialogElement>('.copy-sheet');
  if (trigger && dialog) mobileSheet(trigger, dialog, matchMedia('(max-width: 600px)'));
}

/** Use the sidebar's section links in the mobile sheet, including localized anchors. */
function contentsSheet(): void {
  const button = document.querySelector<HTMLButtonElement>('.toc-trigger');
  const dialog = document.querySelector<HTMLDialogElement>('.toc-sheet');
  const list = document.querySelector('.docs-toc-list');
  if (!button || !dialog || !list) return;

  button.hidden = false;
  dialog.appendChild(list.cloneNode(true));
  mobileSheet(button, dialog);
}

/** A visible contents button opens the sheet; Copy keeps native details on wider screens. */
function mobileSheet(
  trigger: HTMLElement,
  dialog: HTMLDialogElement,
  viewport?: MediaQueryList,
): void {
  trigger.addEventListener('click', (event) => {
    if (viewport && !viewport.matches) return;
    event.preventDefault();
    trigger.focus({ preventScroll: true });
    dialog.showModal();
  });
  sheetFocus(trigger, dialog);
  swipeToDismiss(dialog);
  dialog.addEventListener('click', (event) => {
    // Close on click, not pointer-up: a tap must not reach the control behind the sheet.
    const outside = event.target === dialog && event.clientY < dialog.getBoundingClientRect().top;
    if (outside || (event.target instanceof Element && event.target.closest('a'))) dialog.close();
  });
}

// Safari can show a keyboard ring for focus moved by showModal() and restored by close().
function sheetFocus(trigger: HTMLElement, dialog: HTMLDialogElement): void {
  const touch = (active: boolean) => {
    trigger.toggleAttribute('data-touch-focus', active);
    dialog.toggleAttribute('data-touch-focus', active);
  };
  for (const element of [trigger, dialog]) {
    element.addEventListener('pointerdown', (event) => touch(event.pointerType === 'touch'));
  }
  document.addEventListener('keydown', () => touch(false));
}

/** Only a downward swipe started at the top dismisses. Never cancel native scrolling. */
function swipeToDismiss(dialog: HTMLDialogElement): void {
  let start: Touch | null = null;
  dialog.addEventListener(
    'touchstart',
    (event) => {
      start = dialog.scrollTop <= 0 && event.touches.length === 1 ? event.touches.item(0) : null;
    },
    { passive: true },
  );
  dialog.addEventListener('touchend', (event) => {
    const end = event.changedTouches.item(0);
    if (!start || !end) return;
    const dy = end.clientY - start.clientY;
    if (dy > 64 && dy > Math.abs(end.clientX - start.clientX)) dialog.close();
    start = null;
  });
}

function backToTop(): void {
  const button = document.querySelector<HTMLButtonElement>('.to-top');
  if (!button) return;

  const update = () => button.toggleAttribute('hidden', scrollY < 400);
  update();
  addEventListener('scroll', update, { passive: true });
  button.addEventListener('click', () => {
    document.querySelector<HTMLElement>('.docs-home')?.focus({ preventScroll: true });
    scrollTo({ top: 0 });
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
  backToTop();
}
