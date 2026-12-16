import { afterEach, describe, expect, it, vi } from 'vitest';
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

const accessible = {
  geometry: { coordinates: [8.54, 47.378] },
  properties: { name: 'North', kategorie: 'WC (rollstuhlgängig)' },
};
const publicFeed = {
  features: [
    accessible,
    {
      geometry: { coordinates: [8.54, 47.36] },
      properties: { name: 'South', kategorie: 'Mobile Toiletten (rollstuhlgängig)' },
    },
  ],
};

function edgeCache() {
  const entries = new Map<string, Response>();
  const cache = {
    match: async (key: string) => entries.get(key)?.clone(),
    put: async (key: string, value: Response) => {
      entries.set(key, value);
    },
  };
  vi.stubGlobal('caches', { open: async () => cache });
  return entries;
}

describe('ZüriWC public layer cache', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('filters a fresh public feed for each point and reports its age, even on an empty match', async () => {
    const entries = edgeCache();
    const now = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    const provider = vi.fn(async () => Response.json(publicFeed));
    const first = await lookup(provider, { radius_m: 100 });
    expect(first.structuredContent?.data).toMatchObject([{ name: 'North' }]);
    expect(entries.size).toBe(1);
    const [key, saved] = [...entries][0]!;
    expect(key).not.toContain(String(here.latitude));
    expect(key).not.toContain(String(here.longitude));
    expect(saved.headers.get('cache-control')).toContain('max-age=300');
    expect(await saved.clone().json()).toEqual(publicFeed);

    clock.mockReturnValue(now + 29000);
    const client = await connectHttp(new URL('https://swiss-mcp.test/mcp/full'), {
      profile: 'full',
      fetcher: provider,
    });
    const result = await client.callTool({
      name: 'swiss_zurich_toilets',
      arguments: { latitude: 47.36, longitude: 8.54, radius_m: 100 },
    });
    expect(result.structuredContent).toMatchObject({
      source: dataset,
      freshness: 'published',
      fetched_at: new Date(now).toISOString(),
      cache_age_seconds: 29,
      data: [{ name: 'South' }],
    });
    expect(result.content).toEqual([
      { type: 'text', text: JSON.stringify(result.structuredContent) },
    ]);
    const empty = await lookup(provider, { latitude: 47.31, radius_m: 100 });
    expect(empty.structuredContent?.data).toEqual([]);
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it('keeps all-mode, cold and expired requests separate without an error fallback or retry', async () => {
    const entries = edgeCache();
    const now = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    const timedOut = vi.fn(async () => {
      throw new DOMException('private', 'TimeoutError');
    });
    const error = {
      isError: true,
      content: [
        {
          type: 'text',
          text: `Zürich toilet data unavailable (timeout). Official dataset: ${dataset}`,
        },
      ],
    };
    expect(await lookup(timedOut)).toMatchObject(error);
    expect(entries.size).toBe(0);
    await lookup(async () => Response.json(publicFeed));
    expect(entries.size).toBe(1);
    expect(await lookup(timedOut, { accessible_only: false })).toMatchObject(error);
    clock.mockReturnValue(now + 300_000);
    expect(await lookup(timedOut)).toMatchObject(error);
    clock.mockReturnValue(now - 1);
    expect(await lookup(timedOut)).toMatchObject(error);
    expect(timedOut).toHaveBeenCalledTimes(4);
  });

  it('uses the provider if the edge cache is unavailable', async () => {
    const fail = vi.fn().mockRejectedValue(new Error('edge unavailable'));
    vi.stubGlobal('caches', { open: async () => ({ match: fail, put: fail }) });
    const result = await lookup(async () => Response.json(publicFeed));
    expect(result.structuredContent?.data).toMatchObject([{ name: 'North' }]);
    expect(fail).toHaveBeenCalledTimes(2);
  });

  it('rejects partial or malformed publications and does not cache private data or errors', async () => {
    const entries = edgeCache();
    for (const response of [
      Response.json(publicFeed, { status: 206 }),
      Response.json({ ...publicFeed, totalFeatures: 3 }),
      Response.json({ features: [accessible, { geometry: null }] }),
      Response.json({ features: [ordinary] }),
      Response.json(publicFeed, { status: 503 }),
    ]) {
      expect((await lookup(async () => response)).isError).toBe(true);
    }
    for (const control of ['no-store', 'private', 'max-age=120']) {
      const uncached = await lookup(async () =>
        Response.json(publicFeed, { headers: { 'Cache-Control': control } }),
      );
      expect(uncached.structuredContent?.data).toMatchObject([{ name: 'North' }]);
    }
    expect(entries.size).toBe(0);
  });
});
