import { expect, it, vi } from 'vitest';
import type { DirectoryProfile } from '@/mcp/directory';
import { call, connectHttp } from '@test/helpers';

// Activate the candidate only in the test process and use the real MCP HTTP handlers.
vi.mock(import('@/mcp/directory'), async (original) => {
  const { directoryTools, ...rest } = await original();
  const { directoryTransport } = await import('@/mcp/directory-transport');
  return {
    ...rest,
    directoryTools: {
      ...directoryTools,
      plugin: new Map([...directoryTools.plugin, ...directoryTransport]),
      claude: new Map([...directoryTools.claude, ...directoryTransport]),
    },
  };
});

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
