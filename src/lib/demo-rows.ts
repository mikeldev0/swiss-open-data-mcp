import { swissTimeZone } from '@/constants/swiss';
import type { demoLabels } from '@/lib/demo';
import { parkingFreshness, type DemoResult } from '@/lib/demo-query';
import { parkingBar, profileFacts, voteBars, type Bar } from '@/lib/demo-visual';

type Labels = ReturnType<typeof demoLabels>;
type Rows<Kind extends DemoResult['kind']> = Extract<DemoResult, { kind: Kind }>['rows'];

function formatted(value: Date, locale: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(locale, { timeZone: swissTimeZone, ...options }).format(value);
}

/** A label followed by a Swiss date and time, with its time zone. */
export function dated(label: string, value: string, locale: string): string {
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

function parkingRow(record: Rows<'parking'>[number], locale: string, labels: Labels) {
  const tr = barRow(parkingBar(record, labels));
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
}

function commuteRows(trips: Rows<'commute'>, locale: string) {
  const time = (stamp: string) =>
    formatted(new Date(stamp), locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return trips.map((trip) => {
    const tr = row([time(trip.departs), time(trip.arrives), trip.train, trip.platform ?? '—']);
    if (trip.delay !== null && trip.delay > 0) {
      const late = document.createElement('small');
      late.textContent = '+' + String(trip.delay) + '′';
      tr.cells[0]?.appendChild(late);
    }
    return tr;
  });
}

function wasteRows(entries: Rows<'waste'>, locale: string, labels: Labels) {
  const words = new Map([
    ['waste', labels.bags],
    ['cardboard', labels.cardboard],
    ['organic', labels.organic],
  ]);
  return entries.map((entry) =>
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

function moneyRows([rate]: Rows<'money'>, locale: string, labels: Labels) {
  if (!rate) return [];
  const month = formatted(new Date(rate.month + '-01T00:00:00Z'), locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return [
    row([rate.per, 'CHF ' + rate.chf], true),
    row([labels.month, month], true),
    row([labels.by, labels.snb], true),
  ];
}

/** The table body of a refreshed answer. */
export function tableRows(
  result: DemoResult,
  locale: string,
  labels: Labels,
): HTMLTableRowElement[] {
  switch (result.kind) {
    case 'commute':
      return commuteRows(result.rows, locale);
    case 'parking':
      return result.rows.map((record) => parkingRow(record, locale, labels));
    case 'hike': {
      const [profile] = result.rows;
      return profileFacts(profile, labels, locale).rows.map((pair) => row([...pair], true));
    }
    case 'votes':
      return voteBars(result.rows, labels, locale).map(barRow);
    case 'waste':
      return wasteRows(result.rows, locale, labels);
    case 'money':
      return moneyRows(result.rows, locale, labels);
  }
}
