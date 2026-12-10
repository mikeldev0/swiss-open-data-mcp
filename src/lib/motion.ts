// Progressive enhancement only: nothing is hidden in the markup, so the page is complete if this
// never runs. Each recorded conversation arrives in order when it scrolls in; its replay button
// plays it as it happened: the question is typed, the agent thinks, the tool runs and completes,
// then the rows and the source arrive. The
// Layout head adds `motion` only when motion is allowed.

const ease = 'cubic-bezier(0.16, 1, 0.3, 1)';
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

function show(node: Element, delay = 0): void {
  node.animate(
    { opacity: [0, 1], transform: ['translateY(6px)', 'none'] },
    { duration: 450, delay, easing: ease, fill: 'both' },
  );
}

/** Screen readers keep the whole question; only the visible copy is typed. */
async function typeQuestion(question: HTMLElement): Promise<void> {
  const full = question.textContent?.trim() ?? '';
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

/** Each answer row as its cells (collapsed-table borders belong to cells), then the source. */
function answerSteps(chat: Element): Element[][] {
  const rows = [...chat.querySelectorAll('.answer tr')].map((row) => [...row.children]);
  return [...rows, [...chat.querySelectorAll('.src')]];
}

/** On first view: the parts arrive in order, nothing typed. */
function enter(chat: Element): void {
  const steps = [[chat.querySelector('.q')], [chat.querySelector('.call')], ...answerSteps(chat)];
  for (const [i, step] of steps.entries()) for (const node of step) if (node) show(node, i * 110);
}

/** On replay: the conversation as it happened. */
async function play(chat: Element): Promise<void> {
  const question = chat.querySelector<HTMLElement>('.q');
  const call = chat.querySelector('.call');
  const rest = answerSteps(chat);
  // Hidden only once the card is about to scroll in, never in the markup.
  for (const node of [question, call, ...rest.flat()])
    node?.animate({ opacity: 0 }, { fill: 'forwards' });
  if (question) await typeQuestion(question);
  await wait(350);
  const thinking = chat.querySelector<HTMLElement>('.thinking');
  if (thinking) {
    thinking.hidden = false;
    show(thinking);
    await wait(1300);
    thinking.hidden = true;
  }
  const [running, done] = chat.querySelectorAll<HTMLElement>('.state');
  if (call && running && done) {
    running.hidden = false;
    done.hidden = true;
    show(call);
    await wait(900);
    running.hidden = true;
    done.hidden = false;
    show(done);
  }
  for (const [i, step] of rest.entries()) for (const node of step) show(node, 120 + i * 110);
}

export function choreograph(): void {
  if (!document.documentElement.classList.contains('motion')) return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        enter(entry.target);
      }
    },
    // Starts just before a card scrolls in, so nothing visible blinks out.
    { rootMargin: '0px 0px 20% 0px' },
  );
  for (const chat of document.querySelectorAll('.chat')) {
    observer.observe(chat);
    const replay = chat.querySelector<HTMLButtonElement>('.replay');
    if (!replay) continue;
    replay.hidden = false;
    replay.addEventListener('click', () => {
      if (chat.hasAttribute('data-playing')) return;
      chat.setAttribute('data-playing', '');
      void play(chat).finally(() => chat.removeAttribute('data-playing'));
    });
  }
}
