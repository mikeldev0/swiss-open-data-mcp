import { expect, it } from 'vitest';
import { call, connect } from '@test/helpers';
const blockedNames = [
  'swiss_send_feedback',
  'swiss_query_source',
  'swiss_catalog_search',
  'swiss_crypto_quote',
  'swiss_river_latest',
  'swiss_electricity_spot_price',
  'swiss_transport_fare',
  'swiss_policy_rate',
];

it('lists only reviewed actions with stable read-only metadata and isolates them from other profiles', async () => {
  const claude = await connect('claude');
  const full = await connect('full');
  const { tools } = await claude.listTools();
  const names = tools.map(({ name }) => name);
  expect(names.toSorted()).toEqual([
    'swiss_alemannic_wikipedia',
    'swiss_avalanche_bulletin',
    'swiss_basel_dog_areas',
    'swiss_basel_rhine_level',
    'swiss_basel_toilets',
    'swiss_company_lookup',
    'swiss_departures',
    'swiss_elevation',
    'swiss_emsc_seismic_events',
    'swiss_federal_act_lookup',
    'swiss_federal_act_versions',
    'swiss_food_product',
    'swiss_geo_search',
    'swiss_health_financing',
    'swiss_household_electricity_tariff',
    'swiss_map_layer_at_point',
    'swiss_municipality_lookup',
    'swiss_parliament_search',
    'swiss_place_names',
    'swiss_postal_codes',
    'swiss_river_stations',
    'swiss_shared_mobility_nearby',
    'swiss_station_events',
    'swiss_sun_times',
    'swiss_trail_closures',
    'swiss_transport_connections',
    'swiss_weather_forecast',
    'swiss_weather_now',
    'swiss_weather_stations_nearby',
    'swiss_zurich_lake_weather',
    'swiss_zurich_toilets',
    'swiss_zurich_waste_calendar',
  ]);
  const { tools: fullTools } = await full.listTools();
  expect(names.filter((name) => name !== 'swiss_emsc_seismic_events').toSorted()).toEqual(
    fullTools
      .map(({ name }) => name)
      .filter((name) => names.includes(name))
      .toSorted(),
  );
  expect(claude.getInstructions()).not.toContain('Braintrust');
  for (const tool of tools) {
    expect(tool.name.length).toBeLessThanOrEqual(64);
    expect(tool.description).toBeTruthy();
    expect(tool.annotations).toMatchObject({
      title: expect.stringMatching(/\S+\s+\S+/),
      readOnlyHint: true,
      destructiveHint: false,
    });
    expect(tool.inputSchema.additionalProperties).toBe(false);
    expect(tool.inputSchema.properties).not.toHaveProperty('telemetry');
  }
  for (const name of blockedNames) {
    const blocked = await call(claude, name, {});
    expect(blocked.isError).toBe(true);
    expect(blocked.content[0]?.text).toContain('not found');
  }
  const extra = await call(claude, 'swiss_postal_codes', {
    postcode: '8001',
    telemetry: { intent: 'lookup' },
  });
  expect(extra.isError).toBe(true);
});
