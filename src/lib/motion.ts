// Progressive enhancement only: nothing is hidden in the markup, so the page is complete if this
// never runs. One authored moment: each recorded conversation plays as it happened. The question
// is typed, the agent thinks, the tool call lands, then the rows and the source arrive. The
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

async function play(chat: Element): Promise<void> {
  const question = chat.querySelector<HTMLElement>('.q');
  const call = chat.querySelector('.call');
  const rest = [...chat.querySelectorAll('.answer tr, .src')];
  // Hidden only once the card is about to scroll in, never in the markup.
  for (const node of [question, call, ...rest]) node?.animate({ opacity: 0 }, { fill: 'forwards' });
  if (question) await typeQuestion(question);
  await wait(350);
  if (call) {
    call.classList.add('thinking');
    show(call);
    await wait(900);
    call.classList.remove('thinking');
  }
  for (const [i, node] of rest.entries()) show(node, 120 + i * 110);
}

export function choreograph(): void {
  if (!document.documentElement.classList.contains('motion')) return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        void play(entry.target);
      }
    },
    // Starts as a card comes into view, so the conversation is watched from its first word.
    { threshold: 0.35 },
  );
  for (const chat of document.querySelectorAll('.chat')) observer.observe(chat);
}
