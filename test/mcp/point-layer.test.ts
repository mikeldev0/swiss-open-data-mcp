import { expect, it, vi } from 'vitest';
import { call, connect } from '@test/helpers';
import fixtures from '@test/fixtures/federal-point-layers.json';

const point = { latitude: fixtures.latitude, longitude: fixtures.longitude };
const cases = [
  {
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
  'maps recorded $layer attributes at the exact point on both profiles',
  async ({ layer, expected }) => {
    const fixture = fixtures[layer];
    const fetcher = vi.fn<typeof fetch>(async () => Response.json(fixture.body));
    const lite = await connect(fetcher);
    const full = await connect(fetcher, 'full');
    const params = { layer, ...point };
    const gateway = await call(lite, 'swiss_query_source', {
      source: 'geo-layers',
      operation: 'at_point',
      params,
    });
    const direct = await call(full, 'swiss_map_layer_at_point', params);
    expect(gateway.structuredContent).toEqual(direct.structuredContent);
    expect(direct.structuredContent).toEqual({
      source: 'https://docs.geo.admin.ch/',
      coverage: 'Switzerland',
      freshness: 'estimated',
      data: [expected],
    });
    // The sample attributes came from a buffered query, not an exact-point recording.
    const expectedUrl = new URL(fixture.request);
    expectedUrl.searchParams.set('tolerance', '0');
    expect(fetcher.mock.calls.map(([url]) => String(url))).toEqual([
      expectedUrl.href,
      expectedUrl.href,
    ]);
  },
);

it('distinguishes invalid input, no matches and missing attributes', async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementationOnce(async (input) => {
      const exactPoint = new URL(String(input)).searchParams.get('tolerance') === '0';
      return Response.json(exactPoint ? { results: [] } : fixtures.solar_roof.body);
    })
    .mockResolvedValueOnce(Response.json({ results: [{ attributes: {} }] }));
  const client = await connect(fetcher, 'full');
  const invoke = (layer: string) => call(client, 'swiss_map_layer_at_point', { ...point, layer });
  expect((await invoke('not_in_the_allowlist')).isError).toBe(true);
  expect(fetcher).not.toHaveBeenCalled();
  expect((await invoke('solar_roof')).structuredContent?.data).toEqual([]);
  expect((await invoke('solar_roof')).isError).toBe(true);
});
