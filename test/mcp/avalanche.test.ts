import type { JsonObject, JsonValue } from '@/lib/json';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { findActions } from '@/mcp/discovery';
import { call, connect } from '@test/helpers';
import fixture from '@test/fixtures/slf.json';

const point = { latitude: 46.802, longitude: 9.835 };
const tool = 'swiss_avalanche_bulletin';
const feature = fixture.body.features[0]!;
const { properties, geometry } = feature;
const feed = (...features: JsonObject[]) => ({ type: 'FeatureCollection', features });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] }).setSystemTime(new Date('2026-12-13T21:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

async function full(body: JsonValue, params = point) {
  const client = await connect(async () => Response.json(body), 'full');
  return call(client, tool, params);
}

it('extracts the same Davos warning on both profiles without sending coordinates to SLF', async () => {
  const provider = vi.fn(async (_url: RequestInfo | URL) => Response.json(fixture.body));
  const lite = await connect(provider);
  const direct = await connect(provider, 'full');
  const gateway = await call(lite, 'swiss_query_source', {
    source: 'slf',
    operation: 'bulletin',
    params: point,
  });
  const result = await call(direct, tool, point);
  expect(gateway.structuredContent).toEqual(result.structuredContent);
  expect(result.structuredContent).toMatchObject({
    source: 'https://www.slf.ch/',
    freshness: 'published',
    data: {
      ...properties,
      notice: expect.stringContaining('route'),
      attribution: expect.stringContaining('CC BY 4.0'),
    },
  });
  expect(provider.mock.calls.map(([url]) => String(url))).toEqual([fixture.source, fixture.source]);
  const invalid = await call(lite, 'swiss_query_source', {
    source: 'slf',
    operation: 'bulletin',
    params: { ...point, language: 'es' },
  });
  expect(invalid.isError).toBe(true);
  expect(provider).toHaveBeenCalledTimes(2);
});

it('rejects a provider document with the wrong collection type even if its features look valid', async () => {
  const result = await full({ ...fixture.body, type: 'Feature' });
  expect(result.isError).toBe(true);
  expect(result.structuredContent).toBeUndefined();
});

it('keeps distinct periods, elevation, aspects, subdivisions and the actual fallback language', async () => {
  const dangerRatings = [
    {
      mainValue: 'moderate',
      validTimePeriod: 'earlier',
      elevation: { lowerBound: 1700 },
      aspects: ['N'],
      customData: { CH: { subdivision: 'plus' } },
    },
    {
      mainValue: 'considerable',
      validTimePeriod: 'later',
      customData: { CH: { subdivision: 'minus' } },
    },
  ];
  const result = await full(
    feed({ geometry, properties: { ...properties, lang: 'de', dangerRatings } }),
  );
  expect(result.structuredContent?.data).toMatchObject({
    lang: 'de',
    dangerRatings,
    bulletin: 'https://whiterisk.ch/de/conditions',
  });
});

it.each([
  { validTimePeriod: 'invalid' },
  { elevation: { lowerBound: 3000, upperBound: '1200' } },
  { aspects: ['NE', 'invalid'] },
  { customData: { CH: { subdivision: 'invalid' } } },
])('rejects invalid qualifiers on ratings and problems: %o', async (invalid) => {
  const low = { mainValue: 'low' };
  const problem = { problemType: 'wind_slab', dangerRatingValue: 'low' };
  for (const overrides of [
    { dangerRatings: [{ ...low, ...invalid }] },
    { avalancheProblems: [{ ...problem, ...invalid }] },
  ]) {
    const response = await full(feed({ geometry, properties: { ...properties, ...overrides } }));
    expect(response.isError).toBe(true);
    expect(response.structuredContent).toBeUndefined();
    expect(response.content[0]?.text).toContain('Danger is unknown');
  }
});

it.each(['earlier', 'later'])('rejects a lone %s rating', async (validTimePeriod) => {
  const dangerRatings = [{ mainValue: 'low', validTimePeriod }];
  const response = await full(feed({ geometry, properties: { ...properties, dangerRatings } }));
  expect(response.isError).toBe(true);
  expect(response.structuredContent).toBeUndefined();
});

it('preserves CAAML treeline, string limits and null subdivisions', async () => {
  const dangerRatings = [
    { mainValue: 'moderate', elevation: { lowerBound: 'treeline' } },
    {
      mainValue: 'low',
      elevation: { lowerBound: '0', upperBound: 'treeline' },
      customData: { CH: { subdivision: null } },
    },
  ];
  const response = await full(feed({ geometry, properties: { ...properties, dangerRatings } }));
  expect(response.structuredContent?.data).toMatchObject({ dangerRatings });
});

it('preserves an explicit no_rating without assigning a danger level', async () => {
  const dangerRatings = [{ mainValue: 'no_rating', validTimePeriod: 'all_day' }];
  const result = await full(
    feed({ geometry, properties: { ...properties, dangerRatings, avalancheProblems: [] } }),
  );
  expect(result.structuredContent?.data).toMatchObject({ dangerRatings });
});

it('skips holes and handles separate parts of a region', async () => {
  const hole = [
    [9.83, 46.8],
    [9.84, 46.8],
    [9.84, 46.81],
    [9.83, 46.81],
    [9.83, 46.8],
  ];
  const area = { type: 'Polygon', coordinates: [...geometry.coordinates, hole] };
  expect((await full(feed({ properties, geometry: area }))).isError).toBe(true);
  const multi = { type: 'MultiPolygon', coordinates: [geometry.coordinates] };
  expect((await full(feed({ properties, geometry: multi }))).structuredContent?.data).toMatchObject(
    { regions: properties.regions },
  );
});

it.each([
  ['no bulletin', feed()],
  ['overlap', feed(feature, feature)],
  ['bad geometry', feed({ properties, geometry: null })],
  ['missing ratings', feed({ geometry, properties: { ...properties, dangerRatings: [] } })],
  [
    'invalid end',
    feed({
      geometry,
      properties: { ...properties, validTime: { ...properties.validTime, endTime: 'unknown' } },
    }),
  ],
])('fails closed: %s', async (_, body) => {
  const response = await full(body);
  expect(response.isError).toBe(true);
  expect(response.structuredContent).toBeUndefined();
});

it('does not select a region outside coverage or at a shared boundary', async () => {
  expect((await full(fixture.body, { latitude: 46.95, longitude: 7.44 })).isError).toBe(true);
  const boundary = await full(fixture.body, { latitude: 46.834203, longitude: 9.835852 });
  expect(boundary.content[0]?.text).toContain('boundary');
});

it.each(['2026-12-13T15:59:59Z', properties.nextUpdate, properties.validTime.endTime])(
  'rejects premature, superseded or expired data at %s',
  async (time) => {
    vi.setSystemTime(new Date(time));
    expect((await full(fixture.body)).isError).toBe(true);
  },
);

it('does not turn a provider failure into a danger rating', async () => {
  const client = await connect(async () => new Response(null, { status: 503 }), 'full');
  expect((await call(client, tool, point)).isError).toBe(true);
});

it.each([
  'Avalanche danger near Davos?',
  'Lawinengefahr in Davos',
  'Bulletin des avalanches',
  'Pericolo valanghe',
  'Privel da lavinas',
  '¿Hay peligro de aludes en Davos?',
])('discovers the bulletin for %s', (query) => {
  expect(findActions(query, 1)[0]?.tool).toBe(tool);
});
