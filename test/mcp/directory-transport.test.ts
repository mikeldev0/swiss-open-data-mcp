import { expect, it, vi } from 'vitest';
import { directoryProfileForRequest, type DirectoryProfile } from '@/mcp/directory';
import { call, connectHttp, noUpstream } from '@test/helpers';

const zurich = { id: '8503000', name: 'Zürich HB' };
const winterthur = { id: '8506000', name: 'Winterthur' };
const from = { station: zurich, departure: '2026-12-17T14:01:00+0100' };
const to = { station: winterthur, arrival: '2026-12-17T14:22:00+0100' };
const connection = { from, to, transfers: 0, duration: '00d00:21:00', products: ['S11'] };
const layer = 'ch.bav.haltestellen-oev';
const registryUrl = `https://api3.geo.admin.ch/rest/services/ech/MapServer/${layer}`;
const stopDataset = 'https://opendata.swiss/en/dataset/haltestellen-des-offentlichen-verkehrs';
const stopFeature = (id: string, type = 'Haltestelle und Bedienpunkt') => ({
  featureId: Number(id),
  layerBodId: layer,
  attributes: { betriebspunkttyp_de: type },
});
const board = { station: zurich, stationboard: [{ to: winterthur.name, stop: from }] };

const clientFor = (fetcher: typeof fetch, profile: DirectoryProfile = 'claude') =>
  connectHttp(
    new URL(`https://swissdatamcp.ch/mcp/${profile === 'plugin' ? 'openai' : 'claude'}`),
    {
      profile,
      fetcher,
    },
  );

it.each(['plugin', 'claude'] as const)(
  'lists read-only public IDs and only sends those IDs to both providers on %s',
  async (profile) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ feature: stopFeature(zurich.id) }))
      .mockResolvedValueOnce(Response.json(board))
      .mockResolvedValueOnce(
        Response.json({
          features: [stopFeature(winterthur.id), stopFeature(zurich.id, 'Haltestelle')],
        }),
      )
      .mockResolvedValueOnce(Response.json({ connections: [connection] }));
    const client = await clientFor(fetcher, profile);
    const { tools } = await client.listTools();
    const departureTool = tools.find(({ name }) => name === 'swiss_departures');
    expect(departureTool).toMatchObject({
      annotations: { readOnlyHint: true, destructiveHint: false },
      inputSchema: { additionalProperties: false, required: ['station_id'] },
    });
    const connectionsTool = tools.find(({ name }) => name === 'swiss_transport_connections');
    expect(connectionsTool).toMatchObject({
      annotations: { readOnlyHint: true, destructiveHint: false },
      inputSchema: { additionalProperties: false, required: ['from_id', 'to_id'] },
    });
    const departures = await call(client, 'swiss_departures', { station_id: zurich.id, limit: 1 });
    expect(departures.structuredContent).toMatchObject({
      attribution: expect.stringContaining(stopDataset),
      freshness: 'live',
      data: { station: zurich, departures: [{ departure: from.departure }] },
    });
    const trips = await call(client, 'swiss_transport_connections', {
      from_id: zurich.id,
      to_id: winterthur.id,
      date: '2026-12-17',
      time: '14:00',
    });
    expect(trips.structuredContent).toMatchObject({
      source: 'https://transport.opendata.ch/docs.html#source',
      attribution: expect.stringMatching(/opentransportdata\.swiss.*OpenStreetMap/),
      data: [connection],
    });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      `${registryUrl}/8503000?returnGeometry=false&lang=en`,
      'https://transport.opendata.ch/v1/stationboard?station=8503000&limit=1',
      `${registryUrl}/8503000,8506000?returnGeometry=false&lang=en`,
      'https://transport.opendata.ch/v1/connections?from=8503000&to=8506000&limit=3&date=2026-12-17&time=14%3A00',
    ]);
  },
);

it('rejects names, coordinates and extra fields before making a provider request', async () => {
  const fetcher = vi.fn<typeof fetch>();
  const client = await clientFor(fetcher);
  const names = await call(client, 'swiss_departures', { station_id: 'Zürich HB' });
  const point = await call(client, 'swiss_transport_connections', {
    from_id: '47.3,8.5',
    to_id: winterthur.id,
  });
  const waypoint = await call(client, 'swiss_transport_connections', {
    from_id: zurich.id,
    to_id: winterthur.id,
    via: ['Bern'],
  });
  expect([names.isError, point.isError, waypoint.isError]).toEqual([true, true, true]);
  expect(fetcher).not.toHaveBeenCalled();
});

it.each([
  [new Response(null, { status: 404 }), 'Use exact active Swiss passenger-stop IDs'],
  [
    Response.json({
      features: [stopFeature(zurich.id), stopFeature(winterthur.id, 'Bedienpunkt')],
    }),
    'Use exact active Swiss passenger-stop IDs',
  ],
  [
    Response.json({ features: [stopFeature(zurich.id)] }),
    'Use exact active Swiss passenger-stop IDs',
  ],
  [Response.json({ unexpected: true }), 'Public Swiss stop IDs could not be verified'],
  [new Response(null, { status: 503 }), 'Public Swiss stop IDs could not be verified'],
])('does not forward unverified IDs when official validation fails', async (upstream, message) => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(upstream);
  const client = await clientFor(fetcher);
  const result = await call(client, 'swiss_transport_connections', {
    from_id: zurich.id,
    to_id: winterthur.id,
  });
  expect(result).toMatchObject({
    isError: true,
    content: [{ type: 'text', text: expect.stringMatching(`^${message}.*${stopDataset}$`) }],
  });
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
    `${registryUrl}/8503000,8506000?returnGeometry=false&lang=en`,
  ]);
});

const previewHost = 'https://swiss-open-data-preview.example.workers.dev';
const eventsTool = 'swiss_station_events';
const eventTime = '2026-12-17T14:01:00+0100';
const prediction = '2026-12-17T14:03:00+0100';
const timeQuery = '2026-12-17 14:00';

function stationEventsClient(
  fetcher: typeof fetch,
  platform: 'plugin' | 'claude',
  origin = previewHost,
  enablePreview = true,
) {
  const url = new URL(platform === 'plugin' ? '/mcp/openai' : '/mcp/claude', origin);
  const env = enablePreview ? { MCP_DIRECTORY_PREVIEW: platform } : {};
  const profile = directoryProfileForRequest(platform, url.href, env);
  return connectHttp(url, { profile, fetcher });
}

it.each([
  { platform: 'plugin', type: 'departure', expectedPrediction: prediction },
  { platform: 'claude', type: 'arrival', expectedPrediction: null },
] as const)(
  'uses only a verified public stop ID for $type on the $platform preview',
  async (scenario) => {
    const { platform, type, expectedPrediction } = scenario;
    const entry = {
      to: winterthur.name,
      stop: {
        station: zurich,
        departure: eventTime,
        prognosis: { arrival: prediction, departure: prediction },
      },
    };
    const fetcher = vi
      .fn(noUpstream)
      .mockResolvedValueOnce(Response.json({ feature: stopFeature(zurich.id) }))
      .mockResolvedValueOnce(Response.json({ station: zurich, stationboard: [entry, entry] }));
    const client = await stationEventsClient(fetcher, platform);
    const { tools } = await client.listTools();
    const definition = tools.find(({ name }) => name === eventsTool);
    expect(definition).toMatchObject({
      annotations: {
        title: 'Get arrivals or departures by Swiss public stop ID',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
      inputSchema: {
        additionalProperties: false,
        required: ['id', 'type'],
        properties: {
          id: { type: 'string', pattern: '^85\\d{5}$' },
          type: { enum: ['departure', 'arrival'] },
          limit: { minimum: 1, maximum: 10 },
        },
      },
    });
    const result = await call(client, eventsTool, {
      id: zurich.id,
      type,
      datetime: timeQuery,
      limit: 1,
    });
    expect(result.structuredContent).toMatchObject({
      source: 'https://transport.opendata.ch/docs.html#source',
      attribution: expect.stringMatching(/opentransportdata\.swiss.*Federal Office of Transport/),
      freshness: 'live',
      data: {
        station: zurich,
        type,
        events: [{ time: eventTime, predicted_time: expectedPrediction }],
      },
    });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      `${registryUrl}/8503000?returnGeometry=false&lang=en`,
      `https://transport.opendata.ch/v1/stationboard?id=8503000&type=${type}&limit=1&datetime=2026-12-17+14%3A00`,
    ]);
  },
);

it.each([
  { station: 'Zürich HB', type: 'arrival' },
  { id: 'Zürich HB', type: 'arrival' },
  { id: '47.3,8.5', type: 'arrival' },
  { id: zurich.id, type: 'arrival', latitude: 47.3, longitude: 8.5 },
  { id: zurich.id },
  { id: zurich.id, type: 'arrival', datetime: '2026-02-31 14:00' },
  { id: zurich.id, type: 'arrival', limit: 11 },
])('rejects invalid station-board input before either provider request: %j', async (args) => {
  const fetcher = vi.fn(noUpstream);
  const client = await stationEventsClient(fetcher, 'plugin');
  expect((await call(client, eventsTool, args)).isError).toBe(true);
  expect(fetcher).not.toHaveBeenCalled();
});

it('does not request a timetable for an ID that fails public passenger-stop verification', async () => {
  const fetcher = vi
    .fn(noUpstream)
    .mockResolvedValueOnce(Response.json({ feature: stopFeature(zurich.id, 'Bedienpunkt') }));
  const client = await stationEventsClient(fetcher, 'claude');
  const result = await call(client, eventsTool, { id: zurich.id, type: 'arrival' });
  expect(result.isError).toBe(true);
  expect(result.content[0]?.text).toContain(stopDataset);
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
    `${registryUrl}/8503000?returnGeometry=false&lang=en`,
  ]);
});

it('keeps an empty station board distinct from a failed timetable request', async () => {
  const passengerStop = { feature: stopFeature(zurich.id) };
  const fetcher = vi
    .fn(noUpstream)
    .mockResolvedValueOnce(Response.json(passengerStop))
    .mockResolvedValueOnce(Response.json({ station: zurich, stationboard: [] }))
    .mockResolvedValueOnce(Response.json(passengerStop))
    .mockResolvedValueOnce(new Response(null, { status: 429 }));
  const client = await stationEventsClient(fetcher, 'plugin');
  const args = { id: zurich.id, type: 'arrival' };
  const empty = await call(client, eventsTool, args);
  expect(empty.isError).toBeFalsy();
  expect(empty.structuredContent?.data).toEqual({ station: zurich, type: 'arrival', events: [] });
  const unavailable = await call(client, eventsTool, args);
  expect(unavailable.isError).toBe(true);
  expect(unavailable.content[0]?.text).toContain('Provider HTTP 429');
  expect(unavailable.content[0]?.text).toContain('https://transport.opendata.ch/docs.html#source');
  expect(fetcher).toHaveBeenCalledTimes(4);
});

it.each(['plugin', 'claude'] as const)(
  'keeps the station board unlisted and unavailable outside the opted-in %s preview',
  async (platform) => {
    const fetcher = vi.fn(noUpstream);
    const publicClient = await stationEventsClient(fetcher, platform, 'https://swissdatamcp.ch');
    const disabledPreview = await stationEventsClient(fetcher, platform, previewHost, false);
    for (const client of [publicClient, disabledPreview]) {
      const { tools } = await client.listTools();
      expect(tools.map(({ name }) => name)).not.toContain(eventsTool);
      const result = await call(client, eventsTool, { id: zurich.id, type: 'arrival' });
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toContain('not found');
    }
    expect(fetcher).not.toHaveBeenCalled();
  },
);
