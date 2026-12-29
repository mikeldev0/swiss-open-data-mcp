import { expect, it } from 'vitest';
import { findActions } from '@/mcp/discovery';
it.each([
  ['free parking near Zürich HB', 'swiss_zurich_parking'],
  ['Parkhaus mit freien Parkplätzen in Zürich', 'swiss_zurich_parking'],
  ['free parking Basel', 'swiss_basel_parking'],
  ['Lake Zürich water temperature', 'swiss_zurich_lake_weather'],
  ['Wie warm ist der Zürichsee?', 'swiss_zurich_lake_weather'],
])('finds %j', (question, tool) => {
  expect(findActions(question, 3)[0]?.tool).toBe(tool);
});

it('does not offer Zürich car parks for another city', () => {
  expect(findActions('free parking in Basel', 5).map((a) => a.tool)).not.toContain(
    'swiss_zurich_parking',
  );
});
it('keeps Basel parking out of other cities', () => {
  expect(findActions('parking in Bern', 5).map((a) => a.tool)).not.toContain('swiss_basel_parking');
});
it.each([
  'Avalanche danger near Davos?',
  'Lawinengefahr in Davos',
  'Bulletin des avalanches',
  'Pericolo valanghe',
  'Privel da lavinas',
  '¿Hay peligro de aludes en Davos?',
])('discovers the bulletin for %s', (query) => {
  expect(findActions(query, 1)[0]?.tool).toBe('swiss_avalanche_bulletin');
});
