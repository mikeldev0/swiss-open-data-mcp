import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { expect, it, vi } from 'vitest';
import { handleMcp } from '../../src/mcp/handler';
import type { Profile } from '../../src/mcp/names';
import fixtures from '../fixtures/federal-point-layers.json';

async function openClient(profile: Profile, fetcher: typeof fetch) {
  const url = new URL(profile === 'lite' ? '/mcp' : '/mcp/full', 'https://swiss-mcp.test');
  const client = new Client({ name: 'geo-contract-test', version: '1' });
  await client.connect(
    new StreamableHTTPClientTransport(url, {
      fetch: (input, init) => handleMcp(new Request(input, init), { profile, fetcher }),
    }),
  );
  return client;
}
const point = { latitude: fixtures.latitude, longitude: fixtures.longitude };
const cases = [
  {
    profile: 'lite',
    layer: 'solar_roof',
    expected: {
      suitability: 'Mean',
      roof_area_m2: 1,
      electricity_kwh_per_year: 209,
      orientation_deg: -96,
      tilt_deg: 66,
    },
  },
  {
    profile: 'full',
    layer: 'building_zone',
    expected: {
      municipality: 'Bern',
      canton: 'BE',
      zone_de: 'Zentrumszonen',
      zone_fr: 'Zones centrales',
    },
  },
] as const;
it.each(cases)(
  'replays the recorded $layer result through $profile HTTP',
  async ({ profile, layer, expected }) => {
    const fixture = fixtures[layer];
    const fetcher = vi.fn<typeof fetch>(async () => Response.json(fixture.body));
    const client = await openClient(profile, fetcher);
    try {
      const params = { layer, ...point };
      const result = await client.callTool(
        profile === 'lite'
          ? {
              name: 'swiss_query_source',
              arguments: { source: 'geo-layers', operation: 'at_point', params },
            }
          : { name: 'swiss_map_layer_at_point', arguments: params },
      );
      expect(result.structuredContent).toEqual({
        source: 'https://docs.geo.admin.ch/',
        coverage: 'Switzerland',
        freshness: 'estimated',
        data: [expected],
      });
      expect(fetcher).toHaveBeenCalledTimes(1);
      const request = new URL(String(fetcher.mock.calls[0]![0]));
      const recorded = new URL(fixture.request);
      expect(request.origin + request.pathname).toBe(recorded.origin + recorded.pathname);
      expect(Object.fromEntries(request.searchParams)).toEqual(
        Object.fromEntries(recorded.searchParams),
      );
    } finally {
      await client.close();
    }
  },
);

it('does not fetch an unregistered layer or treat missing attributes as a successful estimate', async () => {
  // Deliberately synthetic: a schema drift scenario, not a recorded provider response.
  const fetcher = vi.fn<typeof fetch>(async () => Response.json({ results: [{ attributes: {} }] }));
  const client = await openClient('full', fetcher);
  const invoke = (layer: string) =>
    client.callTool({ name: 'swiss_map_layer_at_point', arguments: { ...point, layer } });
  try {
    expect((await invoke('not_in_the_allowlist')).isError).toBe(true);
    expect(fetcher).not.toHaveBeenCalled();
    expect((await invoke('solar_roof')).isError).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
  } finally {
    await client.close();
  }
});
