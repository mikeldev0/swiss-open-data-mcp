// Progressive enhancement only: every element is visible without this module. The page head adds
// the `motion` class (when motion is allowed) so the hero can start hidden; a CSS fallback reveals
// it if this module never runs.
import { animate, inView, stagger } from 'motion';

const ease = [0.16, 1, 0.3, 1] as const;

function hero(): void {
  animate(
    '.pitch > *',
    { opacity: [0, 1], y: [14, 0], filter: ['blur(6px)', 'blur(0px)'] },
    { delay: stagger(0.08), duration: 0.8, ease },
  );
  animate('.install', { opacity: [0, 1], y: [18, 0] }, { delay: 0.2, duration: 0.9, ease });
}

/** Counters run up to their real value once, from the number the server reported. */
function counters(): void {
  for (const node of document.querySelectorAll<HTMLElement>('.metrics strong')) {
    const target = Number(node.textContent);
    if (!Number.isFinite(target)) continue;
    animate(0, target, {
      delay: 0.5,
      duration: 1.2,
      ease,
      onUpdate: (value) => (node.textContent = String(Math.round(value))),
    });
  }
}

/** Each recorded conversation replays in order: question, tool call, rows, source. */
function conversations(): void {
  inView(
    '.chat',
    (chat) => {
      const steps = chat.querySelectorAll('.q, .call, .answer tr, .src');
      animate(steps, { opacity: [0, 1], y: [8, 0] }, { delay: stagger(0.16), duration: 0.5, ease });
    },
    { amount: 0.4 },
  );
}

function sections(): void {
  inView(
    '.section > h2, .section > .intro, .actions li, .faq dl > div',
    (node) => {
      animate(node, { opacity: [0, 1], y: [12, 0] }, { duration: 0.6, ease });
    },
    { amount: 0.3 },
  );
}

export function choreograph(): void {
  if (!document.documentElement.classList.contains('motion')) return;
  hero();
  counters();
  conversations();
  sections();
}
