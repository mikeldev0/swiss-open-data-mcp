/**
 * Three questions someone moving to Switzerland asks, recorded against the live providers on
 * 2026-12-10 at 23:45 CET through /mcp/full. The values are copied verbatim from the tool results;
 * re-record rather than edit.
 */
export const recordedAt = '2026-12-10T23:45:23+01:00';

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
    { date: 'Fri 11 Dec', waste: 'Rubbish bags' },
    { date: 'Tue 15 Dec', waste: 'Rubbish bags' },
    { date: 'Thu 17 Dec', waste: 'Cardboard · Organic' },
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
    month: 'November 2026',
    chf: '0.91978',
    per: 'EUR 1',
    publisher: 'Swiss National Bank',
  },
} as const;
