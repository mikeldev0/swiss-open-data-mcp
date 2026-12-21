import { expect, it, vi } from 'vitest';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import { directoryProfileForRequest } from '@/mcp/directory';
import { call, connectHttp, noUpstream } from '@test/helpers';
import fixtures from '@test/fixtures/federal-point-layers.json';
import recorded from '@test/fixtures/providers.json';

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
  const client = await connectHttp(new URL('/mcp/muse', host), {
    profile: 'muse-preview',
    fetcher: noUpstream,
  });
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
    const fetcher = vi.fn(noUpstream);
    const tracer = { observe: vi.fn(), send: vi.fn() };
    const path = platform === 'plugin' ? '/mcp/openai' : '/mcp/claude';
    const client = await connectHttp(new URL(path, host), { profile, fetcher, tracer });
    const { tools } = await client.listTools();
    expectPreviewDiscovery(tools, platform);
    for (const name of ['swiss_send_feedback', 'swiss_weather_forecast']) {
      const withheld = await call(client, name, {});
      expect(withheld.isError).toBe(true);
      expect(withheld.content[0]?.text).toContain('not found');
    }
    const radon = await call(client, 'swiss_map_layer_at_point', {
      layer: 'radon',
      latitude: fixtures.latitude,
      longitude: fixtures.longitude,
    });
    expect(radon.isError).toBe(true);
    expect(fetcher).not.toHaveBeenCalled();
    expect(tracer.send).not.toHaveBeenCalled();
    expect(tracer.observe).not.toHaveBeenCalled();
  },
);

it.each(['plugin', 'claude'] as const)(
  'keeps the %s allowlist intact and rejects direct calls to withheld tools',
  async (platform) => {
    const path = platform === 'plugin' ? '/mcp/openai' : '/mcp/claude';
    const withheld = [
      'swiss_river_latest',
      'swiss_crypto_quote',
      'swiss_transport_fare',
      'swiss_catalog_search',
    ];
    const fetcher = vi.fn(noUpstream);
    const enabled = { MCP_DIRECTORY_PREVIEW: 'both' };
    const approved = [...shared, 'swiss_weather_forecast']
      .filter((name) => platform === 'claude' || name !== 'swiss_zurich_toilets')
      .toSorted();
    for (const [origin, env, names] of [
      [publicHost, enabled, approved],
      [host, {}, approved],
      [host, enabled, expected],
    ] as const) {
      const url = new URL(path, origin);
      const profile = directoryProfileForRequest(platform, url.href, env);
      const client = await connectHttp(url, { profile, fetcher });
      const { tools } = await client.listTools();
      expect(tools.map(({ name }) => name).toSorted()).toEqual(names);
      const excluded = profile === platform ? [...withheld, ...previewOnly] : withheld;
      for (const name of excluded) {
        const unavailable = await call(client, name, {});
        expect(unavailable.isError).toBe(true);
        expect(unavailable.content[0]?.text).toContain('not found');
      }
    }
    expect(fetcher).not.toHaveBeenCalled();

    const { body, args } = recorded.swiss_river_stations;
    const full = await connectHttp(new URL('/mcp/full', publicHost), {
      profile: 'full',
      fetcher: async () => new Response(body),
    });
    const { tools } = await full.listTools();
    expect(
      tools.find(({ name }) => name === 'swiss_river_stations')?.annotations?.openWorldHint,
    ).toBe(true);
    const fullTools = tools.map(({ name }) => name);
    expect(fullTools).toEqual(expect.arrayContaining(withheld));
    const river = await call(full, 'swiss_river_stations', args);
    expect(river.isError).toBeFalsy();
    expect(river.structuredContent).toMatchObject({
      coverage: 'Switzerland, FOEN gauging stations',
      freshness: 'published',
    });
  },
);

it.each(['plugin-preview', 'plugin', 'claude'] as const)(
  'returns point-layer provenance and a safe source link on provider failure in %s',
  async (profile) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(fixtures.solar_roof.body))
      .mockRejectedValueOnce(new Error('synthetic private provider body'));
    const path = profile === 'claude' ? '/mcp/claude' : '/mcp/openai';
    const client = await connectHttp(
      new URL(path, profile === 'plugin-preview' ? host : publicHost),
      {
        profile,
        fetcher,
      },
    );
    const point = {
      layer: 'solar_roof',
      latitude: fixtures.latitude,
      longitude: fixtures.longitude,
    };
    const source =
      'https://opendata.swiss/en/dataset/eignung-von-hausdachern-fur-die-nutzung-von-sonnenenergie';
    const ok = await call(client, 'swiss_map_layer_at_point', point);
    expect(ok.structuredContent).toMatchObject({
      source,
      freshness: 'estimated',
      attribution: expect.stringMatching(/SFOE.*not a whole-building total/),
    });
    expect(JSON.parse(ok.content[0]!.text)).toEqual(ok.structuredContent);
    const unavailable = await call(client, 'swiss_map_layer_at_point', point);
    expect(unavailable.isError).toBe(true);
    expect(unavailable.content[0]?.text).toContain(source);
    expect(unavailable.content[0]?.text).not.toContain('synthetic private');
  },
);
