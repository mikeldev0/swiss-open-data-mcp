// Progressive enhancement only: nothing starts hidden, so the page is complete if this never runs.
// One authored moment: each recorded conversation replays once, question first, then the tool
// call, the rows and the source. The Layout head adds `motion` only when motion is allowed.

const ease = 'cubic-bezier(0.16, 1, 0.3, 1)';

function replay(chat: Element): void {
  const steps = chat.querySelectorAll('.q, .call, .answer tr, .src');
  for (const [i, step] of steps.entries()) {
    step.animate(
      { opacity: [0, 1], transform: ['translateY(8px)', 'none'] },
      { duration: 500, delay: i * 140, easing: ease, fill: 'backwards' },
    );
  }
}

export function choreograph(): void {
  if (!document.documentElement.classList.contains('motion')) return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        replay(entry.target);
      }
    },
    // Starts just before a card scrolls in, so nothing visible blinks out.
    { rootMargin: '0px 0px 20% 0px' },
  );
  for (const chat of document.querySelectorAll('.chat')) observer.observe(chat);
}
