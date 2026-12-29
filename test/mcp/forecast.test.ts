import { expect, it } from 'vitest';
import { hourlyForecast } from '@/mcp/sources/forecast';
import { findActions } from '@/mcp/discovery';
it('finds forecast rather than an observation for a future Swiss weather question', () => {
  expect(findActions('¿Qué tiempo hará mañana en Zürich a las 18?', 1)[0]?.tool).toBe(
    'swiss_weather_forecast',
  );
  expect(findActions('current weather at station BER', 1)[0]?.tool).toBe('swiss_weather_now');
});
it('accepts a full day and rejects malformed final hours', () => {
  const params = { locality: 'Zürich', hour: 0 };
  expect(hourlyForecast.input.safeParse({ ...params, end_hour: 23 }).success).toBe(true);
  for (const end_hour of [-1, 1.5, 24, '16', null]) {
    expect(hourlyForecast.input.safeParse({ ...params, end_hour }).success).toBe(false);
  }
});
it.each([
  'Will it rain in Zürich tomorrow at 18:00?',
  'Weather: forecast temperature for Bern',
  '¿Qué tiempo hará en Zúrich entre las 15:00 y las 18:00?',
  'Wie wird das Wetter morgen in Zürich?',
  'Météo demain à Lausanne',
  'Che tempo farà domani a Lugano?',
  'Tiempo mañana en Berna',
  'Previsiun per Turitg',
])('routes a forecast request, not an observation: %s', (query) => {
  expect(findActions(query, 1)[0]?.tool).toBe('swiss_weather_forecast');
});
