/** A navigation panel closes on Escape, link activation or interaction outside its controls. */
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
  const closeOutside = (event: Event) => {
    if (!panel.hasAttribute('data-open')) return;
    const path = event.composedPath();
    if (!path.includes(panel) && !path.includes(button)) toggle(false);
  };
  button.removeAttribute('inert');
  panel.dataset['collapsible'] = '';
  button.addEventListener('click', () => toggle(button.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', closeOnEscape);
  document.addEventListener('focusin', closeOutside);
  document.addEventListener('pointerdown', closeOutside);
  panel.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a')) toggle(false);
  });
}
