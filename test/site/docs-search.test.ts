import { expect, it } from 'vitest';
import { searchDocs } from '@/lib/docs-search';
import { actionPhrases } from '@/mcp/discovery';
import { actionDocs, actionPath } from '@/lib/docs';
import { actionPurposes } from '@/i18n/reference';

const entries = actionDocs.map((action) => ({
  title: action.tool,
  description: action.description,
  section: action.category,
  path: actionPath(action.tool),
  terms: [actionPurposes[action.tool]?.es ?? '', ...action.params.map((p) => p.name)],
  phrases: actionPhrases(action.tool),
}));

it('preserves catalogue order on an empty query and matches localized headings without accents', () => {
  expect(searchDocs(entries, '', 4)).toEqual(entries.slice(0, 4));
  expect(searchDocs(entries, 'proximas salidas por parada')[0]?.title).toBe('swiss_departures');
  expect(searchDocs(entries, 'swiss_departures')[0]?.title).toBe('swiss_departures');
  expect(searchDocs(entries, 'swiss_departures qzxvbnm')).toEqual([]);
});
it.each([
  ['rubbish', 'swiss_zurich_waste_calendar'],
  ['trash', 'swiss_zurich_waste_calendar'],
  ['Abfall', 'swiss_zurich_waste_calendar'],
  ['tram', 'swiss_departures'],
  ['bus', 'swiss_departures'],
  ['votes', 'swiss_federal_vote_results'],
  ['law', 'swiss_federal_act_lookup'],
  ['Gesetz', 'swiss_federal_act_lookup'],
  ['loi', 'swiss_federal_act_lookup'],
  ['earthquake', 'swiss_seismic_events'],
  ['séisme', 'swiss_seismic_events'],
  ['snow', 'swiss_avalanche_bulletin'],
  ['Strom', 'swiss_household_electricity_tariff'],
  ['Wechselkurs', 'swiss_exchange_rates'],
  ['vélo', 'swiss_shared_mobility_nearby'],
  ['tariffs', 'swiss_household_electricity_tariff'],
])('finds an action from the everyday word %s', (word, tool) => {
  expect(searchDocs(entries, word).map((p) => p.title)).toContain(tool);
});
