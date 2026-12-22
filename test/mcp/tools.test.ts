import { describe, expect, it, vi } from 'vitest';
import { call, connect, connectHttp, noUpstream } from '@test/helpers';

async function elevationSchemaKeys(client: Awaited<ReturnType<typeof connect>>) {
  const { tools } = await client.listTools();
  const tool = tools.find(({ name }) => name === 'swiss_elevation');
  return Object.keys(tool?.inputSchema.properties ?? {}).toSorted();
}

function profileSample(dist: number, height: number) {
  return {
    alts: { COMB: height, DTM2: height, DTM25: height },
    dist,
    easting: 2_600_000 + dist,
    northing: 1_200_000,
  };
}

describe('core tools', () => {
  it('map provider data, bound the request and report provider failures', async () => {
    const urls: URL[] = [];
    const client = await connect(async (input) => {
      urls.push(new URL(String(input)));
      return urls.length === 1
        ? Response.json([{ postalCode: '8001', name: 'Zürich' }])
        : new Response('', { status: 429 });
    });
    const ok = await call(client, 'swiss_postal_codes', { postcode: '8001', limit: 1 });
    expect(ok.structuredContent?.data).toEqual([{ postalCode: '8001', name: 'Zürich' }]);
    expect(urls[0]?.hostname).toBe('openplzapi.org');
    expect(urls[0]?.searchParams.get('pageSize')).toBe('1');

    const failed = await call(client, 'swiss_departures', { station: 'Zürich HB', limit: 1 });
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text).toBe(
      'Provider HTTP 429. Source: https://transport.opendata.ch/',
    );
  });

  it('elevation asks the federal height service in LV95', async () => {
    let seen: URL | undefined;
    const client = await connect(async (input) => {
      seen = new URL(String(input));
      return Response.json({ height: '542.2' });
    });
    const res = await call(client, 'swiss_elevation', {
      easting: 2_600_000,
      northing: 1_200_000,
    });
    expect(res.structuredContent?.data).toEqual({ height: '542.2' });
    expect(seen?.pathname).toBe('/rest/services/height');
    expect(seen?.searchParams.get('sr')).toBe('2056');

    // WGS84 input is converted locally (swisstopo formula, within 0.35 m of REFRAME).
    const wgs84 = await call(client, 'swiss_elevation', { latitude: 46.62476, longitude: 8.02884 });
    expect(wgs84.structuredContent?.data).toEqual({
      height: '542.2',
      lv95: { easting: 2_645_202.3, northing: 1_163_892.9 },
    });
    expect(seen?.searchParams.get('easting')).toBe('2645202.3');
    expect(seen?.searchParams.get('northing')).toBe('1163892.9');
  });

  it('elevation keeps the reviewed LV95-only schema in both directories', async () => {
    const url = new URL('https://swiss-mcp.test/mcp');
    const lite = await connect(noUpstream);
    expect(await elevationSchemaKeys(lite)).toEqual([
      'easting',
      'latitude',
      'longitude',
      'northing',
      'telemetry',
    ]);
    for (const profile of ['plugin', 'claude'] as const) {
      const directory = await connectHttp(url, { profile, fetcher: noUpstream });
      expect(await elevationSchemaKeys(directory)).toEqual(['easting', 'northing']);
      const { tools } = await directory.listTools();
      expect(tools.map(({ name }) => name)).not.toContain('swiss_elevation_profile');
    }
  });

  it('elevation rejects mixed, partial or out-of-Switzerland points before any request', async () => {
    const client = await connect(noUpstream);
    for (const args of [
      { latitude: 46.6, longitude: 8, easting: 2_600_000, northing: 1_200_000 },
      { latitude: 46.6 },
      {},
    ]) {
      const res = await call(client, 'swiss_elevation', args);
      expect(res.isError).toBe(true);
      expect(res.content[0]?.text).toBe(
        'Provide latitude and longitude (WGS84) or easting and northing (LV95).',
      );
    }
    const paris = await call(client, 'swiss_elevation', { latitude: 48.85, longitude: 2.35 });
    expect(paris.isError).toBe(true);
    expect(paris.content[0]?.text).toContain('Use a point in Switzerland');
  });

  it('elevation turns a point without height data into an input error', async () => {
    const client = await connect(async () =>
      Response.json({ error: { code: 400, message: 'Query is out of bounds' } }, { status: 400 }),
    );
    const res = await call(client, 'swiss_elevation', { easting: 2_390_000, northing: 975_000 });
    expect(res.isError).toBe(true);
    expect(res.content[0]?.text).toMatch(
      /^The point has no height data\. Use a point in Switzerland/,
    );
  });

  it('elevation profile summarizes a mixed WGS84 and LV95 line and thins the points', async () => {
    let seen: URL | undefined;
    const client = await connect(async (input) => {
      seen = new URL(String(input));
      return Response.json([
        profileSample(0, 500),
        profileSample(100, 540),
        profileSample(200, 520),
        profileSample(300, 610),
        profileSample(400, 600),
      ]);
    }, 'full');
    const res = await call(client, 'swiss_elevation_profile', {
      points: [
        { latitude: 46.95108, longitude: 7.43863 },
        { easting: 2_600_400, northing: 1_200_000 },
      ],
      samples: 3,
    });
    expect(JSON.parse(seen!.searchParams.get('geom')!)).toEqual({
      type: 'LineString',
      coordinates: [
        [2_599_999.8, 1_199_999.7],
        [2_600_400, 1_200_000],
      ],
    });
    expect(seen?.searchParams.get('sr')).toBe('2056');
    expect(res.structuredContent?.data).toMatchObject({
      distance_m: 400,
      ascent_m: 130,
      descent_m: 30,
      start_m: 500,
      end_m: 600,
      min_m: 500,
      max_m: 610,
      sampled: 5,
      points: [
        { distance_m: 0, elevation_m: 500 },
        { distance_m: 200, elevation_m: 520 },
        { distance_m: 400, elevation_m: 600 },
      ],
    });
  });

  it('elevation profile rejects lines without height data and invalid point lists', async () => {
    const outside = await connect(async () => Response.json([]), 'full');
    const empty = await call(outside, 'swiss_elevation_profile', {
      points: [
        { easting: 2_390_000, northing: 975_000 },
        { easting: 2_391_000, northing: 976_000 },
      ],
    });
    expect(empty.isError).toBe(true);
    expect(empty.content[0]?.text).toMatch(/^The line has no height data\./);

    const invalid = await connect(
      async () =>
        Response.json({ error: { code: 400, message: 'Invalid LineString' } }, { status: 400 }),
      'full',
    );
    const same = { easting: 2_600_000, northing: 1_200_000 };
    const repeated = await call(invalid, 'swiss_elevation_profile', { points: [same, same] });
    expect(repeated.content[0]?.text).toMatch(/^Use at least two distinct points/);

    const offline = await connect(noUpstream, 'full');
    for (const points of [
      [same],
      [same, { latitude: 48.85, longitude: 2.35 }],
      [same, { latitude: 46.9, easting: 2_600_000 }],
    ]) {
      const res = await call(offline, 'swiss_elevation_profile', { points });
      expect(res.isError).toBe(true);
    }
  });

  it('returns a citable ODS dataset page per result, without inventing timestamps', async () => {
    const results = ['100031', 'unit/test?', '..'].map((dataset_id) => ({
      dataset_id,
      has_records: true,
    }));
    const client = await connect(async () => Response.json({ results, total_count: 123 }));
    const result = await call(client, 'swiss_catalog_search', {
      portal: 'basel',
      query: 'toilets',
    });
    expect(result.structuredContent).toEqual({
      source: 'https://data.bs.ch',
      data: {
        total_matching_records: 123,
        returned: 3,
        datasets: [
          { id: '100031', has_records: true, link: 'https://data.bs.ch/explore/dataset/100031/' },
          {
            id: 'unit/test?',
            has_records: true,
            link: 'https://data.bs.ch/explore/dataset/unit%2Ftest%3F/',
          },
          { id: '..', has_records: true },
        ],
      },
    });
  });

  it('rejects dataset ids that are paths', async () => {
    const provider = vi.fn(noUpstream);
    const client = await connect(provider);
    const bad = await call(client, 'swiss_open_dataset_records', {
      portal: 'sbb',
      dataset: '../private',
    });
    expect(bad.isError).toBe(true);
    expect(bad.content[0]?.text).toContain('dataset');
    expect(provider).not.toHaveBeenCalled();
  });
});
