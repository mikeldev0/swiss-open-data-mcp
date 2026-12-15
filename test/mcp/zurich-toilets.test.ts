import { describe, expect, it } from 'vitest';
import { maxProviderBytes, type Fetcher } from '@/mcp/http';
import { call, connectHttp } from '@test/helpers';

const endpoint = new URL('https://swiss-mcp.test/mcp/claude');
const dataset = 'https://data.stadt-zuerich.ch/dataset/geo_zueri_wc';
const here = { latitude: 47.378177, longitude: 8.540192 };
const ordinary = {
  geometry: { coordinates: [here.longitude, here.latitude] },
  properties: { name: 'Ordinary', kategorie: 'WC (nicht rollstuhlgängig) Zusatz', gebuehren: null },
};

async function lookup(fetcher: Fetcher, args: Record<string, unknown> = {}) {
  const client = await connectHttp(endpoint, { profile: 'claude', fetcher });
  return call(client, 'swiss_zurich_toilets', { ...here, ...args });
}

describe('Zürich toilets in Claude', () => {
  it('keeps all-mode categories, accessibility and published citation as before', async () => {
    const res = await lookup(
      async (input) => {
        const url = new URL(String(input));
        expect(url.hostname).toBe('www.ogd.stadt-zuerich.ch');
        expect(url.searchParams.get('TYPENAME')).toBe(
          'poi_zueriwc_view,poi_zueriwc_rs_view,poi_zueriwc_mobil_view,poi_zueriwc_mobil_rs_view',
        );
        expect(url.search).not.toContain(String(here.latitude));
        expect(url.search).not.toContain(String(here.longitude));
        return Response.json({ features: [ordinary] });
      },
      { accessible_only: false },
    );

    expect(res.structuredContent).toEqual({
      source: dataset,
      attribution: 'City of Zürich, ZüriWC (CC0).',
      coverage: 'City of Zürich only',
      freshness: 'published',
      data: [
        {
          name: 'Ordinary',
          wheelchair_accessible: false,
          type: ordinary.properties.kategorie,
          fee: null,
          ...here,
          distance_m: 0,
        },
      ],
    });
  });

  it.each([
    {
      response: () => Response.json({ features: [{ ...ordinary, geometry: null }] }),
      reason: 'invalid_data',
    },
    {
      response: () =>
        Response.json({ features: [{ ...ordinary, properties: { kategorie: null } }] }),
      reason: 'invalid_data',
    },
    { response: () => Response.json({ redacted: 'redact this' }), reason: 'invalid_data' },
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
  ])('keeps distinct HTTP and body-limit errors', async ({ response, message }) => {
    const res = await lookup(async () => response());
    expect(res).toMatchObject({
      isError: true,
      content: [{ type: 'text', text: `${message} Official dataset: ${dataset}` }],
    });
  });
});
