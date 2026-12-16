import { createContext } from 'astro/middleware';
import { afterEach, expect, it, vi } from 'vitest';
import { ALL as openai } from '@/pages/mcp/openai';
import { ALL as claude } from '@/pages/mcp/claude';
import observed from '@test/fixtures/zurich-forecast.json';

const { getByName, read } = vi.hoisted(() => ({ getByName: vi.fn(), read: vi.fn() }));
vi.mock('cloudflare:workers', () => ({
  env: {
    WEATHER_FORECAST: { getByName },
    RATE_LIMITER: { limit: async () => ({ success: true }) },
  },
}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it.each([
  ['/mcp/openai', openai],
  ['/mcp/claude', claude],
] as const)('uses the shared forecast cache through the actual %s route', async (path, route) => {
  vi.setSystemTime(new Date('2026-12-13T23:00:00Z'));
  const places = vi.fn<typeof fetch>(async () => Response.json(observed.locality_response));
  vi.stubGlobal('fetch', places);
  getByName.mockReturnValue({ read });
  read.mockResolvedValue(observed.forecast_response);

  const request = new Request('https://swissdatamcp.ch' + path, {
    method: 'POST',
    headers: { Accept: 'application/json, text/event-stream', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'swiss_weather_forecast',
        arguments: { locality: 'Zürich', date: '2026-12-14', hour: 18 },
      },
    }),
  });
  const response = await route(createContext({ request, defaultLocale: 'en' }));
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    result: {
      structuredContent: {
        freshness: 'estimated',
        attribution: expect.stringMatching(/MET Norway.*CC BY 4\.0/),
        data: {
          provider_updated_at: observed.forecast_response.properties.meta.updated_at,
          slots: [{ valid_at_utc: '2026-12-14T17:00:00Z', temperature_c: 4.3 }],
        },
      },
    },
  });
  expect(places).toHaveBeenCalledOnce();
  expect(String(places.mock.calls[0]?.[0])).toContain(
    'api3.geo.admin.ch/rest/services/ech/SearchServer',
  );
  expect(getByName).toHaveBeenCalledExactlyOnceWith('met-norway');
  expect(read).toHaveBeenCalledExactlyOnceWith(47.3772, 8.5273);
});
