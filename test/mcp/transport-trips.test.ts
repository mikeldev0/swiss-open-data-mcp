import type { JsonValue } from '@/lib/json';
import { describe, expect, it, vi } from 'vitest';
import { call, connect, connectHttp } from '@test/helpers';
import { endpointPath } from '@/mcp/names';
import { createApi } from '@/mcp/http';
import type { Operation } from '@/mcp/sources/operation';
import { tripOperations } from '@/mcp/sources/transport-trips';

const query = { from: 'Bern', to: 'Basel SBB' };
const bern = { id: '8507000', name: 'Bern' };
const basel = { id: '8500010', name: 'Basel SBB' };
const departure = '2026-12-11T11:04:00+0100';
const from = { station: bern, departure, platform: '8' };
const to = { station: basel, arrival: '2026-12-11T12:00:00+0100', platform: '6' };
const section = { departure: from, arrival: to, journey: { category: 'IC', operator: 'SBB' } };
const summary = { from, to, transfers: 0, duration: '00d00:56:00', products: ['IC 61'] };
const connection = { ...summary, sections: [section] };
const quote = {
  currency: 'CHF',
  product: 'Streckenbillett',
  fares: { '2nd': { full: 42, halfFare: 21 }, '1st': { full: 72, halfFare: 36 } },
};

const responseWith = (record: JsonValue) => Response.json({ connections: [record] });
const connections = tripOperations.connections;
const fare = tripOperations.fare_for_itinerary;
const run = (op: Operation, fetcher: typeof fetch, params: JsonValue) =>
  op.run(createApi(fetcher), op.input.parse(params));

describe('public transport connections', () => {
  it('keeps the existing default query and array result without raw legs', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ connections: [connection] }));
    const result = await run(connections, fetcher, query);
    expect(String(fetcher.mock.calls[0]?.[0])).toBe(
      'https://transport.opendata.ch/v1/connections?from=Bern&to=Basel+SBB&limit=3',
    );
    expect(JSON.parse(JSON.stringify(result))).toEqual([
      { ...summary, itinerary_id: expect.stringMatching(/^[a-f0-9]{64}$/) },
    ]);
  });

  it('stops after three failed lookups and reports the final provider status on Lite', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(new Response(null, { status: 502 }))
      .mockResolvedValueOnce(new Response(null, { status: 504 }))
      .mockResolvedValue(responseWith(connection));
    const client = await connect(fetcher);
    const result = await call(client, 'swiss_transport_connections', query);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe(
      'Provider HTTP 504. Source: https://transport.opendata.ch/',
    );
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it.each([
    { response: new Response(null, { status: 429 }), error: 'Provider HTTP 429' },
    { response: new Response('{'), error: SyntaxError },
    { response: Response.json(null), error: TypeError },
  ])('does not retry a refusal or malformed answer ($error)', async ({ response, error }) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response)
      .mockResolvedValue(responseWith(connection));
    await expect(run(connections, fetcher, query)).rejects.toThrow(error);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it.each(['lite', 'full'] as const)(
    'does not retry a non-Error rejection even if it is named TimeoutError (%s)',
    async (profile) => {
      const fetcher = vi
        .fn<typeof fetch>()
        .mockRejectedValue({ name: 'TimeoutError', message: 'private upstream detail' });
      const client = await connect(fetcher, profile);
      const result =
        profile === 'lite'
          ? await call(client, 'swiss_query_source', {
              source: 'transport',
              operation: 'connections',
              params: query,
            })
          : await call(client, 'swiss_transport_connections', query);
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toBe(
        'The upstream data could not be retrieved. Retry later or visit the source directly. Source: https://transport.opendata.ch/',
      );
      expect(fetcher).toHaveBeenCalledTimes(1);
    },
  );

  it('releases a refused response without losing Retry-After or exposing cleanup errors', async () => {
    const cancel = vi.fn(async () => {
      throw new TypeError('stream closed');
    });
    const fetcher = vi.fn<typeof fetch>(
      async () =>
        new Response(new ReadableStream<Uint8Array>({ cancel }), {
          status: 503,
          headers: { 'Retry-After': '60' },
        }),
    );
    const client = await connectHttp(new URL('https://test.example/mcp'), { fetcher });
    const result = await call(client, 'swiss_transport_connections', query);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe(
      'Provider HTTP 503. Source: https://transport.opendata.ch/',
    );
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it('uses repeated array keys, paired local time and provider-specific query names', async () => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      Response.json({ connections: [connection, connection] }),
    );
    const result = await run(connections, fetcher, {
      ...query,
      limit: 1,
      via: ['Olten', 'Liestal'],
      date: '2026-12-11',
      time: '12:00',
      arrive_by: true,
      transportations: ['train', 'tram'],
      walking_speed_kmh: 3.5,
      min_transfer_minutes: 0,
      page: -1,
    });
    const url = new URL(String(fetcher.mock.calls[0]?.[0]));
    expect(url.searchParams.getAll('via[]')).toEqual(['Olten', 'Liestal']);
    expect(url.searchParams.getAll('transportations[]')).toEqual(['train', 'tram']);
    expect(Object.fromEntries(url.searchParams.entries())).toMatchObject({
      date: '2026-12-11',
      time: '12:00',
      isArrivalTime: '1',
      walkingSpeed: '3.5',
      minTransferTime: '0',
      page: '-1',
      limit: '1',
    });
    expect(result).toHaveLength(1);
  });

  it.each([{ date: '2026-12-11' }, { time: '12:00' }, { arrive_by: true }])(
    'does not query upstream for an incomplete date/time %j',
    async (params) => {
      const fetcher = vi.fn<typeof fetch>();
      await expect(run(connections, fetcher, { ...query, ...params })).rejects.toThrow(
        'Supply date (YYYY-MM-DD) and time (HH:mm) together',
      );
      expect(fetcher).not.toHaveBeenCalled();
    },
  );

  it('enforces schema boundaries and excludes geometry', () => {
    for (const params of [
      { limit: 7 },
      { time: '24:00' },
      { date: '2026-02-30' },
      { via: ['A', 'B', 'C'] },
      { page: -11 },
      { transportations: ['plane'] },
      { walking_speed_kmh: 1 },
      { min_transfer_minutes: 61 },
      { geometry: true },
    ]) {
      expect(connections.input.safeParse({ ...query, ...params }).success).toBe(false);
    }
  });
});

describe('integration test fare for one itinerary', () => {
  it('POSTs the full provider object for only the selected itinerary', async () => {
    const other = { ...connection, products: ['IR 26'] };
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ connections: [other, connection] }))
      .mockResolvedValueOnce(Response.json(quote));

    const result = await run(fare, fetcher, {
      ...query,
      itinerary_number: 2,
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(String(fetcher.mock.calls[0]?.[0])).toContain('limit=2');
    expect(String(fetcher.mock.calls[1]?.[0])).toBe('https://transport.opendata.ch/v1/fare');
    const init = fetcher.mock.calls[1]?.[1];
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual(connection);
    expect(JSON.parse(JSON.stringify(result))).toEqual({
      itinerary: { ...summary, itinerary_id: expect.stringMatching(/^[a-f0-9]{64}$/) },
      fare: {
        binding: false,
        environment: 'integration',
        usage_notice: expect.stringMatching(
          /not production prices.*not use.*budget or buy.*for a week/i,
        ),
        environment_source: 'https://data.opentransportdata.swiss/en/dataset/ojpfare',
        official_ticket_url: 'https://www.sbb.ch/en/offers/point-to-point-ticket',
        passenger: 'adult',
        currency: 'CHF',
        product: 'Streckenbillett',
        first_class: { full: 72, half_fare: 36 },
        second_class: { full: 42, half_fare: 21 },
      },
    });
  });

  it.each([
    { status: 400, reason: 'fare_not_offered' },
    { status: 404, reason: 'fare_not_offered' },
    { status: 429, reason: 'fare_temporarily_unavailable' },
    { status: 503, reason: 'fare_temporarily_unavailable' },
    { status: 502, reason: 'price_unavailable' },
  ])('keeps the itinerary after fare HTTP $status', async ({ status, reason }) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ connections: [connection] }))
      .mockResolvedValueOnce(new Response(null, { status }));
    expect(await run(fare, fetcher, query)).toMatchObject({
      itinerary: summary,
      fare: null,
      reason,
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('distinguishes a partial fare with a real zero from a malformed quote', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ connections: [connection] }))
      .mockResolvedValueOnce(Response.json({ ...quote, fares: { '2nd': { halfFare: 0 } } }))
      .mockResolvedValueOnce(Response.json({ connections: [connection] }))
      .mockResolvedValueOnce(Response.json({ ...quote, currency: 'EUR' }));

    expect(await run(fare, fetcher, query)).toMatchObject({
      fare: {
        first_class: { full: null, half_fare: null },
        second_class: { full: null, half_fare: 0 },
      },
    });
    expect(await run(fare, fetcher, query)).toMatchObject({
      fare: null,
      reason: 'price_unavailable',
    });
  });

  it.each([
    { records: [], expected: undefined, reason: 'itinerary_not_found' },
    { records: [summary], expected: undefined, reason: 'fare_not_offered' },
    { records: [connection], expected: '0'.repeat(64), reason: 'itinerary_changed' },
  ])('skips the fare request when $reason', async ({ records, expected, reason }) => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ connections: records }));
    expect(await run(fare, fetcher, { ...query, expected_itinerary_id: expected })).toMatchObject({
      fare: null,
      reason,
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('pins scheduled legs, not changing platforms, when services leave simultaneously', async () => {
    const fetcher = vi.fn<typeof fetch>();
    fetcher.mockResolvedValueOnce(responseWith(connection));
    const [listed] = (await run(connections, fetcher, query)) as { itinerary_id: string }[];
    const args = { ...query, expected_itinerary_id: listed!.itinerary_id };
    // Same departure, arrival, products and endpoints, but not the same service.
    fetcher.mockResolvedValueOnce(
      responseWith({
        ...connection,
        sections: [{ ...section, journey: { ...section.journey, number: '1801' } }],
      }),
    );
    expect(await run(fare, fetcher, args)).toMatchObject({
      fare: null,
      reason: 'itinerary_changed',
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    fetcher
      .mockResolvedValueOnce(
        responseWith({ ...connection, from: { ...from, platform: '14', delay: 2 } }),
      )
      .mockResolvedValueOnce(Response.json(quote));
    expect(await run(fare, fetcher, args)).toMatchObject({ fare: { currency: 'CHF' } });
  });

  it.each([
    {
      params: { page: 1, expected_itinerary_id: '0'.repeat(64) },
      guidance: 'list connections again',
    },
    { params: { page: -1, search_limit: 3 }, guidance: 'list connections again' },
    { params: { search_limit: 2, itinerary_number: 3 }, guidance: 'must be within search_limit' },
  ])(
    'does not look up a fare with an ambiguous or out-of-range position %j',
    async ({ params, guidance }) => {
      const fetcher = vi.fn<typeof fetch>();
      await expect(run(fare, fetcher, { ...query, ...params })).rejects.toThrow(guidance);
      expect(fetcher).not.toHaveBeenCalled();
    },
  );

  it('does not accept an arbitrary fare URL or user-provided raw itinerary', () => {
    expect(
      fare.input.safeParse({ ...query, url: 'https://example.org', itinerary: connection }).success,
    ).toBe(false);
  });
});

it.each([
  { profile: 'lite', page: -1 },
  { profile: 'full', page: 1 },
] as const)(
  'quotes the previously shown journey on page $page from the $profile user entry point',
  async ({ profile, page }) => {
    const otherTrain = { ...connection, products: ['IR 26'] };
    const fetcher = vi.fn<typeof fetch>(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === '/v1/fare' && JSON.stringify(connection) === init?.body) {
        return Response.json(quote);
      }
      // Upstream pages shift with their size. The first result at limit=1 is a different train.
      return responseWith(url.searchParams.get('limit') === '3' ? connection : otherTrain);
    });
    const client = await connectHttp(new URL(endpointPath[profile], 'https://swiss-mcp.test'), {
      profile,
      fetcher,
    });
    const direct = (await client.listTools()).tools.find(
      ({ name }) => name === 'swiss_transport_fare',
    );
    expect(Boolean(direct)).toBe(profile === 'full');
    const found = await call(client, 'swiss_find_actions', { query: 'swiss_transport_fare' });
    expect(found.structuredContent?.data).toEqual([
      expect.objectContaining({
        action: 'swiss_transport_fare',
        purpose: expect.stringContaining(
          'OJP integration test fares, not for budgeting or buying (Opendata.ch logs URLs for 30 days and lists routes without caller IDs for 35 days).',
        ),
      }),
    ]);
    const params = {
      ...query,
      date: '2026-12-14',
      time: '12:00',
      arrive_by: false,
      transportations: ['train'],
      page,
    };
    const search = await call(client, 'swiss_transport_connections', params);
    const [listed] = (search.structuredContent?.data ?? []) as { itinerary_id: string }[];
    const fareParams = { ...params, search_limit: 3, expected_itinerary_id: listed!.itinerary_id };
    const res = direct
      ? await call(client, 'swiss_transport_fare', fareParams)
      : await call(client, 'swiss_query_source', {
          source: 'transport',
          operation: 'fare_for_itinerary',
          params: fareParams,
        });
    expect(res.structuredContent).toMatchObject({
      data: {
        itinerary: summary,
        fare: {
          binding: false,
          environment: 'integration',
          usage_notice: expect.stringMatching(/not production prices.*not use.*budget or buy/i),
          environment_source: 'https://data.opentransportdata.swiss/en/dataset/ojpfare',
          official_ticket_url: 'https://www.sbb.ch/en/offers/point-to-point-ticket',
          second_class: { full: 42, half_fare: 21 },
        },
      },
      source: 'https://transport.opendata.ch/docs.html#fare',
    });
    expect(JSON.parse(res.content[0]!.text)).toEqual(res.structuredContent);
    const [searchUrl, fareSearchUrl, fareUrl] = fetcher.mock.calls.map(([url]) => String(url));
    expect(fareSearchUrl).toBe(searchUrl);
    const searchQuery = new URL(fareSearchUrl!).searchParams;
    expect(searchQuery.get('isArrivalTime')).toBe('0');
    expect(searchQuery.get('page')).toBe(String(page));
    expect(fareUrl).toBe('https://transport.opendata.ch/v1/fare');
  },
);
