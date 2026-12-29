import { expect, it } from 'vitest';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import { directoryProfileForRequest } from '@/mcp/directory';
import { call, connect } from '@test/helpers';
const host = 'https://swiss-open-data-preview.example.workers.dev';
const publicHost = 'https://swissdatamcp.ch';
const shared = [
  'alemannic_wikipedia',
  'avalanche_bulletin',
  'basel_dog_areas',
  'basel_rhine_level',
  'basel_toilets',
  'company_lookup',
  'departures',
  'emsc_seismic_events',
  'elevation',
  'federal_act_lookup',
  'federal_act_versions',
  'food_product',
  'geo_search',
  'health_financing',
  'household_electricity_tariff',
  'map_layer_at_point',
  'municipality_lookup',
  'parliament_search',
  'place_names',
  'postal_codes',
  'river_stations',
  'shared_mobility_nearby',
  'station_events',
  'sun_times',
  'trail_closures',
  'transport_connections',
  'weather_now',
  'weather_stations_nearby',
  'zurich_lake_weather',
  'zurich_toilets',
  'zurich_waste_calendar',
].map((action) => `swiss_${action}`);
const previewOnly = ['swiss_electricity_spot_price'];
const expected = [...shared, ...previewOnly].toSorted();

it('limits Muse discovery to the reviewed reads without the Zürich toilet feed or other preview tools', async () => {
  const client = await connect('muse-preview');
  const { tools } = await client.listTools();
  expect(tools.map(({ name }) => name).toSorted()).toEqual(
    shared.filter(
      (name) =>
        ![
          'swiss_basel_rhine_level',
          'swiss_zurich_lake_weather',
          'swiss_zurich_toilets',
          'swiss_emsc_seismic_events',
          'swiss_river_stations',
          'swiss_station_events',
        ].includes(name),
    ),
  );
});

it('keeps approval baselines even with the flag on the public host and allows per-profile reversion in preview', () => {
  for (const profile of ['claude', 'plugin'] as const) {
    expect(directoryProfileForRequest(profile, publicHost, { MCP_DIRECTORY_PREVIEW: 'both' })).toBe(
      profile,
    );
    expect(directoryProfileForRequest(profile, host, {})).toBe(profile);
    expect(directoryProfileForRequest(profile, host, { MCP_DIRECTORY_PREVIEW: 'true' })).toBe(
      profile,
    );
    expect(
      directoryProfileForRequest(profile, host.replace('https:', 'http:'), {
        MCP_DIRECTORY_PREVIEW: 'both',
      }),
    ).toBe(profile);
    expect(directoryProfileForRequest(profile, host, { MCP_DIRECTORY_PREVIEW: profile })).toBe(
      `${profile}-preview`,
    );
  }
  expect(directoryProfileForRequest('plugin', host, { MCP_DIRECTORY_PREVIEW: 'claude' })).toBe(
    'plugin',
  );
  expect(directoryProfileForRequest('claude', host, { MCP_DIRECTORY_PREVIEW: 'plugin' })).toBe(
    'claude',
  );
  expect(
    directoryProfileForRequest('plugin', 'https://swiss-open-data-mcp.example.workers.dev', {
      MCP_DIRECTORY_PREVIEW: 'both',
    }),
  ).toBe('plugin');
});

function expectPreviewDiscovery(tools: Tool[], platform: 'plugin' | 'claude') {
  expect(tools.map((tool) => tool.name).toSorted()).toEqual(expected);
  for (const tool of tools) {
    expect(tool.annotations).toMatchObject({
      title: expect.stringMatching(/\S+\s+\S+/),
      readOnlyHint: true,
      destructiveHint: false,
      openWorldHint: tool.name !== 'swiss_river_stations',
    });
    expect(tool.inputSchema.additionalProperties).toBe(false);
    expect(tool.inputSchema.properties).not.toHaveProperty('telemetry');
  }
  const layer = tools.find(({ name }) => name === 'swiss_map_layer_at_point');
  expect(layer?.inputSchema.properties?.layer).toMatchObject({
    enum: ['solar_roof', 'building_zone'],
  });
  const trail = tools.find(({ name }) => name === 'swiss_trail_closures')!.inputSchema;
  if (platform === 'plugin') {
    expect(trail.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
    expect(trail.properties?.bbox).toHaveProperty('prefixItems');
  } else {
    expect(trail.properties?.bbox).not.toHaveProperty('prefixItems');
  }
}

it.each(['plugin', 'claude'] as const)(
  'has exactly the audited read-only tools in the %s preview',
  async (platform) => {
    const profile = directoryProfileForRequest(platform, host, { MCP_DIRECTORY_PREVIEW: 'both' });
    const client = await connect(profile);
    const { tools } = await client.listTools();
    expectPreviewDiscovery(tools, platform);
    for (const name of ['swiss_send_feedback', 'swiss_weather_forecast']) {
      const withheld = await call(client, name, {});
      expect(withheld.isError).toBe(true);
      expect(withheld.content[0]?.text).toContain('not found');
    }
  },
);
