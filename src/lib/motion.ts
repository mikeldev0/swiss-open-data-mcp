// The recorded presentation is optional. It never makes a request or delays a real one.
const ease = 'cubic-bezier(0.16, 1, 0.3, 1)';
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

function show(node: Element, delay = 0): void {
  node.animate(
    { opacity: [0, 1], transform: ['translateY(6px)', 'none'] },
    { duration: 450, delay, easing: ease, fill: 'backwards' },
  );
}

/** Bars grow from the left and the profile is drawn along its route. */
function drawVisuals(turn: HTMLElement, delay: number): void {
  for (const [i, bar] of [...turn.querySelectorAll('.bar > span')].entries())
    bar.animate(
      { transform: ['scaleX(0)', 'none'] },
      { duration: 700, delay: delay + i * 110, easing: ease, fill: 'backwards' },
    );
  turn
    .querySelector('.profile svg')
    ?.animate(
      { clipPath: ['inset(0 100% 0 0)', 'inset(0)'] },
      { duration: 1100, delay, easing: ease, fill: 'backwards' },
    );
}

/** Each row fades in by its cells so the line below travels with the row. */
function revealAnswer(turn: HTMLElement, delay = 0): void {
  const rows = [...turn.querySelectorAll('.answer tr')];
  for (const [i, row] of rows.entries()) {
    for (const cell of row.children) show(cell, delay + i * 110);
  }
  drawVisuals(turn, delay);
  const source = turn.querySelector('.src');
  if (source) show(source, delay + rows.length * 110);
}

function enter(turn: HTMLElement): void {
  show(turn.querySelector('.q') ?? turn);
  const tool = turn.querySelector('.reasoning');
  if (tool) show(tool, 110);
  revealAnswer(turn, 220);
}

/** Screen readers keep the full question while only the visual copy is typed. */
async function typeQuestion(question: HTMLElement, signal: AbortSignal) {
  const full = question.textContent.trim();
  const spoken = Object.assign(document.createElement('span'), {
    className: 'sr',
    textContent: full,
  });
  const typed = document.createElement('span');
  typed.setAttribute('aria-hidden', 'true');
  question.replaceChildren(spoken, typed);
  signal.addEventListener(
    'abort',
    () => {
      question.textContent = full;
    },
    { once: true },
  );
  for (const char of full) {
    if (signal.aborted) return;
    typed.textContent += char;
    await wait(char === ' ' ? 45 : 22);
  }
  question.textContent = full;
}

async function replay(turn: HTMLElement, signal: AbortSignal): Promise<void> {
  // Read the live signal at each checkpoint; another task can abort while we wait.
  const aborted = () => signal.aborted;
  const question = turn.querySelector<HTMLElement>('.q')!;
  const details = turn.querySelector<HTMLDetailsElement>('.reasoning')!;
  const initiallyOpen = details.open;
  signal.addEventListener(
    'abort',
    () => {
      delete turn.dataset['replay'];
      details.open = initiallyOpen;
    },
    { once: true },
  );
  turn.dataset['replay'] = 'typing';
  show(question);
  await typeQuestion(question, signal);
  if (aborted()) return;
  turn.dataset['replay'] = 'tool';
  details.open = true;
  show(details);
  // A beat to read the recorded tool input, never a simulated upstream operation.
  await wait(1000);
  if (aborted()) return;
  delete turn.dataset['replay'];
  revealAnswer(turn);
  await wait(1100);
  if (!aborted()) details.open = initiallyOpen;
}

export function demoPresentation(chat: HTMLElement) {
  let controller: AbortController | undefined;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function stop() {
    controller?.abort();
    controller = undefined;
    for (const animation of chat.getAnimations({ subtree: true })) {
      // The topic indicator glides on its own; cancelling it would make it jump.
      const target = (animation.effect as KeyframeEffect | null)?.target;
      if (!target?.classList.contains('topic-indicator')) animation.cancel();
    }
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      const turn = chat.querySelector<HTMLElement>('.turn:not([hidden])');
      if (!motion.matches && turn) enter(turn);
    },
    { rootMargin: '0px 0px 20% 0px' },
  );
  observer.observe(chat);
  motion.addEventListener('change', stop);
  return {
    stop() {
      observer.disconnect();
      stop();
    },
    reveal(turn: HTMLElement) {
      if (!motion.matches && !turn.hidden) revealAnswer(turn);
    },
    replay(turn: HTMLElement) {
      observer.disconnect();
      stop();
      if (motion.matches) return;
      const active = new AbortController();
      controller = active;
      void replay(turn, active.signal).finally(() => {
        if (controller === active) controller = undefined;
      });
    },
  };
}
