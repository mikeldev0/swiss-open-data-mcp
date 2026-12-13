import { commute, money, waste } from '@/lib/demo';

/**
 * Answers recorded from real calls, shown on an action's docs page with their date and source.
 * Values are copied from the tool results; re-record rather than edit. An action without one shows
 * only how to call it.
 */
export interface Recording {
  tool: string;
  input: Record<string, unknown>;
  /** Local time of the call, Europe/Zurich. */
  recordedAt: string;
  source: string;
  columns: string[];
  rows: (string | number)[][];
}

export const recordings: Recording[] = [
  {
    // Recorded provider responses replayed through the branch MCP handler (see test fixture).
    tool: 'swiss_weather_forecast',
    input: { locality: 'Zürich', date: '2026-12-14', hour: 18 },
    recordedAt: '2026-12-13 23:11',
    source: 'https://api.met.no/weatherapi/locationforecast/2.0/documentation',
    columns: ['UTC', '°C', 'm/s', 'mm (1 h)'],
    rows: [['2026-12-14 17:00', 4.3, 1.8, 0]],
  },
  {
    // Recorded through the deployed /mcp endpoint.
    tool: 'swiss_departures',
    input: { station: 'Zürich HB', limit: 3 },
    recordedAt: '2026-12-13 18:05',
    source: 'https://transport.opendata.ch/',
    columns: ['Departure', 'Train', 'To', 'Platform', 'Delay (min)'],
    rows: [
      ['18:06', 'IR 16', 'Bern', '14', 0],
      ['18:07', 'IC 3', 'Chur', '10', 1],
      ['18:07', 'S 9', 'Schaffhausen', '41/42', 0],
    ],
  },
  {
    tool: commute.tool,
    input: commute.input,
    recordedAt: '2026-12-10 23:45',
    source: commute.source,
    columns: ['Departs', 'Arrives', 'Train', 'Platform', 'Delay (min)'],
    rows: commute.rows.map((r) => [r.departs, r.arrives, r.train, r.platform, r.delay]),
  },
  {
    tool: waste.tool,
    input: waste.input,
    recordedAt: '2026-12-10 23:45',
    source: waste.source,
    columns: ['Date', 'Collection'],
    rows: waste.rows.map((r) => [r.date, r.waste.join(', ')]),
  },
  {
    tool: money.tool,
    input: money.input,
    recordedAt: '2026-12-10 23:45',
    source: money.source,
    columns: ['Month', 'CHF', 'Per'],
    rows: [[money.answer.month, money.answer.chf, money.answer.per]],
  },
];
