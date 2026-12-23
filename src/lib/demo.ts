import { commuteInput, wasteInput } from '@/constants/examples';
import { isJsonObject, type JsonValue } from '@/lib/json';
import type { Messages } from '@/i18n/messages';

/**
 * Words (questions, coverage, waste kinds, publisher) are translated in src/i18n/messages.ts;
 * dates and months are formatted per locale from the recorded ISO values.
 *
 * Questions someone moving to Switzerland asks. The first three were recorded against the live providers on
 * 2026-12-10 at 23:45 CET through /mcp/full. The values are copied verbatim from the tool results;
 * re-record rather than edit.
 */
export const commute = {
  question: `How do I get from ${commuteInput.from} to ${commuteInput.to}?`,
  tool: 'swiss_transport_connections',
  input: commuteInput,
  source: 'https://transport.opendata.ch/',
  coverage: 'Switzerland',
  freshness: 'live',
  recordedAt: '2026-12-10',
  rows: [
    { departs: '23:46', arrives: '00:08', train: 'S12', platform: '43/44', delay: 1 },
    { departs: '23:55', arrives: '00:19', train: 'S8', platform: '34', delay: 0 },
    { departs: '00:08', arrives: '00:32', train: 'RE8', platform: '33', delay: 1 },
  ],
} as const;

export const waste = {
  question: `When is rubbish collected in Zürich ${wasteInput.zip}?`,
  tool: 'swiss_zurich_waste_calendar',
  input: wasteInput,
  source: 'https://openerz.metaodi.ch/',
  coverage: 'City of Zürich',
  freshness: 'published',
  recordedAt: '2026-12-10',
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
  recordedAt: '2026-12-10',
  answer: {
    month: '2026-11',
    chf: '0.91978',
    per: 'EUR 1',
  },
} as const;

// Three visual answers, recorded the same way through the deployed /mcp/full on 2026-12-21 at 20:55 UTC.
export const parking = {
  tool: 'swiss_basel_parking',
  // Basel SBB station.
  input: { latitude: 47.5476, longitude: 7.5896, limit: 5 },
  source: 'https://data.bs.ch/explore/dataset/100088/',
  freshness: 'live',
  recordedAt: '2026-12-21',
  rows: [
    { name: 'Centralbahn', free: 231, total: 287 },
    { name: 'Bahnhof Süd', free: 87, total: 100 },
    { name: 'Post Basel', free: 77, total: null },
    { name: 'Elisabethen', free: 647, total: 840 },
    { name: 'Aeschen', free: 80, total: 95 },
  ],
} as const;

export const hike = {
  tool: 'swiss_elevation_profile',
  // Grindelwald, Alpiglen and Kleine Scheidegg.
  input: {
    points: [
      { latitude: 46.6242, longitude: 8.0414 },
      { latitude: 46.5998, longitude: 8.0028 },
      { latitude: 46.5847, longitude: 7.9607 },
    ],
    samples: 40,
  },
  source: 'https://docs.geo.admin.ch/access-data/get-elevation-profile.html',
  freshness: 'published',
  recordedAt: '2026-12-21',
  answer: {
    distance: 7650,
    ascent: 1216,
    descent: 210,
    // Distance along the line and elevation, both in metres.
    points: [
      [0, 1048.6],
      [193, 1031.8],
      [386, 1003.4],
      [579, 974.2],
      [772, 956],
      [1003, 953.8],
      [1196, 966.3],
      [1389, 985.3],
      [1582, 1042.5],
      [1775, 1082.2],
      [1968, 1124.8],
      [2161, 1186.8],
      [2354, 1242.8],
      [2547, 1319.7],
      [2739, 1311.6],
      [2971, 1364.4],
      [3164, 1451.7],
      [3357, 1465.9],
      [3550, 1516.4],
      [3743, 1569.5],
      [3936, 1618.3],
      [4128, 1634.2],
      [4319, 1620.2],
      [4510, 1622.6],
      [4702, 1591.5],
      [4931, 1618.6],
      [5123, 1650.3],
      [5314, 1705.8],
      [5506, 1762.6],
      [5697, 1806],
      [5889, 1818.2],
      [6080, 1850.3],
      [6271, 1858.8],
      [6463, 1861],
      [6654, 1866],
      [6884, 1912.2],
      [7075, 1973.9],
      [7267, 2010.9],
      [7458, 2043.5],
      [7650, 2055.2],
    ],
  },
} as const;

export const votes = {
  tool: 'swiss_federal_vote_results',
  input: { date: '2024-06-09' },
  source:
    'https://opendata.swiss/en/dataset/echtzeitdaten-am-abstimmungstag-zu-eidgenoessischen-abstimmungsvorlagen',
  freshness: 'published',
  recordedAt: '2026-12-21',
  // The FSO's proposal number, the national yes share in percent and the outcome.
  rows: [
    { id: 6670, yes: 44.528129659, accepted: false },
    { id: 6680, yes: 37.227149655, accepted: false },
    { id: 6690, yes: 26.268903533, accepted: false },
    { id: 6700, yes: 68.720278081, accepted: true },
  ],
} as const;

const labelKeys = {
  checked: 'demoChecked',
  publishedAt: 'demoPublishedAt',
  fetchedAt: 'demoFetchedAt',
  stale: 'demoStale',
  mixed: 'demoMixed',
  unverified: 'demoUnverified',
  noDate: 'demoNoDate',
  live: 'live',
  published: 'published',
  estimated: 'estimated',
  previous: 'demoPrevious',
  loading: 'demoLoading',
  empty: 'demoEmpty',
  error: 'demoError',
  limited: 'demoLimited',
  bags: 'wasteBags',
  cardboard: 'wasteCardboard',
  organic: 'wasteOrganic',
  paper: 'wastePaper',
  mobile: 'wasteMobile',
  special: 'wasteSpecial',
  month: 'thMonth',
  by: 'thBy',
  snb: 'snb',
  free: 'parkFree',
  distance: 'hikeDistance',
  climb: 'hikeClimb',
  elevation: 'hikeElevation',
  slope: 'hikeSlope',
  accepted: 'voteAccepted',
  rejected: 'voteRejected',
  6670: 'votePremiums',
  6680: 'voteCostBrake',
  6690: 'voteFreedom',
  6700: 'voteElectricity',
} as const satisfies Record<string | number, keyof Messages>;

type Labels = Record<keyof typeof labelKeys, string>;

export function demoLabels(text: Messages): Labels {
  // Object.fromEntries cannot infer that it preserves every key in the translation map.
  return Object.fromEntries(
    Object.entries(labelKeys).map(([id, key]) => [id, text[key]]),
  ) as Labels;
}

function isDemoLabels(value: JsonValue | undefined): value is Labels {
  return (
    isJsonObject(value) && Object.keys(labelKeys).every((key) => typeof value[key] === 'string')
  );
}

export function readDemoLabels(value: JsonValue | undefined): Labels | undefined {
  return isDemoLabels(value) ? value : undefined;
}
