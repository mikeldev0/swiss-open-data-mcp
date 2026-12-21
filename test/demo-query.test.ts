import type { JsonValue } from '@/lib/json';
import { describe, expect, it, vi } from 'vitest';
import { DemoRateLimitError, queryDemo } from '@/lib/demo-query';
import { handleMcp } from '@/mcp/handler';

const envelope = (data: JsonValue) =>
  Response.json({ jsonrpc: '2.0', id: 1, result: { structuredContent: { data } } });
const callback = (data: JsonValue) => vi.fn<typeof fetch>(async () => envelope(data));
const from = { departure: '2026-12-10T23:46:00+0100', platform: '43/44', delay: 0 };
const to = { arrival: '2026-12-11T00:08:00+01:00' };
const point = (distance_m: number, elevation_m: number) => ({ distance_m, elevation_m });
const connection = { from, to, products: ['S 12'] };

describe('homepage demo queries', () => {
  it('uses a same-origin POST to call only the fixed demo tool', async () => {
    const fetcher = callback([connection]);
    const result = await queryDemo('commute', fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, options] = fetcher.mock.calls[0] ?? [];
    expect(url).toBe('/mcp/full');
    expect(options).toMatchObject({
      method: 'POST',
      mode: 'same-origin',
      credentials: 'omit',
      referrerPolicy: 'origin',
      redirect: 'error',
    });
    expect(options?.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(String(options?.body))).toEqual({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'swiss_transport_connections',
        arguments: { from: 'Zürich HB', to: 'Winterthur', limit: 3 },
      },
    });
    expect(result).toEqual({
      kind: 'commute',
      rows: [
        {
          departs: from.departure,
          arrives: to.arrival,
          train: 'S 12',
          platform: '43/44',
          delay: 0,
        },
      ],
    });
  });

  it('recovers from a timeout and a gateway outage inside one Full demo call', async () => {
    const provider = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new DOMException('Timed out', 'TimeoutError'))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ connections: [connection] }));
    const handler = vi.fn<typeof fetch>((path, init) =>
      handleMcp(new Request(new URL(String(path), 'https://swiss-mcp.test'), init), {
        profile: 'full',
        fetcher: provider,
      }),
    );
    const data = await queryDemo('commute', handler);
    expect(data).toMatchObject({ kind: 'commute', rows: [{ train: 'S 12' }] });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(provider).toHaveBeenCalledTimes(3);
  });

  it('keeps missing platform and delay unknown and limits displayed trains', async () => {
    const record = {
      ...connection,
      from: { departure: from.departure },
      products: ['IC 1', 'S 12'],
    };
    const result = await queryDemo('commute', callback(Array.from({ length: 5 }, () => record)));
    expect(result.rows).toHaveLength(3);
    expect(result.rows[0]).toMatchObject({ train: 'IC 1 · S 12', platform: null, delay: null });
  });

  it('groups and deduplicates OpenERZ collections on the first three dates', async () => {
    const fetcher = callback([
      { date: '2026-12-14', waste: 'paper' },
      { date: '2026-12-11', waste: 'cardboard' },
      { date: '2026-12-11', waste: 'organic' },
      { date: '2026-12-11', waste: 'organic' },
      { date: '2026-12-12', waste: 'waste' },
      { date: '2026-12-13', waste: 'textile' },
    ]);
    expect(await queryDemo('waste', fetcher)).toEqual({
      kind: 'waste',
      rows: [
        { date: '2026-12-11', waste: ['cardboard', 'organic'] },
        { date: '2026-12-12', waste: ['waste'] },
        { date: '2026-12-13', waste: ['textile'] },
      ],
    });
    expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body)).params).toEqual({
      name: 'swiss_zurich_waste_calendar',
      arguments: { zip: '8004', limit: 10 },
    });
  });

  it('uses the exact SNB number and its published denomination', async () => {
    const fetcher = callback([{ month: '2026-11', chf: 91.978, per: 100 }]);
    expect(await queryDemo('money', fetcher)).toEqual({
      kind: 'money',
      rows: [{ month: '2026-11', chf: '91.978', per: 'EUR 100' }],
    });
    expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body)).params).toEqual({
      name: 'swiss_exchange_rates',
      arguments: { currency: 'EUR', months: 1 },
    });
  });

  it('reads free spaces, keeping an unknown size unknown', async () => {
    const data = { car_parks: [{ name: 'Post Basel', free: 77, total: null }] };
    expect(await queryDemo('parking', callback(data))).toEqual({
      kind: 'parking',
      rows: [{ name: 'Post Basel', free: 77, total: null }],
    });
  });

  it('reads vote shares and outcomes', async () => {
    const proposal = { id: 6700, accepted: true, national: { yes_percent: 68.7 } };
    const data = { proposals: [proposal] };
    expect(await queryDemo('votes', callback(data))).toEqual({
      kind: 'votes',
      rows: [{ id: 6700, yes: 68.7, accepted: true }],
    });
    const impossible = { proposals: [{ ...proposal, national: { yes_percent: 168 } }] };
    await expect(queryDemo('votes', callback(impossible))).rejects.toThrow('Invalid demo response');
  });

  it('needs at least two points to draw a profile', async () => {
    const data = { distance_m: 100, ascent_m: 50, descent_m: 0, points: [point(0, 1000)] };
    await expect(queryDemo('hike', callback(data))).rejects.toThrow('Invalid demo response');
    data.points.push(point(100, 1050));
    expect(await queryDemo('hike', callback(data))).toMatchObject({
      rows: [
        {
          ascent: 50,
          points: [
            [0, 1000],
            [100, 1050],
          ],
        },
      ],
    });
  });

  it.each(['commute', 'waste', 'money'] as const)(
    'distinguishes no %s data from error',
    async (key) => {
      expect(await queryDemo(key, callback([]))).toEqual({ kind: key, rows: [] });
      await expect(queryDemo(key, callback({ rows: [] }))).rejects.toThrow('Invalid demo response');
    },
  );

  it('rejects invalid dates, currencies and timestamp shapes instead of filling in defaults', async () => {
    await expect(
      queryDemo('waste', callback([{ date: '2026-02-31', waste: 'waste' }])),
    ).rejects.toThrow('Invalid demo response');
    await expect(
      queryDemo('money', callback([{ month: '2026-11', chf: '0.91978', per: 1 }])),
    ).rejects.toThrow('Invalid demo response');
    await expect(
      queryDemo('money', callback([{ month: '2026-11', chf: 0.91978, per: 10 }])),
    ).rejects.toThrow('Invalid demo response');
    await expect(
      queryDemo('commute', callback([{ ...connection, to: { arrival: '00:08' } }])),
    ).rejects.toThrow('Invalid demo response');
  });

  it('does not present JSON-RPC or MCP errors as an empty successful result', async () => {
    await expect(
      queryDemo('waste', async () =>
        Response.json({
          jsonrpc: '2.0',
          id: 1,
          error: { code: -32603, message: 'Internal error' },
        }),
      ),
    ).rejects.toThrow('Invalid demo response');
    await expect(
      queryDemo('money', async () =>
        Response.json({
          jsonrpc: '2.0',
          id: 1,
          result: { isError: true, structuredContent: { data: [] } },
        }),
      ),
    ).rejects.toThrow('Invalid demo response');
  });

  it('makes a 429 distinguishable and never retries on its own', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => new Response(null, { status: 429 }));
    await expect(queryDemo('commute', fetcher)).rejects.toBeInstanceOf(DemoRateLimitError);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('rejects oversized responses and a failed fetch without retrying', async () => {
    await expect(
      queryDemo('commute', async () => new Response(' '.repeat(100_001))),
    ).rejects.toThrow('Invalid demo response');
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error('offline'));
    await expect(queryDemo('waste', fetcher)).rejects.toThrow('offline');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
