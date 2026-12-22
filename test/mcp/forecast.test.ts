import type { JsonObject } from '@/lib/json';
import observed from '@test/fixtures/zurich-forecast.json';
import { afterEach, expect, it, vi } from 'vitest';
import { ForecastCache, forecastUrl, type ForecastStorage } from '@/mcp/forecast-cache';
import { providerTimeoutMs } from '@/mcp/provider-policy';
import { hourlyForecast, selectHours } from '@/mcp/sources/forecast';
import { findActions } from '@/mcp/discovery';
import { call, connectHttp } from '@test/helpers';
import { endpointPath } from '@/mcp/names';

afterEach(() => {
  vi.useRealTimers();
});
function memoryCache() {
  const values = new Map<string, Parameters<ForecastStorage['put']>[1]>();
  return {
    get: (key: string) => values.get(key),
    put: (key, value) => {
      values.set(key, value);
    },
  } satisfies ForecastStorage;
}
const place = {
  attrs: {
    label: '<b>Zürich (ZH)</b>',
    detail: 'zuerich zh',
    lat: 47.37721252441406,
    lon: 8.527311325073242,
  },
};
const sample = (time: string, precipitation?: number) => ({
  time,
  data: {
    instant: { details: { air_temperature: 4.5, wind_speed: 2 } },
    ...(precipitation !== undefined && {
      next_1_hours: { details: { precipitation_amount: precipitation } },
    }),
  },
});
const makeModel = (timeseries: ReturnType<typeof sample>[]) => ({
  properties: {
    meta: {
      updated_at: '2026-10-24T18:00:00Z',
      units: { air_temperature: 'celsius', wind_speed: 'm/s', precipitation_amount: 'mm' },
    },
    timeseries,
  },
});
const profiles = ['lite', 'full', 'claude', 'plugin'] as const;
type ForecastProfile = (typeof profiles)[number];

function open(profile: ForecastProfile, fetcher: typeof fetch) {
  const cache = new ForecastCache(memoryCache(), fetcher);
  const path = { ...endpointPath, plugin: '/mcp/openai', claude: '/mcp/claude' }[profile];
  return connectHttp(new URL(path, 'https://swiss-mcp.test'), {
    profile,
    fetcher,
    forecast: cache.read.bind(cache),
  });
}
function forecastCall(
  client: Awaited<ReturnType<typeof open>>,
  profile: ForecastProfile,
  params: JsonObject,
) {
  return profile === 'lite'
    ? call(client, 'swiss_query_source', {
        source: 'met-norway',
        operation: 'hourly_forecast',
        params,
      })
    : call(client, 'swiss_weather_forecast', params);
}

it('finds forecast rather than an observation for a future Swiss weather question', () => {
  expect(findActions('¿Qué tiempo hará mañana en Zürich a las 18?', 1)[0]?.tool).toBe(
    'swiss_weather_forecast',
  );
  expect(findActions('current weather at station BER', 1)[0]?.tool).toBe('swiss_weather_now');
});
it.each(profiles)(
  'reports exact local hours and units through %s Streamable HTTP',
  async (profile) => {
    vi.setSystemTime(new Date('2026-10-24T21:00:00Z'));
    const upstream = vi.fn<typeof fetch>(async (input) => {
      if (String(input).includes('SearchServer')) return Response.json({ results: [place] });
      expect(String(input)).toBe(forecastUrl + '?lat=47.3772&lon=8.5273');
      return Response.json(
        makeModel([sample('2026-10-25T00:00:00Z', 0), sample('2026-10-25T01:00:00Z')]),
      );
    });
    const client = await open(profile, upstream);
    const ask = (hour: number, end_hour?: number) =>
      forecastCall(client, profile, { locality: 'Zürich', date: '2026-10-25', hour, end_hour });
    expect((await ask(3, 2)).isError).toBe(true);
    expect(upstream).not.toHaveBeenCalled();
    const range = await ask(1, 3);
    expect(range.structuredContent).toMatchObject({
      source: 'https://api.met.no/weatherapi/locationforecast/2.0/documentation',
      attribution: expect.stringMatching(/MET Norway.*CC BY 4\.0.*swisstopo.*docs\.geo\.admin\.ch/),
    });
    expect(JSON.parse(range.content[0]!.text)).toEqual(range.structuredContent);
    expect(range.structuredContent?.data).toMatchObject({
      status: 'forecast',
      hour: 1,
      end_hour: 3,
      missing_hours: [1, 3],
      slots: [
        { local_hour: 2, valid_at_utc: '2026-10-25T00:00:00Z' },
        { local_hour: 2, valid_at_utc: '2026-10-25T01:00:00Z' },
      ],
    });
    // One geocoding lookup and one forecast, regardless of the requested span.
    expect(upstream).toHaveBeenCalledTimes(2);
    const { data } = (await ask(2)).structuredContent!;
    expect(data).not.toHaveProperty('end_hour');
    expect(data).not.toHaveProperty('missing_hours');
    expect(data).not.toHaveProperty('slots.0.local_hour');
    expect(data).toMatchObject({
      status: 'forecast',
      locality: 'Zürich (ZH)',
      provider_updated_at: '2026-10-24T18:00:00Z',
      slots: [
        {
          valid_at_utc: '2026-10-25T00:00:00Z',
          temperature_c: 4.5,
          precipitation_mm_next_hour: 0,
        },
        { valid_at_utc: '2026-10-25T01:00:00Z' },
      ],
    });
    expect(JSON.stringify(data).match(/precipitation_mm_next_hour/g)).toHaveLength(1);
    expect((await ask(3)).structuredContent?.data).toMatchObject({
      status: 'no_exact_forecast',
      slots: [],
    });
    expect(upstream.mock.calls.filter(([url]) => String(url).startsWith(forecastUrl))).toHaveLength(
      1,
    );
  },
);

it('keeps both endpoints, skips the spring gap and never includes past instants', () => {
  vi.setSystemTime(new Date('2026-03-28T23:30:00Z'));
  const series = [
    sample('2026-03-28T23:00:00Z'), // midnight in Zürich, already past
    sample('2026-03-29T00:00:00Z', 0),
    sample('2026-03-29T01:00:00Z'), // 03:00 after the spring jump
    sample('2026-03-29T02:00:00Z', 1),
    sample('2026-03-29T22:00:00Z'), // midnight on the next local date
  ];
  expect(selectHours(series, '2026-03-29', 0, 3)).toMatchObject({
    missing_hours: [0, 2],
    slots: [{ local_hour: 1, precipitation_mm_next_hour: 0 }, { local_hour: 3 }],
  });
  expect(selectHours(series, '2026-03-29', 2, 2)).toEqual({
    status: 'no_exact_forecast',
    end_hour: 2,
    missing_hours: [2],
    slots: [],
    available_utc_on_date: ['2026-03-29T00:00:00Z', '2026-03-29T01:00:00Z', '2026-03-29T02:00:00Z'],
  });
});

it('reports sparse model steps without creating hourly rain or interpolating gaps', () => {
  vi.setSystemTime(new Date('2026-10-21T00:00:00Z'));
  const series = [sample('2026-10-25T06:00:00Z'), sample('2026-10-25T12:00:00Z')];
  const result = selectHours(series, '2026-10-25', 7, 13);
  expect(result.missing_hours).toEqual([8, 9, 10, 11, 12]);
  expect(result.slots.map((slot) => slot.local_hour)).toEqual([7, 13]);
  expect(JSON.stringify(result)).not.toContain('precipitation_mm_next_hour');
});

it('accepts a full day and rejects malformed final hours', () => {
  const params = { locality: 'Zürich', hour: 0 };
  expect(hourlyForecast.input.safeParse({ ...params, end_hour: 23 }).success).toBe(true);
  for (const end_hour of [-1, 1.5, 24, '16', null]) {
    expect(hourlyForecast.input.safeParse({ ...params, end_hour }).success).toBe(false);
  }
});

it.each(profiles)(
  'credits only the geocoder for ambiguous or unknown localities on %s',
  async (profile) => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      Response.json({
        results: [
          { attrs: { ...place.attrs, label: '<b>Rüti (ZH)</b>' } },
          { attrs: { ...place.attrs, label: '<b>Rüti (GL)</b>' } },
        ],
      }),
    );
    const client = await open(profile, fetcher);
    const ask = (locality: string) => forecastCall(client, profile, { locality, hour: 18 });
    const ambiguous = await ask('Rüti');
    expect(ambiguous.structuredContent).toEqual({
      coverage: 'Swiss municipalities',
      source: 'https://docs.geo.admin.ch/access-data/search.html',
      freshness: 'published',
      attribution: expect.stringContaining('swisstopo'),
      data: { status: 'choose_locality', options: ['Rüti (ZH)', 'Rüti (GL)'] },
    });
    expect(ambiguous.content[0]!.text).not.toMatch(/MET Norway|api\.met\.no/);
    expect(JSON.parse(ambiguous.content[0]!.text)).toEqual(ambiguous.structuredContent);
    expect(fetcher).toHaveBeenCalledTimes(1);
    fetcher.mockResolvedValueOnce(Response.json({ results: [] }));
    const unknown = await ask('Unknown');
    expect(unknown.structuredContent).toEqual({
      ...ambiguous.structuredContent,
      data: { status: 'choose_locality', options: [] },
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  },
);
it('honours the longer Expires and revalidates using the original Last-Modified, never a personal identifier', async () => {
  const start = Date.UTC(2026, 0, 1);
  vi.setSystemTime(start);
  const stamp = new Date(start).toUTCString();
  const upstream = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      Response.json(observed.forecast_response, {
        headers: { Expires: new Date(start + 5 * 3600000).toUTCString(), 'Last-Modified': stamp },
      }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 304 }));
  const cache = new ForecastCache(memoryCache(), upstream);
  expect(await cache.read(47, 8)).toHaveProperty('properties');
  vi.setSystemTime(start + 4 * 3600000);
  expect(await cache.read(47, 8)).toHaveProperty('properties');
  vi.setSystemTime(start + 6 * 3600000);
  expect(await cache.read(47, 8)).toHaveProperty('properties');
  const headers = new Headers(upstream.mock.calls[1]?.[1]?.headers);
  expect(headers.get('If-Modified-Since')).toBe(stamp);
  expect(headers.get('User-Agent')).toContain('github.com/mikeldev0/swiss-open-data-mcp');
  expect(upstream).toHaveBeenCalledTimes(2);
});

it('replays the exact Swiss municipality forecast captured from the public providers', async () => {
  vi.setSystemTime(new Date('2026-12-13T23:00:00Z'));
  const fetcher = vi.fn<typeof fetch>(async (url) => {
    if (String(url).includes('SearchServer')) return Response.json(observed.locality_response);
    expect(String(url)).toBe(observed.forecast_url);
    return Response.json(observed.forecast_response);
  });
  const client = await open('lite', fetcher);
  const result = await call(client, 'swiss_query_source', {
    source: 'met-norway',
    operation: 'hourly_forecast',
    params: { locality: 'Zürich', date: '2026-12-14', hour: 18 },
  });
  expect(result.structuredContent).toMatchObject({
    freshness: 'estimated',
    data: {
      provider_updated_at: observed.forecast_response.properties.meta.updated_at,
      slots: [
        {
          valid_at_utc: '2026-12-14T17:00:00Z',
          temperature_c: 4.3,
          precipitation_mm_next_hour: 0.0,
        },
      ],
    },
  });
});

it.each([
  'Will it rain in Zürich tomorrow at 18:00?',
  'Weather: forecast temperature for Bern',
  '¿Qué tiempo hará en Zúrich entre las 15:00 y las 18:00?',
  'Wie wird das Wetter morgen in Zürich?',
  'Météo demain à Lausanne',
  'Che tempo farà domani a Lugano?',
  'Tiempo mañana en Berna',
  'Previsiun per Turitg',
])('routes a forecast request, not an observation: %s', (query) => {
  expect(findActions(query, 1)[0]?.tool).toBe('swiss_weather_forecast');
});

it('shares a cold miss and persists the three-hour minimum over restarts', async () => {
  const start = Date.UTC(2026, 0, 1);
  vi.setSystemTime(start);
  const store = memoryCache();
  const upstream = vi.fn<typeof fetch>(async () => Response.json(observed.forecast_response));
  const cache = new ForecastCache(store, upstream);
  const [first, second] = await Promise.all([cache.read(47, 8), cache.read(47, 8)]);
  expect(second).toEqual(first);
  vi.setSystemTime(start + 3 * 3600000 - 1);
  await new ForecastCache(store, upstream).read(47, 8);
  expect(upstream).toHaveBeenCalledTimes(1);
  vi.setSystemTime(start + 3 * 3600000);
  await cache.read(47, 8);
  expect(upstream).toHaveBeenCalledTimes(2);
});

it('never saves malformed data or serves stale data after an invalid refresh', async () => {
  const start = Date.UTC(2026, 0, 1);
  vi.setSystemTime(start);
  const store = memoryCache();
  const upstream = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(observed.forecast_response))
    .mockResolvedValueOnce(
      Response.json(
        { error: 'invalid' },
        { headers: { Expires: new Date(start + 8 * 3600000).toUTCString() } },
      ),
    )
    .mockResolvedValueOnce(Response.json(observed.forecast_response));
  const cache = new ForecastCache(store, upstream);
  await cache.read(47, 8);
  vi.setSystemTime(start + 3 * 3600000);
  await expect(cache.read(47, 8)).rejects.toThrow();
  // The persisted entry must contain only the retry deadline after a bad refresh.
  expect(store.get('lat=47&lon=8')).toEqual({ until: start + 8 * 3600000 });
  vi.setSystemTime(start + 8 * 3600000 - 1);
  await expect(new ForecastCache(store, upstream).read(47, 8)).rejects.toThrow(
    'temporarily unavailable',
  );
  expect(upstream).toHaveBeenCalledTimes(2);
  vi.setSystemTime(start + 8 * 3600000);
  await expect(cache.read(47, 8)).resolves.toHaveProperty('properties');
  expect(upstream).toHaveBeenCalledTimes(3);
});

it('applies Retry-After to all locations after MET throttling', async () => {
  const start = Date.UTC(2026, 0, 1);
  vi.setSystemTime(start);
  const store = memoryCache();
  const upstream = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '120' } }))
    .mockResolvedValueOnce(Response.json(observed.forecast_response));
  await expect(new ForecastCache(store, upstream).read(47, 8)).rejects.toThrow('429');
  const restarted = new ForecastCache(store, upstream);
  vi.setSystemTime(start + 119000);
  await expect(restarted.read(46, 8)).rejects.toThrow('429');
  expect(upstream).toHaveBeenCalledTimes(1);
  vi.setSystemTime(start + 120000);
  await expect(restarted.read(46, 8)).resolves.toHaveProperty('properties');
});

it('caps provider Expires and Retry-After at 24 hours', async () => {
  const start = Date.UTC(2026, 0, 1);
  vi.setSystemTime(start);
  const upstream = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      Response.json(observed.forecast_response, {
        headers: { Expires: new Date(start + 365 * 86400000).toUTCString() },
      }),
    )
    .mockResolvedValueOnce(Response.json(observed.forecast_response));
  const cache = new ForecastCache(memoryCache(), upstream);
  await cache.read(47, 8);
  vi.setSystemTime(start + 24 * 3600000);
  await cache.read(47, 8);
  expect(upstream).toHaveBeenCalledTimes(2);

  const throttled = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      new Response(null, { status: 429, headers: { 'Retry-After': '999999999' } }),
    )
    .mockResolvedValueOnce(Response.json(observed.forecast_response));
  const store = memoryCache();
  vi.setSystemTime(start);
  await expect(new ForecastCache(store, throttled).read(47, 8)).rejects.toThrow('429');
  vi.setSystemTime(start + 24 * 3600000);
  await expect(new ForecastCache(store, throttled).read(46, 8)).resolves.toHaveProperty(
    'properties',
  );
});

it('sanitizes cache entries poisoned before the 24-hour cap', async () => {
  const start = Date.UTC(2026, 0, 1);
  vi.setSystemTime(start);
  const store = memoryCache();
  const upstream = vi.fn<typeof fetch>(async () => Response.json(observed.forecast_response));
  const seed = new ForecastCache(store, upstream);
  await seed.read(47, 8);
  const entry = store.get('lat=47&lon=8');
  if (!entry || typeof entry !== 'object' || Array.isArray(entry))
    throw new Error('Missing forecast entry');
  store.put('lat=47&lon=8', { ...entry, until: start + 365 * 86400000 });
  store.put('paused', start + 365 * 86400000);
  vi.setSystemTime(start + 24 * 3600000);
  await expect(new ForecastCache(store, upstream).read(47, 8)).resolves.toHaveProperty(
    'properties',
  );
  expect(upstream).toHaveBeenCalledTimes(2);
});

it('never starts 20 provider calls within a rolling second', async () => {
  const start = Date.UTC(2026, 0, 1);
  vi.setSystemTime(start);
  const upstream = vi.fn<typeof fetch>(async () => Response.json(observed.forecast_response));
  const cache = new ForecastCache(memoryCache(), upstream);
  await Promise.all(Array.from({ length: 19 }, (_, i) => cache.read(47, 8 + i / 100)));
  vi.setSystemTime(start + 999);
  await expect(cache.read(46, 7)).rejects.toThrow('429');
  expect(upstream).toHaveBeenCalledTimes(19);
  vi.setSystemTime(start + 1000);
  await expect(cache.read(46, 7)).resolves.toHaveProperty('properties');
});

it('surfaces HTTP 203 as a product-version warning, never forecast data or another upstream call', async () => {
  vi.setSystemTime(new Date('2026-10-24T21:00:00Z'));
  const upstream = vi.fn<typeof fetch>(async (url) =>
    String(url).includes('SearchServer')
      ? Response.json({ results: [place] })
      : Response.json(observed.forecast_response, { status: 203 }),
  );
  const client = await open('full', upstream);
  const args = { locality: 'Zürich', date: '2026-10-25', hour: 2 };
  for (let i = 0; i < 2; i++) {
    const result = await call(client, 'swiss_weather_forecast', args);
    expect(result.isError).toBe(true);
    expect(result.structuredContent?.data).toBeUndefined();
    expect(result.content[0]?.text).toContain(
      'deprecated or beta (HTTP 203). No forecast returned.',
    );
  }
  expect(upstream.mock.calls.filter(([url]) => String(url).startsWith(forecastUrl))).toHaveLength(
    1,
  );
});

const officialRedirect = (headers: Record<string, string> = {}): Response =>
  new Response(null, {
    status: 307,
    headers: { Location: forecastUrl + '/?lon=8&lat=47', ...headers },
  });

it('follows one official forecast redirect with the same deadline and the longest expiry', async () => {
  const start = Date.UTC(2026, 0, 1);
  vi.setSystemTime(start);
  const timeout = vi.spyOn(AbortSignal, 'timeout');
  const upstream = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      officialRedirect({ Expires: new Date(start + 5 * 3600000).toUTCString() }),
    )
    .mockResolvedValueOnce(Response.json(observed.forecast_response));
  const cache = new ForecastCache(memoryCache(), upstream);
  try {
    await expect(cache.read(47, 8)).resolves.toHaveProperty('properties');
    const [initial, redirected] = upstream.mock.calls;
    expect(String(redirected?.[0])).toBe(forecastUrl + '/?lon=8&lat=47');
    expect(redirected?.[1]?.signal).toBe(initial?.[1]?.signal);
    expect(timeout).toHaveBeenCalledExactlyOnceWith(providerTimeoutMs);
    vi.setSystemTime(start + 4 * 3600000);
    await expect(cache.read(47, 8)).resolves.toHaveProperty('properties');
    expect(upstream).toHaveBeenCalledTimes(2);
  } finally {
    timeout.mockRestore();
  }
});

it.each([
  ['another host', 'https://example.test/forecast?lat=47&lon=8'],
  ['another product version', forecastUrl.replace('/2.0/', '/3.0/') + '?lat=47&lon=8'],
  ['different coordinates', forecastUrl + '/?lat=46&lon=8'],
])('does not follow a forecast redirect to %s', async (_label, target) => {
  const upstream = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(officialRedirect({ Location: target }));
  await expect(new ForecastCache(memoryCache(), upstream).read(47, 8)).rejects.toThrow('307');
  expect(upstream).toHaveBeenCalledTimes(1);
});

it('stops at a second redirect instead of repeating the provider request', async () => {
  const upstream = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(officialRedirect())
    .mockResolvedValueOnce(officialRedirect({ Location: forecastUrl + '?lat=47&lon=8' }));
  await expect(new ForecastCache(memoryCache(), upstream).read(47, 8)).rejects.toThrow('307');
  expect(upstream).toHaveBeenCalledTimes(2);
});

it('does not start a redirect hop when the original deadline has elapsed', async () => {
  const controller = new AbortController();
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);
  const upstream = vi.fn<typeof fetch>(async () => {
    controller.abort();
    return officialRedirect();
  });
  try {
    await expect(new ForecastCache(memoryCache(), upstream).read(47, 8)).rejects.toThrow();
    expect(upstream).toHaveBeenCalledTimes(1);
  } finally {
    timeout.mockRestore();
  }
});

it('counts a redirect hop against the same rolling allowance as other locations', async () => {
  vi.setSystemTime(Date.UTC(2026, 0, 1));
  const upstream = vi.fn<typeof fetch>(async () => Response.json(observed.forecast_response));
  upstream.mockResolvedValueOnce(officialRedirect());
  const cache = new ForecastCache(memoryCache(), upstream);
  const redirected = cache.read(47, 8);
  const peers = Array.from({ length: 18 }, (_, i) => cache.read(47, 9 + i / 100));
  await expect(redirected).rejects.toThrow('429');
  await Promise.all(peers);
  expect(upstream).toHaveBeenCalledTimes(19);
});
