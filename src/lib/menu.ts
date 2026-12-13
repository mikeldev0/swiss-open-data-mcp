/** A burger button folds a panel away on narrow screens; Escape and a followed link close it. */
export function foldingMenu(button: HTMLButtonElement, panel: HTMLElement): void {
  const toggle = (open: boolean) => {
    button.setAttribute('aria-expanded', String(open));
    panel.toggleAttribute('data-open', open);
  };
  button.hidden = false;
  panel.dataset['collapsible'] = '';
  button.addEventListener('click', () => toggle(button.getAttribute('aria-expanded') !== 'true'));
  panel.addEventListener('click', (event) => {
    if ((event.target as Element).closest('a')) toggle(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && panel.hasAttribute('data-open')) {
      toggle(false);
      button.focus();
    }
  });
}
