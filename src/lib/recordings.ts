import type { JsonObject } from '@/lib/json';
import { companyExample, departuresExample } from '@/constants/examples';
import { commute, money, waste } from '@/lib/demo';

/**
 * Answers recorded from real calls, shown on an action's docs page with their date and source.
 * Values are copied from the tool results; re-record rather than edit. An action without one shows
 * only how to call it.
 */
export interface Recording {
  tool: string;
  input: JsonObject;
  /** Local time of the call, Europe/Zurich. */
  recordedAt: string;
  source: string;
  columns: string[];
  rows: (string | number)[][];
}

export const recordings: Recording[] = [
  {
    tool: 'swiss_company_lookup',
    input: companyExample,
    recordedAt: '2026-12-13',
    source: 'https://register.ld.admin.ch/zefix/company/434694',
    columns: ['Legal name', 'UID', 'Registered seat', 'Canton'],
    rows: [['Swisscom AG', 'CHE102753938', 'Ittigen', 'BE']],
  },
  {
    // Recorded through the deployed /mcp endpoint.
    tool: 'swiss_departures',
    input: departuresExample,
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
