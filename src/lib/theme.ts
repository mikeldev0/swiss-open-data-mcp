/** The header button flips between light and dark and remembers the choice on this device. */
export function themeToggle(): void {
  const button = document.querySelector<HTMLButtonElement>('.theme');
  if (!button) return;
  const root = document.documentElement;
  const current = () =>
    root.dataset['theme'] ??
    (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  root.dataset['theme'] = current();
  const apply = () => {
    const next = current() === 'dark' ? 'light' : 'dark';
    root.dataset['theme'] = next;
    try {
      localStorage.setItem('theme', next);
    } catch {
      // Private modes may refuse storage; the theme still applies to this page.
    }
  };
  button.addEventListener('click', () => {
    if (
      typeof document.startViewTransition !== 'function' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return apply();
    // The new theme grows as a circle from the button until it covers the farthest corner.
    const { left, top, width, height } = button.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add('switching');
    const transition = document.startViewTransition(apply);
    void transition.ready.then(
      () => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 400, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' },
        );
      },
      () => {
        // A newer transition can skip this reveal before the snapshot is ready.
      },
    );
    void transition.finished.finally(() => root.classList.remove('switching'));
  });
}
