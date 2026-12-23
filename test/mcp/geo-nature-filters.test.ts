import type { JsonObject, JsonValue } from '@/lib/json';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { createApi } from '@/mcp/http';
import { baselOperations } from '@/mcp/sources/local';
import { meteoRow, gbifOperations, meteoSwissOperations } from '@/mcp/sources/nature';
import { geoAdminOperations, geoLayerOperations, openPlzOperations } from '@/mcp/sources/places';
import type { ResultData } from '@/mcp/result';
import type { Operation } from '@/mcp/sources/operation';
import { call, connectHttp } from '@test/helpers';

async function run<Data extends ResultData>(
  op: Operation<Operation['input']['shape'], Data>,
  input: JsonObject,
  payload: JsonValue,
) {
  const fetcher = vi.fn(async (_url: RequestInfo | URL) => Response.json(payload));
  const data = await op.run(createApi(fetcher), op.input.parse(input));
  return { data, query: new URL(String(fetcher.mock.calls[0]?.[0])).searchParams };
}

describe('optional filters keep upstream requests narrow', () => {
  it('passes LV95 bounds, origin and language to the federal geoportal; rejects reversed bounds', async () => {
    const geo = geoAdminOperations.search;
    const { query } = await run(
      geo,
      {
        query: 'Bern',
        kind: 'districts',
        language: 'fr',
        bbox_lv95: [2599000, 1198000, 2601000, 1200000],
      },
      { results: [] },
    );
    expect(Object.fromEntries(query)).toMatchObject({
      origins: 'district',
      lang: 'fr',
      sr: '2056',
      bbox: '2599000,1198000,2601000,1200000',
    });
    expect(
      geo.input.safeParse({ query: 'Bern', bbox_lv95: [2601000, 1198000, 2599000, 1200000] })
        .success,
    ).toBe(false);
  });
  it('explains that postal_codes takes numbers when a name finds nothing', async () => {
    const geo = geoAdminOperations.search;
    await expect(
      run(geo, { query: 'Bern', kind: 'postal_codes' }, { results: [] }),
    ).rejects.toThrow('swiss_postal_codes');
    const { data } = await run(geo, { query: '9999', kind: 'postal_codes' }, { results: [] });
    expect(data).toEqual([]);
  });
  it('preserves the postal query while requesting another page', async () => {
    const { query } = await run(openPlzOperations.localities, { postcode: '3000', page: 2 }, []);
    expect(Object.fromEntries(query)).toMatchObject({
      postalCode: '3000',
      page: '2',
      pageSize: '5',
    });
  });
  it('asks Basel for Eurokey sites without losing its wheelchair and proximity constraints', async () => {
    const site = {
      bezeichnung: 'WC Test',
      typ: 'rollstuhlgängig',
      status: 'offen',
      gebuehr: 'kostenlos',
      eurokey: true,
      distance_m: 123.4,
    };
    const { query, data } = await run(
      baselOperations.toilets_nearby,
      { latitude: 47.55, longitude: 7.59, eurokey_only: true, limit: 1 },
      {
        total_count: 9,
        results: Array.from({ length: 9 }, (_, i) => ({
          ...site,
          geo_point_2d: { lat: 47.551 + i / 1000, lon: 7.591 },
        })),
      },
    );
    expect(query.get('where')).toMatch(/within_distance.*rollstuhlgängig.*eurokey = true/);
    expect(data).toMatchObject({ total_matching_records: 9, returned: 1 });
    expect(data.toilets).toHaveLength(1);
  });
  it('returns only requested weather variables, retaining station, timestamp and real zeros', () => {
    expect(
      meteoRow('Station/Location;Date;tre200s0;ure200s0;fu3010z0\nBER;202612102310;0;70;-', 'BER', [
        'temperature_c',
        'wind_kmh',
      ]),
    ).toEqual({ station: 'BER', time_utc: '202612102310', temperature_c: 0 });
  });
  it('counts Swiss records within dates without retrieving records or coordinates', async () => {
    const op = gbifOperations.species_count;
    const { query, data } = await run(
      op,
      { taxon_key: 212, from: '2025-01-01', to: '2025-01-31' },
      { count: 72 },
    );
    expect(Object.fromEntries(query)).toMatchObject({
      country: 'CH',
      eventDate: '2025-01-01,2025-01-31',
      limit: '0',
    });
    expect(data).toEqual({ taxon_key: 212, country: 'CH', count: 72 });
    await expect(
      run(op, { taxon_key: 212, from: '2026-02-01', to: '2026-01-01' }, {}),
    ).rejects.toThrow('chronological');
  });
  it.each(['lite', 'full', 'claude'] as const)(
    'preserves Swiss daylight-saving offsets and credits the sun provider on %s',
    async (profile) => {
      const data = { sunrise: '2026-06-01T05:33:00+02:00' };
      const fetcher = vi.fn<typeof fetch>(async () =>
        Response.json({ status: 'OK', results: data }),
      );
      const path = profile === 'lite' ? '/mcp' : `/mcp/${profile}`;
      const client = await connectHttp(new URL(path, 'https://swissdatamcp.ch'), {
        profile,
        fetcher,
      });
      const params = { latitude: 47, longitude: 8, timezone: 'Europe/Zurich' };
      const result =
        profile === 'lite'
          ? await call(client, 'swiss_query_source', { source: 'sun', operation: 'times', params })
          : await call(client, 'swiss_sun_times', params);
      expect(new URL(String(fetcher.mock.calls[0]?.[0])).searchParams.get('tzid')).toBe(
        'Europe/Zurich',
      );
      expect(result.structuredContent).toMatchObject({
        source: 'https://sunrise-sunset.org/',
        attribution: expect.stringContaining(
          'Sun data by Sunrise-Sunset.org (https://sunrise-sunset.org/)',
        ),
        freshness: 'estimated',
        data,
      });
    },
  );
});

const hydroNow = Date.parse('2026-12-21T12:00:00Z');
const hydroRows = {
  onTime: { par: 'temperature', val: 0, timestamp: hydroNow / 1000 - 30 * 60 },
  old: { par: 'flow', val: 246.31, timestamp: hydroNow / 1000 - 30 * 60 - 1 },
  future: { par: 'height', val: 245.18, timestamp: hydroNow / 1000 + 1 },
};
const currentWaterTemperature = {
  parameter: 'temperature',
  value: 0,
  unit: '°C',
  time: '2026-12-21T11:30:00.000Z',
};
const staleWaterFlow = {
  parameter: 'flow',
  value: 246.31,
  unit: 'm³/s',
  time: '2026-12-21T11:29:59.000Z',
  stale: true,
};
const noReading = (parameter: string, unit: string) => ({
  parameter,
  value: null,
  unit,
  time: null,
});
const noTemperature = noReading('temperature', '°C');
const noFlow = noReading('flow', 'm³/s');
const noHeight = noReading('height', 'm above sea level');

describe('hydrological observation freshness on Full and the Lite gateway', () => {
  it.each([
    {
      label: 'a real zero within the freshness window and an unrequested reading',
      checkLite: true,
      payload: [hydroRows.onTime, hydroRows.old],
      parameters: ['temperature'],
      expected: { freshness: 'live', data: [currentWaterTemperature] },
    },
    {
      label: 'an old measurement',
      payload: [hydroRows.old],
      parameters: ['flow'],
      expected: {
        freshness: 'published',
        data: [staleWaterFlow],
        stale_reason: 'Older than 30 minutes; do not present as current: flow.',
      },
    },
    {
      label: 'a future measurement',
      payload: [hydroRows.future],
      parameters: ['height'],
      expected: {
        freshness: 'published',
        data: [noHeight],
        stale_reason: 'No valid observation (missing, invalid or future-dated): height.',
      },
    },
    {
      label: 'mixed ages with default parameters',
      checkLite: true,
      payload: Object.values(hydroRows),
      parameters: undefined,
      expected: {
        freshness: 'published',
        data: [currentWaterTemperature, staleWaterFlow, noHeight],
        stale_reason:
          'Older than 30 minutes; do not present as current: flow. No valid observation (missing, invalid or future-dated): height.',
      },
    },
    {
      label: 'no measurements',
      payload: [],
      parameters: ['flow', 'height'],
      expected: {
        freshness: 'published',
        data: [noFlow, noHeight],
        stale_reason: 'No valid observation (missing, invalid or future-dated): flow, height.',
      },
    },
    {
      label: 'an invalid row and a recent row',
      payload: [hydroRows.onTime, { ...hydroRows.old, val: 'invalid' }],
      parameters: ['temperature', 'flow'],
      expected: { freshness: 'live', data: [currentWaterTemperature, noFlow] },
    },
    {
      label: 'fresh flow and level at a station without a temperature sensor',
      payload: [
        { ...hydroRows.old, timestamp: hydroNow / 1000 },
        { ...hydroRows.future, timestamp: hydroNow / 1000 },
      ],
      parameters: undefined,
      expected: {
        freshness: 'live',
        data: [
          { parameter: 'flow', value: 246.31, unit: 'm³/s', time: '2026-12-21T12:00:00.000Z' },
          {
            parameter: 'height',
            value: 245.18,
            unit: 'm above sea level',
            time: '2026-12-21T12:00:00.000Z',
          },
          noTemperature,
        ],
      },
    },
  ])(
    'handles $label without misleading clients',
    async ({ payload, parameters, expected, checkLite }) => {
      const clock = vi.spyOn(Date, 'now').mockReturnValue(hydroNow);
      onTestFinished(() => {
        clock.mockRestore();
      });
      const fetcher = vi.fn<typeof fetch>(async () => Response.json({ payload }));
      const full = await connectHttp(new URL('https://swissdatamcp.ch/mcp/full'), {
        profile: 'full',
        fetcher,
      });
      const args = { station: '2091', ...(parameters && { parameters }) };
      const direct = await full.callTool({ name: 'swiss_river_latest', arguments: args });
      expect(direct.isError).toBeFalsy();
      expect(direct.structuredContent).toEqual({
        source: 'https://api.existenz.ch/',
        coverage: 'Switzerland, FOEN gauging stations',
        attribution: expect.stringContaining(
          'Federal Office for the Environment (FOEN/BAFU), Hydrological Data and Forecasts (https://www.hydrodaten.admin.ch/en).',
        ),
        ...expected,
      });
      if (!checkLite) return;
      const lite = await connectHttp(new URL('https://swissdatamcp.ch/mcp'), {
        profile: 'lite',
        fetcher,
      });
      const gateway = await lite.callTool({
        name: 'swiss_query_source',
        arguments: { source: 'rivers', operation: 'latest', params: args },
      });
      expect(gateway).toEqual(direct);
      expect(direct.structuredContent).toMatchObject({
        attribution: expect.stringContaining('public, non-commercial use'),
      });
      expect(fetcher).toHaveBeenCalledTimes(2);
      for (const [url, options] of fetcher.mock.calls) {
        expect(options?.method ?? 'GET').toBe('GET');
        const upstream = new URL(String(url));
        expect(upstream.href.split('?')[0]).toBe('https://api.existenz.ch/apiv1/hydro/latest');
        expect(Object.fromEntries(upstream.searchParams)).toEqual({
          locations: '2091',
          parameters: parameters?.join(',') ?? 'temperature,flow,height',
        });
      }
    },
  );
});

it('intersects only the federal hiking notices layer and never equates no report with a safe trail', async () => {
  const op = geoLayerOperations.trail_closures;
  const input = { bbox: [8.1, 46, 8.3, 46.2], language: 'fr' };
  const { query, data } = await run(op, input, {
    results: [
      {
        featureId: 2101705,
        attributes: {
          title_fr: 'Stockalperweg',
          sperrungen_type: 'closed_way',
          reason_fr: 'Chemin impraticable',
          duration_fr: '09.11.2026 – 31.05.2027',
          abstract_fr: 'Fermeture annoncée jusqu’au 31.10.2027.',
        },
      },
    ],
  });
  expect(Object.fromEntries(query)).toMatchObject({
    geometry: '8.1,46,8.3,46.2',
    sr: '4326',
    layers: 'all:ch.astra.wanderland-sperrungen_umleitungen',
    geometryType: 'esriGeometryEnvelope',
    tolerance: '0',
    limit: '200',
  });
  expect(data).toMatchObject({
    total_matching_records: 1,
    returned: 1,
    notice: expect.stringMatching(/can disagree; neither confirms reopening/),
    notices: [
      {
        id: 2101705,
        title: 'Stockalperweg',
        reason: 'Chemin impraticable',
        period: '09.11.2026 – 31.05.2027',
        details: 'Fermeture annoncée jusqu’au 31.10.2027.',
      },
    ],
  });
  expect((await run(op, input, { results: [] })).data).toMatchObject({
    notices: [],
    notice: expect.stringContaining('does not mean a trail is open'),
  });
  expect(op.input.safeParse({ bbox: [6, 46, 9, 47] }).success).toBe(false);
});

it.each([
  { found: 38, total: 38 },
  { found: 200, total: null },
])('never presents 5 of $found trail notices as the whole list', async ({ found, total }) => {
  const results = Array.from({ length: found }, (_, id) => ({ featureId: id, attributes: {} }));
  const { data } = await run(
    geoLayerOperations.trail_closures,
    { bbox: [8.1, 46, 8.3, 46.2] },
    { results },
  );
  expect(data).toMatchObject({
    total_matching_records: total,
    returned: 5,
    notices: results.slice(0, 5).map(({ featureId: id }) => ({ id })),
  });
});

it('credits the official hiking-notice source and selects Claude’s language locally', async () => {
  const fixture = {
    results: [
      {
        featureId: 2101705,
        attributes: {
          title_en: 'Stockalperweg',
          title_fr: 'Stockalperweg',
          reason_en: 'Trail impassable',
          reason_fr: 'Chemin impraticable',
        },
      },
    ],
  };
  const fetcher = vi.fn<typeof fetch>(async () => Response.json(fixture));
  const point = { bbox: [8.1, 46, 8.3, 46.2], limit: 3 };
  const full = await connectHttp(new URL('https://test.example/mcp/full'), {
    profile: 'full',
    fetcher,
  });
  const claude = await connectHttp(new URL('https://test.example/mcp/claude'), {
    profile: 'claude',
    fetcher,
  });
  const result = await call(full, 'swiss_trail_closures', point);
  expect(result.structuredContent).toMatchObject({
    source: 'https://opendata.swiss/de/dataset/sperrungen-umleitungen-wanderwege-und-wanderland',
    attribution: expect.stringMatching(
      /Federal Roads Office FEDRO and cantons.*hiking trail closures/,
    ),
  });
  expect(await call(claude, 'swiss_trail_closures', { ...point, language: 'en' })).toEqual(result);
  expect(result.structuredContent).toMatchObject({
    data: { notices: [{ reason: 'Trail impassable' }] },
  });
  const french = await call(claude, 'swiss_trail_closures', { ...point, language: 'fr' });
  expect(french.structuredContent).toMatchObject({
    data: { notices: [{ reason: 'Chemin impraticable' }] },
  });
  expect(fetcher).toHaveBeenCalledTimes(3);
  const requests = fetcher.mock.calls.map(([url, init]) => ({
    url: String(url),
    headers: Object.fromEntries(new Headers(init?.headers)),
  }));
  expect(requests[2]).toEqual(requests[1]);
  const query = new URL(requests[1]!.url).searchParams;
  expect(query.get('geometry')).toBe('8.1,46,8.3,46.2');
  expect(query.has('lang') || query.has('language')).toBe(false);
});

it('ranks stations by distance after canton filtering, excluding missing positions', async () => {
  const op = meteoSwissOperations.nearest_stations;
  const data = [
    'station_abbr;station_name;station_canton;station_coordinates_wgs84_lat;station_coordinates_wgs84_lon',
    'BAS;Basel;BS;47.55;7.60',
    'SMA;Zürich Fluntern;ZH;47.37;8.55',
    'KLO;Kloten;ZH;47.46;8.55',
    'BAD;Missing;ZH;;',
  ].join('\n');
  const bytes = Uint8Array.from(data, (c) => c.charCodeAt(0));
  const result = await op.run(
    createApi(async () => new Response(bytes)),
    op.input.parse({ latitude: 47.37, longitude: 8.55, canton: 'ZH', limit: 1 }),
  );
  expect(result).toEqual([
    { station: 'SMA', name: 'Zürich Fluntern', canton: 'ZH', distance_m: 0 },
  ]);
});
