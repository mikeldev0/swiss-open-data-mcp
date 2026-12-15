import { describe, expect, it, vi } from 'vitest';
import { maxProviderBytes, type Fetcher } from '@/mcp/http';
import { call, connectHttp, noUpstream } from '@test/helpers';

const endpoint = new URL('https://swiss-mcp.test/mcp/claude');
const dataset = 'https://data.stadt-zuerich.ch/dataset/geo_zueri_wc';
const tool = 'swiss_zurich_toilets';
const location = { latitude: 47.378177, longitude: 8.540192 };
const toilet = (name: string, lon: number, kategorie: string) => ({
  geometry: { type: 'Point', coordinates: [lon, location.latitude] },
  properties: { name, adresse: null, kategorie, oeffnungsz: null },
});
const accessible = toilet('Accessible', 8.541, 'WC (rollstuhlgängig)');
const ordinary = toilet('Ordinary', 8.54, 'WC (nicht rollstuhlgängig)');
const unknown = toilet('Unknown', 8.54, 'Other category');
const badGeometry = { ...accessible, geometry: null };
const body = (...features: unknown[]) => ({ type: 'FeatureCollection', features });

async function lookup(fetcher: Fetcher, args: Record<string, unknown> = {}) {
  const client = await connectHttp(endpoint, { profile: 'claude', fetcher });
  return call(client, tool, { ...location, ...args });
}

describe('Zürich toilets', () => {
  it.each([
    {
      filter: {},
      layers: 'poi_zueriwc_rs_view,poi_zueriwc_mobil_rs_view',
      facilities: [{ name: 'Accessible', wheelchair_accessible: true }],
    },
    {
      filter: { accessible_only: false },
      layers:
        'poi_zueriwc_view,poi_zueriwc_rs_view,poi_zueriwc_mobil_view,poi_zueriwc_mobil_rs_view',
      facilities: [
        { name: 'Ordinary', wheelchair_accessible: false },
        { name: 'Accessible', wheelchair_accessible: true },
      ],
    },
  ])(
    'returns nearby facilities for the selected layers without forwarding the point',
    async ({ filter, layers, facilities }) => {
      const far = toilet('Far', 8.62, 'Mobile Toiletten (rollstuhlgängig)');
      const res = await lookup(async (input) => {
        const url = new URL(String(input));
        expect(url.hostname).toBe('www.ogd.stadt-zuerich.ch');
        expect(url.searchParams.get('TYPENAME')).toBe(layers);
        expect(url.search).not.toContain(String(location.latitude));
        expect(url.search).not.toContain(String(location.longitude));
        return Response.json(body(accessible, ordinary, far, badGeometry, unknown));
      }, filter);
      expect(res.structuredContent).toMatchObject({
        source: dataset,
        coverage: 'City of Zürich only',
        freshness: 'published',
      });
      const data = res.structuredContent?.data as Record<string, unknown>[];
      expect(
        data.map(({ name, wheelchair_accessible }) => ({ name, wheelchair_accessible })),
      ).toEqual(facilities);
    },
  );

  it.each([{ features: [] }, { features: [toilet('Far', 8.62, 'WC (rollstuhlgängig)')] }])(
    'returns an empty result for a valid feed with no nearby records',
    async ({ features }) => {
      const res = await lookup(async () => Response.json(body(...features)));
      expect(res.structuredContent?.data).toEqual([]);
    },
  );

  it('rejects invalid coordinates before contacting the provider', async () => {
    const fetcher = vi.fn(noUpstream);
    const res = await lookup(fetcher, { latitude: 8.54 });
    expect(fetcher).not.toHaveBeenCalled();
    expect(res.isError).toBe(true);
    expect(res.content[0]).toMatchObject({ type: 'text', text: expect.stringMatching(/latitude/) });
  });

  it.each([
    { response: () => Response.json(body(badGeometry, unknown)), reason: 'invalid_data' },
    { response: () => Response.json(body(ordinary)), reason: 'invalid_data' },
    { response: () => Response.json({ features: [] }), reason: 'invalid_data' },
    {
      response: () => new Response('<ExceptionReport>redact this</ExceptionReport>'),
      reason: 'invalid_data',
    },
    { response: () => new Response(null), reason: 'invalid_data' },
    {
      response: () => {
        throw new DOMException('redact this', 'TimeoutError');
      },
      reason: 'timeout',
    },
    {
      response: () => {
        throw new Error('redact this');
      },
      reason: 'network',
    },
  ])(
    'classifies unavailable data as $reason without exposing internal details',
    async ({ response, reason }) => {
      const res = await lookup(async () => response());
      expect(res).toMatchObject({
        isError: true,
        content: [
          {
            type: 'text',
            text: `Zürich toilet data unavailable (${reason}). Official dataset: ${dataset}`,
          },
        ],
      });
      expect(res.structuredContent).toBeUndefined();
    },
  );

  it.each([
    { response: () => new Response('', { status: 503 }), message: 'Provider HTTP 503.' },
    {
      response: () => new Response('x'.repeat(maxProviderBytes + 1)),
      message: 'Provider response exceeds size limit.',
    },
  ])('keeps actionable HTTP and body-limit errors', async ({ response, message }) => {
    const res = await lookup(async () => response());
    expect(res).toMatchObject({
      isError: true,
      content: [{ type: 'text', text: `${message} Official dataset: ${dataset}` }],
    });
  });
});
