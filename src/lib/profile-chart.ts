import {
  kilometres,
  metres,
  plotProfile,
  profileArea,
  profileLine,
  profileReading,
  type Profile,
} from '@/lib/demo-visual';

type Tick = { value: number; at: number };

function drawTicks(axis: HTMLElement, side: 'top' | 'left', ticks: Tick[], text: string[]) {
  axis.replaceChildren(
    ...ticks.map(({ at }, i) => {
      const tick = document.createElement('span');
      tick.style[side] = `${at}%`;
      tick.textContent = text[i] ?? '';
      return tick;
    }),
  );
}

/** Redraws the line and its axes with a refreshed profile. */
export function drawProfile(figure: HTMLElement, profile: Profile, locale: string): void {
  const plot = plotProfile(profile);
  const line = profileLine(plot);
  figure.dataset['profile'] = JSON.stringify(profile);
  figure.querySelector('[data-line]')?.setAttribute('d', line);
  figure.querySelector('[data-area]')?.setAttribute('d', profileArea(line));
  figure.querySelector<HTMLInputElement>('input')!.max = String(profile.points.length - 1);
  drawTicks(
    figure.querySelector('[data-elevations]')!,
    'top',
    plot.elevations,
    plot.elevations.map(({ value }) => metres(value, locale)),
  );
  drawTicks(
    figure.querySelector('[data-distances]')!,
    'left',
    plot.distances,
    plot.distances.map(({ value }) => kilometres(value, locale)),
  );
}

/**
 * Reads the chart point by point. A native range input over the plot brings the keyboard, touch
 * and screen readers; the mouse only needs to pass over it.
 */
export function readProfile(figure: HTMLElement, locale: string): void {
  const range = figure.querySelector<HTMLInputElement>('input')!;
  const cursor = figure.querySelector<HTMLElement>('.cursor')!;
  const values = cursor.querySelectorAll('dd');

  function show() {
    const profile: Profile = JSON.parse(figure.dataset['profile']!);
    const index = Number(range.value);
    const point = plotProfile(profile).points[index];
    if (!point) return;
    const reading = profileReading(profile, index, locale);
    for (const [i, value] of reading.entries()) values[i]!.textContent = value;
    range.setAttribute('aria-valuetext', reading.join(', '));
    cursor.style.setProperty('--x', `${point.x}%`);
    cursor.style.setProperty('--y', `${point.y}%`);
    cursor.dataset['side'] = point.x > 50 ? 'left' : 'right';
    cursor.hidden = false;
  }
  function hide() {
    if (!range.matches(':focus-visible')) cursor.hidden = true;
  }

  range.hidden = false;
  range.addEventListener('pointermove', (event) => {
    const { left, width } = range.getBoundingClientRect();
    range.value = String(Math.round(((event.clientX - left) / width) * Number(range.max)));
    show();
  });
  range.addEventListener('input', show);
  range.addEventListener('focus', () => {
    if (range.matches(':focus-visible')) show();
  });
  range.addEventListener('pointerleave', hide);
  range.addEventListener('blur', () => {
    cursor.hidden = true;
  });
}
