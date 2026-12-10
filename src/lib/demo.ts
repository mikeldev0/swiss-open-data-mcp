/**
 * Two real tool calls, recorded against the live providers on 2026-12-10 at 23:11 CET through
 * /mcp/full. The values are copied verbatim from the tool results; re-record rather than edit.
 */
export const recordedAt = '2026-12-10T23:11:51+01:00';

export const departures = {
  question: 'What are the next departures from Zürich HB?',
  tool: 'swiss_departures',
  source: 'https://transport.opendata.ch/',
  coverage: 'Switzerland',
  freshness: 'live',
  rows: [
    { line: 'S7', to: 'Rapperswil SG', time: '23:11', platform: '43/44', delay: 1 },
    { line: 'IR35', to: 'Chur', time: '23:12', platform: '6', delay: 1 },
    { line: 'S14', to: 'Hinwil', time: '23:12', platform: '33', delay: 0 },
  ],
} as const;

export const toilet = {
  question: 'Is there a wheelchair-accessible toilet near Basel SBB?',
  tool: 'swiss_basel_toilets',
  source: 'https://data.bs.ch/explore/dataset/100031/',
  coverage: 'Basel-Stadt only',
  freshness: 'published',
  answer: { name: 'Euroville Seite Bhf.', distance_m: 45, fee: 'kostenlos', eurokey: true },
} as const;
