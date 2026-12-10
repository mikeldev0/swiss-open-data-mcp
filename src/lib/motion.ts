// Progressive enhancement only: nothing is hidden in the markup, so the page is complete if this
// never runs (then every turn shows). With it, one turn shows at a time and arrives in order when it
// scrolls in; a suggested question or Replay plays it as it happened: the question is typed, the
// reasoning opens while the agent thinks and the tool runs, then the answer and source arrive. The Layout head adds
// `motion` only when motion is allowed.

const ease = 'cubic-bezier(0.16, 1, 0.3, 1)';
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

function show(node: Element, delay = 0): void {
  node.animate(
    { opacity: [0, 1], transform: ['translateY(6px)', 'none'] },
    { duration: 450, delay, easing: ease, fill: 'both' },
  );
}

function hide(node: Element | null): void {
  node?.animate({ opacity: 0 }, { fill: 'forwards' });
}

/** Each answer row as its cells (so its line fades with it), then the source. */
function answerSteps(turn: Element): Element[][] {
  const rows = [...turn.querySelectorAll('.answer tr')].map((row) => [...row.children]);
  return [...rows, [...turn.querySelectorAll('.src')]];
}

function revealAnswer(turn: Element, delay = 0): void {
  for (const [i, step] of answerSteps(turn).entries())
    for (const node of step) show(node, delay + i * 110);
}

/** On first view: the parts arrive in order, nothing typed. */
function enter(turn: Element): void {
  show(turn.querySelector('.q') ?? turn);
  const reasoning = turn.querySelector('.reasoning');
  if (reasoning) show(reasoning, 110);
  revealAnswer(turn, 220);
}

/** Screen readers keep the whole question; only the visible copy is typed. */
async function typeQuestion(question: HTMLElement): Promise<void> {
  const full = question.dataset['full'] ?? question.textContent?.trim() ?? '';
  question.dataset['full'] = full;
  const spoken = Object.assign(document.createElement('span'), {
    className: 'sr',
    textContent: full,
  });
  const typed = document.createElement('span');
  typed.setAttribute('aria-hidden', 'true');
  question.replaceChildren(spoken, typed);
  show(question);
  for (const char of full) {
    typed.textContent += char;
    await wait(char === ' ' ? 45 : 22);
  }
}

/** The reasoning opens, shimmers "Thinking…" while the tool runs, then says how long it took. */
async function think(turn: Element, thinking: string): Promise<void> {
  const reasoning = turn.querySelector<HTMLDetailsElement>('.reasoning');
  const thought = turn.querySelector<HTMLElement>('.thought');
  const [running, done] = turn.querySelectorAll<HTMLElement>('.state');
  if (!reasoning || !thought || !running || !done) return;
  const resting = thought.textContent ?? '';
  const started = performance.now();
  reasoning.open = true;
  thought.textContent = thinking;
  thought.classList.add('shimmer');
  running.hidden = false;
  done.hidden = true;
  show(reasoning);
  await wait(2000);
  running.hidden = true;
  done.hidden = false;
  thought.classList.remove('shimmer');
  const seconds = Math.ceil((performance.now() - started) / 1000);
  thought.textContent = (thought.dataset['thoughtFor'] ?? '').replace('#', String(seconds));
  // Folds away once the answer is in, and later returns to the recorded call's resting label.
  void wait(1600).then(() => (reasoning.open = false));
  void wait(4000).then(() => (thought.textContent = resting));
}

/** One turn, as it happened. */
async function play(turn: Element, thinking: string): Promise<void> {
  hide(turn.querySelector('.reasoning'));
  for (const node of answerSteps(turn).flat()) hide(node);
  const question = turn.querySelector<HTMLElement>('.q');
  if (question) await typeQuestion(question);
  await wait(300);
  await think(turn, thinking);
  revealAnswer(turn, 120);
}

/** The suggested questions switch the conversation; each plays as it happened. */
function conversation(chat: HTMLElement): void {
  const turns = [...chat.querySelectorAll<HTMLElement>('.turn')];
  const prompts = chat.querySelector<HTMLElement>('.prompts');
  if (!prompts || turns.length === 0) return;
  const buttons = [...prompts.querySelectorAll<HTMLButtonElement>('[data-turn]')];
  let current = 0;
  const select = (index: number) => {
    if (chat.hasAttribute('data-playing')) return;
    current = index;
    for (const [i, turn] of turns.entries()) turn.hidden = i !== index;
    for (const [i, button] of buttons.entries())
      button.setAttribute('aria-pressed', String(i === index));
    chat.setAttribute('data-playing', '');
    void play(turns[index]!, chat.dataset['thinking'] ?? '').finally(() =>
      chat.removeAttribute('data-playing'),
    );
  };
  for (const [i, turn] of turns.entries()) turn.hidden = i !== 0;
  chat.setAttribute('data-single', '');
  prompts.hidden = false;
  for (const button of buttons)
    button.addEventListener('click', () => select(Number(button.dataset['turn'])));
  chat.querySelector('.replay')?.addEventListener('click', () => select(current));
}

export function choreograph(): void {
  if (!document.documentElement.classList.contains('motion')) return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        const turn = entry.target.querySelector('.turn:not([hidden])');
        if (turn) enter(turn);
      }
    },
    // Starts just before a turn scrolls in, so nothing visible blinks out.
    { rootMargin: '0px 0px 20% 0px' },
  );
  // Watch the chat, not each turn: a turn unhidden by a suggestion would otherwise "enter" on top
  // of its own replay and show the answer while the agent is still thinking.
  for (const chat of document.querySelectorAll<HTMLElement>('.chat')) {
    conversation(chat);
    observer.observe(chat);
  }
}
