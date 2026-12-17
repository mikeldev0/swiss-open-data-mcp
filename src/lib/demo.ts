import type { Messages } from '@/i18n/messages';

/**
 * Words (questions, coverage, waste kinds, publisher) are translated in src/i18n/messages.ts;
 * dates and months are formatted per locale from the recorded ISO values.
 *
 * Three questions someone moving to Switzerland asks, recorded against the live providers on
 * 2026-12-10 at 23:45 CET through /mcp/full. The values are copied verbatim from the tool results;
 * re-record rather than edit.
 */
export const commute = {
  question: 'How do I get from Zürich HB to Winterthur?',
  tool: 'swiss_transport_connections',
  input: { from: 'Zürich HB', to: 'Winterthur', limit: 3 },
  source: 'https://transport.opendata.ch/',
  coverage: 'Switzerland',
  freshness: 'live',
  rows: [
    { departs: '23:46', arrives: '00:08', train: 'S12', platform: '43/44', delay: 1 },
    { departs: '23:55', arrives: '00:19', train: 'S8', platform: '34', delay: 0 },
    { departs: '00:08', arrives: '00:32', train: 'RE8', platform: '33', delay: 1 },
  ],
} as const;

export const waste = {
  question: 'When is rubbish collected in Zürich 8004?',
  tool: 'swiss_zurich_waste_calendar',
  input: { zip: '8004', limit: 10 },
  source: 'https://openerz.metaodi.ch/',
  coverage: 'City of Zürich',
  freshness: 'published',
  // The next collections after the day of recording, as returned (dates are local).
  rows: [
    { date: '2026-12-11', waste: ['waste'] },
    { date: '2026-12-15', waste: ['waste'] },
    { date: '2026-12-17', waste: ['cardboard', 'organic'] },
  ],
} as const;

export const money = {
  question: 'How many francs is one euro?',
  tool: 'swiss_exchange_rates',
  input: { currency: 'EUR', months: 1 },
  source: 'https://data.snb.ch/en/topics/ziredev/cube/devkum',
  coverage: 'Switzerland',
  freshness: 'published',
  answer: {
    month: '2026-11',
    chf: '0.91978',
    per: 'EUR 1',
  },
} as const;

export function demoLabels(text: Messages) {
  return {
    checked: text.demoChecked,
    previous: text.demoPrevious,
    loading: text.demoLoading,
    empty: text.demoEmpty,
    error: text.demoError,
    limited: text.demoLimited,
    bags: text.wasteBags,
    cardboard: text.wasteCardboard,
    organic: text.wasteOrganic,
    month: text.thMonth,
    by: text.thBy,
    snb: text.snb,
  };
}
