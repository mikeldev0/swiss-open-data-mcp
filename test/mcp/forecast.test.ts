import observed from '@test/fixtures/zurich-forecast.json';
import { afterEach, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { handleMcp } from '@/mcp/handler';
import { fetchForecast, forecastUrl } from '@/mcp/forecast-cache';
import { findActions } from '@/mcp/discovery';
import { call } from '@test/helpers';
import type { Profile } from '@/mcp/names';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
function memoryCache() {
  const responses = new Map<string, Response>();
  return {
    match: async (key: string) => responses.get(key)?.clone(),
    put: async (key: string, r: Response) => {
      responses.set(key, r.clone());
    },
  };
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
async function open(profile: Profile, fetcher: typeof fetch) {
  const client = new Client({ name: 'forecast-test', version: '1' });
  const url = new URL(profile === 'lite' ? '/mcp' : '/mcp/full', 'https://swiss-mcp.test');
  await client.connect(
    new StreamableHTTPClientTransport(url, {
      fetch: (input, init) => handleMcp(new Request(input, init), { profile, fetcher }),
    }),
  );
  return client;
}
it('finds forecast rather than an observation for a future Swiss weather question', () => {
  expect(findActions('¿Qué tiempo hará mañana en Zürich a las 18?', 1)[0]?.tool).toBe(
    'swiss_weather_forecast',
  );
  expect(findActions('current weather at station BER', 1)[0]?.tool).toBe('swiss_weather_now');
});
it.each(['lite', 'full'] as const)(
  'reports exact local hours and units through %s Streamable HTTP',
  async (profile) => {
    vi.setSystemTime(new Date('2026-10-24T21:00:00Z'));
    vi.stubGlobal('caches', { default: memoryCache() });
    const upstream = vi.fn<typeof fetch>(async (input) => {
      if (String(input).includes('SearchServer')) return Response.json({ results: [place] });
      expect(String(input)).toBe(forecastUrl + '?lat=47.3772&lon=8.5273');
      return Response.json(
        makeModel([sample('2026-10-25T00:00:00Z', 0), sample('2026-10-25T01:00:00Z')]),
      );
    });
    const client = await open(profile, upstream);
    try {
      const ask = (hour: number) => {
        const params = { locality: 'Zürich', date: '2026-10-25', hour };
        return profile === 'full'
          ? call(client, 'swiss_weather_forecast', params)
          : call(client, 'swiss_query_source', {
              source: 'met-norway',
              operation: 'hourly_forecast',
              params,
            });
      };
      const { data } = (await ask(2)).structuredContent!;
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
      expect(
        upstream.mock.calls.filter(([url]) => String(url).startsWith(forecastUrl)),
      ).toHaveLength(1);
    } finally {
      await client.close();
    }
  },
);
it('does not send an ambiguous or unknown locality to MET', async () => {
  const fetcher = vi.fn<typeof fetch>(async () =>
    Response.json({
      results: [
        { attrs: { ...place.attrs, label: '<b>Rüti (ZH)</b>' } },
        { attrs: { ...place.attrs, label: '<b>Rüti (GL)</b>' } },
      ],
    }),
  );
  const client = await open('full', fetcher);
  try {
    expect(
      (await call(client, 'swiss_weather_forecast', { locality: 'Rüti', hour: 18 }))
        .structuredContent?.data,
    ).toEqual({ status: 'choose_locality', options: ['Rüti (ZH)', 'Rüti (GL)'] });
    expect(fetcher).toHaveBeenCalledTimes(1);
  } finally {
    await client.close();
  }
});
it('honours the longer Expires and revalidates using the original Last-Modified, never a personal identifier', async () => {
  const start = Date.UTC(2026, 0, 1);
  vi.setSystemTime(start);
  vi.stubGlobal('caches', { default: memoryCache() });
  const stamp = new Date(start).toUTCString();
  const upstream = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      Response.json(
        { a: 1 },
        {
          headers: { Expires: new Date(start + 5 * 3600000).toUTCString(), 'Last-Modified': stamp },
        },
      ),
    )
    .mockResolvedValueOnce(new Response(null, { status: 304 }));
  const key = forecastUrl + '?lat=47&lon=8';
  expect(await fetchForecast(key, upstream)).toEqual({ a: 1 });
  vi.setSystemTime(start + 4 * 3600000);
  expect(await fetchForecast(key, upstream)).toEqual({ a: 1 });
  vi.setSystemTime(start + 6 * 3600000);
  expect(await fetchForecast(key, upstream)).toEqual({ a: 1 });
  const headers = new Headers(upstream.mock.calls[1]?.[1]?.headers);
  expect(headers.get('If-Modified-Since')).toBe(stamp);
  expect(headers.get('User-Agent')).toContain('github.com/mikeldev0/swiss-open-data-mcp');
  expect(upstream).toHaveBeenCalledTimes(2);
});

it('replays the exact Swiss municipality forecast captured from the public providers', async () => {
  vi.setSystemTime(new Date('2026-12-13T23:00:00Z'));
  vi.stubGlobal('caches', { default: memoryCache() });
  const fetcher = vi.fn<typeof fetch>(async (url) => {
    if (String(url).includes('SearchServer')) return Response.json(observed.locality_response);
    expect(String(url)).toBe(observed.forecast_url);
    return Response.json(observed.forecast_response);
  });
  const client = await open('lite', fetcher);
  try {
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
  } finally {
    await client.close();
  }
});
