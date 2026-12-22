import { readDemoLabels, type demoLabels } from '@/lib/demo';
import { readJsonAttribute } from '@/lib/json';
import {
  demoFreshness,
  DemoRateLimitError,
  parkingFreshness,
  queryDemo,
  type DemoKey,
  type DemoResult,
} from '@/lib/demo-query';
import { parkingBars, profileFacts, voteBars, type Bar } from '@/lib/demo-visual';
import { demoPresentation } from '@/lib/motion';
import { drawProfile, readProfile } from '@/lib/profile-chart';

type Labels = ReturnType<typeof demoLabels>;
const keys: DemoKey[] = ['commute', 'parking', 'hike', 'waste', 'votes', 'money'];

function formatted(value: Date, locale: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(locale, { timeZone: 'Europe/Zurich', ...options }).format(value);
}

function dated(label: string, value: string, locale: string): string {
  return (
    label +
    ' ' +
    formatted(new Date(value), locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
    })
  );
}

function row(values: string[], label = false): HTMLTableRowElement {
  const tr = document.createElement('tr');
  for (const [i, value] of values.entries()) {
    const cell = document.createElement(label && i === 0 ? 'th' : 'td');
    if (label && i === 0) cell.setAttribute('scope', 'row');
    cell.textContent = value;
    tr.appendChild(cell);
  }
  return tr;
}

function barRow({ label, percent, value, tone }: Bar): HTMLTableRowElement {
  const tr = row([label, ''], true);
  const bar = document.createElement('span');
  bar.className = 'bar';
  bar.dataset['tone'] = tone;
  bar.setAttribute('aria-hidden', 'true');
  bar.hidden = percent === null;
  const fill = document.createElement('span');
  fill.style.width = `${percent ?? 0}%`;
  bar.appendChild(fill);
  const text = document.createElement('span');
  text.textContent = value;
  for (const part of [bar, text]) tr.cells[1]?.appendChild(part);
  return tr;
}

function parkingRows(
  rows: Extract<DemoResult, { kind: 'parking' }>['rows'],
  locale: string,
  labels: Labels,
) {
  return parkingBars(rows, labels).map((bar, i) => {
    const tr = barRow(bar);
    const record = rows[i]!;
    const { publishedAt } = record;
    const freshness = parkingFreshness(record);
    if (freshness === 'stale' || (freshness === 'unverified' && publishedAt)) {
      const status = document.createElement('span');
      status.className = 'demo-reading';
      status.textContent = labels[freshness];
      tr.cells[0]?.appendChild(status);
    }
    const reading = document.createElement(publishedAt ? 'time' : 'span');
    reading.className = 'demo-reading';
    if (publishedAt) reading.setAttribute('datetime', publishedAt);
    reading.textContent = publishedAt
      ? dated(labels.publishedAt, publishedAt, locale)
      : labels.noDate;
    tr.cells[0]?.appendChild(reading);
    return tr;
  });
}

function tableRows(result: DemoResult, locale: string, labels: Labels): HTMLTableRowElement[] {
  if (result.kind === 'commute') {
    const time = (stamp: string) =>
      formatted(new Date(stamp), locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    return result.rows.map((trip) => {
      const tr = row([time(trip.departs), time(trip.arrives), trip.train, trip.platform ?? '—']);
      if (trip.delay !== null && trip.delay > 0) {
        const late = document.createElement('small');
        late.textContent = '+' + String(trip.delay) + '′';
        tr.cells[0]?.appendChild(late);
      }
      return tr;
    });
  }
  if (result.kind === 'parking') return parkingRows(result.rows, locale, labels);
  if (result.kind === 'votes') return voteBars(result.rows, labels, locale).map(barRow);
  if (result.kind === 'hike')
    return profileFacts(result.rows[0]!, labels, locale).rows.map((pair) => row([...pair], true));
  if (result.kind === 'waste') {
    const words = new Map([
      ['waste', labels.bags],
      ['cardboard', labels.cardboard],
      ['organic', labels.organic],
    ]);
    return result.rows.map((entry) =>
      row(
        [
          formatted(new Date(entry.date), locale, {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            timeZone: 'UTC',
          }),
          entry.waste.map((kind) => words.get(kind) ?? kind).join(' · '),
        ],
        true,
      ),
    );
  }
  const rate = result.rows[0];
  return rate
    ? [
        row([rate.per, 'CHF ' + rate.chf], true),
        row(
          [
            labels.month,
            formatted(new Date(rate.month + '-01T00:00:00Z'), locale, {
              month: 'long',
              year: 'numeric',
              timeZone: 'UTC',
            }),
          ],
          true,
        ),
        row([labels.by, labels.snb], true),
      ]
    : [];
}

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

/** HTML keeps the dated examples if JavaScript is unavailable. Requests are click-only. */
export function enableDemo(chat: HTMLElement): void {
  const turns = [...chat.querySelectorAll<HTMLElement>('.turn')];
  const topics = [...chat.querySelectorAll<HTMLButtonElement>('[data-turn]')];
  const controls = chat.querySelector<HTMLElement>('.prompts')!;
  const strip = controls.querySelector<HTMLElement>('.topics')!;
  const run = controls.querySelector<HTMLButtonElement>('[data-demo-run]')!;
  const notice = controls.querySelector<HTMLElement>('[role="status"]')!;
  const labels = readDemoLabels(readJsonAttribute(chat.dataset['labels']));
  if (!labels) return;
  const locale = chat.dataset['locale']!;
  const presentation = demoPresentation(chat);
  let selected = 0;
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

  /** One indicator glides under the active topic instead of each topic toggling its own line. */
  function placeIndicator() {
    const active = topics[selected]!;
    controls.style.setProperty('--topic-x', `${active.offsetLeft}px`);
    controls.style.setProperty('--topic-w', `${active.offsetWidth}px`);
    controls.style.setProperty('--topic-y', `${active.offsetTop + active.offsetHeight}px`);
  }
  /** A new layout moves the line at once; only choosing a topic glides. */
  function followLayout() {
    delete controls.dataset['indicator'];
    placeIndicator();
    void controls.offsetWidth;
    controls.dataset['indicator'] = '';
    hintMore();
  }
  function select(index: number) {
    selected = index;
    for (const [i, turn] of turns.entries()) turn.hidden = i !== index;
    for (const [i, button] of topics.entries())
      button.setAttribute('aria-pressed', String(i === index));
    placeIndicator();
    // Bring a topic that is partly out of the strip into view, without moving the page.
    const { offsetLeft, offsetWidth } = topics[index]!;
    strip.scrollTo({ left: offsetLeft - (strip.clientWidth - offsetWidth) / 2 });
  }
  /** On phones the topics scroll sideways; the fade says there are more to the right. */
  function hintMore() {
    const rest = strip.scrollWidth - strip.clientWidth - strip.scrollLeft;
    strip.toggleAttribute('data-more', rest > 1);
  }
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
        window.setTimeout(() => setState('idle'), 60_000);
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
  strip.addEventListener('scroll', hintMore, { passive: true });
  // A late font resizes the topics, not the full-width row, so watch both.
  const layout = new ResizeObserver(followLayout);
  for (const element of [controls, ...topics]) layout.observe(element);

  select(0);
  followLayout();
  // Last step: without it, the inline script in Demo.astro unfolds every recorded example.
  chat.dataset['ready'] = '';
}
