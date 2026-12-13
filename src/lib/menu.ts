/** A burger button folds a panel away on narrow screens; Escape and a followed link close it. */
export function foldingMenu(button: HTMLButtonElement, panel: HTMLElement): void {
  const toggle = (open: boolean) => {
    button.setAttribute('aria-expanded', String(open));
    panel.toggleAttribute('data-open', open);
  };
  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !panel.hasAttribute('data-open')) return;
    toggle(false);
    button.focus({ preventScroll: true });
  };
  button.removeAttribute('inert');
  panel.dataset['collapsible'] = '';
  button.addEventListener('click', () => toggle(button.getAttribute('aria-expanded') !== 'true'));
  button.addEventListener('keydown', closeOnEscape);
  panel.addEventListener('keydown', closeOnEscape);
  panel.addEventListener('click', (event) => {
    if ((event.target as Element).closest('a')) toggle(false);
  });
}
