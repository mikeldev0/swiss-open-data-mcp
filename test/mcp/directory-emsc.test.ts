import { expect, it, vi } from 'vitest';
import { call, connectHttp, noUpstream } from '@test/helpers';

const host = 'https://swiss-open-data-preview.example.workers.dev';
const tool = 'swiss_emsc_seismic_events';
const args = { from_date: '2026-11-01', to_date: '2026-11-30', min_magnitude: 1.5, limit: 1 };
const source = 'https://www.seismicportal.eu/fdsn-wsevent.html';

// Reduced EMSC-CSEM SeismicPortal FDSN record, CC BY 4.0 (see docs/directory-emsc.md).
const feature = {
  type: 'Feature',
  id: '20261130_0000219',
  geometry: { type: 'Point', coordinates: [6.9686, 46.2403, 0.6] },
  properties: {
    time: '2026-11-30T15:00:00.141061Z',
    lat: 46.2403,
    lon: 6.9686,
    depth: -0.6,
    mag: 2,
    magtype: 'ml',
    evtype: 'ke',
  },
};
const sample = { type: 'FeatureCollection', metadata: { count: 1 }, features: [feature] };

it.each(['plugin-preview', 'claude-preview'] as const)(
  'answers “Which seismic event did EMSC last report near Switzerland in November 2026?” in %s',
  async (profile) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json(sample));
    const path = profile === 'plugin-preview' ? '/mcp/openai' : '/mcp/claude';
    const client = await connectHttp(new URL(path, host), { profile, fetcher });
    const discovery = (await client.listTools()).tools.find(({ name }) => name === tool);
    expect(discovery?.description).toMatch(/EMSC.*not the Swiss SED/i);
    const answer = await call(client, tool, args);
    expect(answer.structuredContent).toMatchObject({
      source,
      coverage: expect.stringContaining('neighbouring countries'),
      freshness: 'published',
      attribution: expect.stringMatching(
        /EMSC-CSEM.*CC BY 4.0.*creativecommons.org.*Filtered and reformatted/,
      ),
      data: [
        {
          id: '20261130_0000219',
          time_utc: '2026-11-30T15:00:00.141061Z',
          latitude: 46.2403,
          longitude: 6.9686,
          depth_km: -0.6,
          magnitude: 2,
          magnitude_type: 'ml',
          event_type_code: 'ke',
        },
      ],
    });
    expect(JSON.parse(answer.content[0]!.text)).toEqual(answer.structuredContent);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const url = new URL(String(fetcher.mock.calls[0]![0]));
    expect(url.origin + url.pathname).toBe('https://www.seismicportal.eu/fdsnws/event/1/query');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      format: 'json',
      starttime: '2026-11-01',
      endtime: '2026-11-30T23:59:59.999999',
      minlatitude: '45.8',
      minlongitude: '5.9',
      maxlatitude: '47.9',
      maxlongitude: '10.6',
      minmagnitude: '1.5',
      limit: '1',
      orderby: 'time',
      nodata: '204',
    });
  },
);

it('rejects invalid windows and caller coordinates before contacting EMSC', async () => {
  const fetcher = vi.fn(noUpstream);
  const client = await connectHttp(new URL('/mcp/openai', host), {
    profile: 'plugin-preview',
    fetcher,
  });
  for (const invalid of [
    { from_date: '2026-10-30' },
    { to_date: '2026-10-31' },
    { from_date: '2999-11-01', to_date: '2999-11-02' },
    { limit: 11 },
    { latitude: 46 },
  ]) {
    expect((await call(client, tool, { ...args, ...invalid })).isError).toBe(true);
  }
  expect(fetcher).not.toHaveBeenCalled();
});

it('distinguishes FDSN no-data from incomplete, inconsistent or unavailable publications', async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(null, { status: 204 }));
  const client = await connectHttp(new URL('/mcp/claude', host), {
    profile: 'claude-preview',
    fetcher,
  });
  expect((await call(client, tool, args)).structuredContent).toMatchObject({ source, data: [] });
  for (const response of [
    Response.json(sample, { status: 206 }),
    Response.json({ ...sample, metadata: { count: 2 } }),
    Response.json({
      ...sample,
      features: [{ ...feature, properties: { ...feature.properties, lon: 23 } }],
    }),
    Response.json({
      ...sample,
      features: [{ ...feature, properties: { ...feature.properties, mag: 0.1 } }],
    }),
    new Response('private response', { status: 429 }),
  ]) {
    fetcher.mockResolvedValueOnce(response);
    const failure = await call(client, tool, args);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text).toContain(source);
    expect(failure.content[0]?.text).not.toContain('private response');
  }
  expect(fetcher).toHaveBeenCalledTimes(6);
});

it.each(['lite', 'full', 'plugin', 'claude'] as const)(
  'does not expose the EMSC candidate on public %s',
  async (profile) => {
    const fetcher = vi.fn(noUpstream);
    const path = { lite: '/mcp', full: '/mcp/full', plugin: '/mcp/openai', claude: '/mcp/claude' }[
      profile
    ];
    const client = await connectHttp(new URL(path, 'https://swissdatamcp.ch'), {
      profile,
      fetcher,
    });
    const names = (await client.listTools()).tools.map(({ name }) => name);
    expect(names).not.toContain(tool);
    if (profile === 'full') expect(names).toContain('swiss_seismic_events');
    expect((await call(client, tool, args)).isError).toBe(true);
    expect(fetcher).not.toHaveBeenCalled();
  },
);
