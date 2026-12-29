import { mcpRetryAfterSeconds } from '@/constants/mcp';
import { readDemoLabels, type demoLabels } from '@/lib/demo';
import { readJsonAttribute } from '@/lib/json';
import {
  demoFreshness,
  DemoRateLimitError,
  queryDemo,
  type DemoKey,
  type DemoResult,
} from '@/lib/demo-query';
import { dated, tableRows } from '@/lib/demo-rows';
import { profileFacts } from '@/lib/demo-visual';
import { demoPresentation } from '@/lib/motion';
import { drawProfile, readProfile } from '@/lib/profile-chart';

type Labels = ReturnType<typeof demoLabels>;
const keys: DemoKey[] = ['commute', 'parking', 'hike', 'waste', 'votes', 'money'];

function showProvenance(turn: HTMLElement, result: DemoResult, labels: Labels, locale: string) {
  const tag = turn.querySelector<HTMLElement>('[data-demo-freshness]')!;
  const freshness = demoFreshness(result);
  tag.dataset['status'] = freshness;
  tag.textContent = labels[freshness];

  const { staleReason, fetchedAt } = result.provenance;
  const notice = turn.querySelector<HTMLElement>('[data-demo-notice]')!;
  notice.textContent = staleReason ?? '';
  notice.hidden = !staleReason;

  const fetched = turn.querySelector<HTMLTimeElement>('[data-demo-fetched]')!;
  fetched.hidden = !fetchedAt;
  fetched.dateTime = fetchedAt ?? '';
  fetched.textContent = fetchedAt ? dated(labels.fetchedAt, fetchedAt, locale) : '';

  const stamp = turn.querySelector<HTMLTimeElement>('[data-demo-stamp]')!;
  stamp.dateTime = new Date().toISOString();
  stamp.textContent = dated(labels.checked, stamp.dateTime, locale);
  return [labels[freshness], stamp.textContent, staleReason].filter(Boolean).join(' · ');
}

function showResult(turn: HTMLElement, result: DemoResult, labels: Labels, locale: string) {
  const body = turn.querySelector('tbody')!;
  const rows = tableRows(result, locale, labels);
  const empty = turn.querySelector<HTMLElement>('[data-empty]')!;
  body.replaceChildren(...rows);
  if (result.kind === 'hike') {
    const [profile] = result.rows;
    const { ends } = profileFacts(profile, labels, locale);
    drawProfile(turn.querySelector('.profile')!, profile, locale);
    for (const [i, end] of ['start', 'end'].entries())
      turn.querySelector(`[data-${end}]`)!.textContent = ends[i] ?? '';
  }
  empty.hidden = rows.length > 0;
  turn.querySelector('table')!.hidden = rows.length === 0;
  const provenance = showProvenance(turn, result, labels, locale);
  return rows.length ? provenance : labels.empty + ' · ' + provenance;
}

/** The topic buttons: which one is pressed, the line under it and the sideways scroll. */
function topicStrip(controls: HTMLElement, topics: HTMLButtonElement[]) {
  const strip = controls.querySelector<HTMLElement>('.topics')!;
  let chosen = 0;
  /** One indicator glides under the active topic instead of each topic toggling its own line. */
  function placeIndicator() {
    const active = topics[chosen]!;
    controls.style.setProperty('--topic-x', `${active.offsetLeft}px`);
    controls.style.setProperty('--topic-w', `${active.offsetWidth}px`);
    controls.style.setProperty('--topic-y', `${active.offsetTop + active.offsetHeight}px`);
  }
  /** On phones the topics scroll sideways; the fade says there are more to the right. */
  function hintMore() {
    const rest = strip.scrollWidth - strip.clientWidth - strip.scrollLeft;
    strip.toggleAttribute('data-more', rest > 1);
  }
  /** A new layout moves the line at once; only choosing a topic glides. */
  function followLayout() {
    delete controls.dataset['indicator'];
    placeIndicator();
    // Measure the strip while the indicator is hidden, before restoring transitions.
    hintMore();
    controls.dataset['indicator'] = '';
  }
  strip.addEventListener('scroll', hintMore, { passive: true });
  // A late font resizes the topics, not the full-width row, so watch both.
  const layout = new ResizeObserver(followLayout);
  for (const element of [controls, ...topics]) layout.observe(element);

  return {
    follow: followLayout,
    choose(index: number) {
      chosen = index;
      for (const [i, button] of topics.entries())
        button.setAttribute('aria-pressed', String(i === index));
      placeIndicator();
      // Bring a topic that is partly out of the strip into view, without moving the page.
      const { offsetLeft, offsetWidth } = topics[index]!;
      strip.scrollTo({ left: offsetLeft - (strip.clientWidth - offsetWidth) / 2 });
    },
  };
}

/** HTML keeps the dated examples if JavaScript is unavailable. Requests are click-only. */
export function enableDemo(chat: HTMLElement): void {
  const turns = [...chat.querySelectorAll<HTMLElement>('.turn')];
  const topics = [...chat.querySelectorAll<HTMLButtonElement>('[data-turn]')];
  const controls = chat.querySelector<HTMLElement>('.prompts')!;
  const run = controls.querySelector<HTMLButtonElement>('[data-demo-run]')!;
  const notice = controls.querySelector<HTMLElement>('[role="status"]')!;
  const labels = readDemoLabels(readJsonAttribute(chat.dataset['labels']));
  if (!labels) return;
  const locale = chat.dataset['locale']!;
  const presentation = demoPresentation(chat);
  let selected = 0;
  const strip = topicStrip(controls, topics);
  const select = (index: number) => {
    selected = index;
    for (const [i, turn] of turns.entries()) turn.hidden = i !== index;
    strip.choose(index);
  };
  type State = 'idle' | 'loading' | 'limited';
  let state: State = 'idle';

  const setState = (next: State) => {
    state = next;
    notice.textContent = next === 'idle' ? '' : labels[next];
    // The button itself shows that it is loading; the notice only announces it.
    notice.classList.toggle('sr', next === 'loading');
    run.toggleAttribute('data-loading', next === 'loading');
    if (next !== 'idle') run.setAttribute('aria-disabled', 'true');
    else run.removeAttribute('aria-disabled');
  };

  const check = async () => {
    if (state !== 'idle') return;
    presentation.stop();
    const turn = turns[selected]!;
    const tag = turn.querySelector<HTMLElement>('[data-demo-freshness]')!;
    const status = turn.querySelector<HTMLElement>('[role="status"]')!;
    status.classList.remove('sr');
    status.textContent = '';
    let next: State = 'idle';
    setState('loading');
    turn.querySelector('.answer')!.setAttribute('aria-busy', 'true');
    try {
      const result = await queryDemo(keys[selected]!);
      const message = showResult(turn, result, labels, locale);
      presentation.reveal(turn);
      // Announce the same facts without duplicating them visually.
      status.classList.add('sr');
      status.textContent = message;
    } catch (error) {
      if (tag.dataset['status'] && tag.dataset['status'] !== 'stale') {
        tag.dataset['status'] = 'previous';
        tag.textContent = labels.previous;
      }
      const fallback = turn.querySelector<HTMLTemplateElement>('template[data-demo-error]');
      if (error instanceof DemoRateLimitError) {
        next = 'limited';
        window.setTimeout(() => setState('idle'), mcpRetryAfterSeconds * 1000);
      } else if (fallback) {
        status.replaceChildren(fallback.content.cloneNode(true));
      } else {
        status.textContent = labels.error;
      }
    } finally {
      turn.querySelector('.answer')!.removeAttribute('aria-busy');
      setState(next);
    }
  };
  for (const [i, button] of topics.entries()) {
    button.addEventListener('click', () => {
      select(i);
      if (state === 'loading') presentation.stop();
      else presentation.replay(turns[i]!);
    });
  }
  for (const figure of chat.querySelectorAll<HTMLElement>('.profile')) readProfile(figure, locale);
  run.addEventListener('click', () => void check());
  select(0);
  strip.follow();
  // Last step: without it, the inline script in Demo.astro unfolds every recorded example.
  chat.dataset['ready'] = '';
}
