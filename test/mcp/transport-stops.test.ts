import { describe, expect, it, vi } from 'vitest';
import { createApi } from '../../src/mcp/http';
import type { Operation } from '../../src/mcp/sources/operation';
import { stopOperations } from '../../src/mcp/sources/transport-stops';

function use(name: string, upstream: unknown) {
  const operation = stopOperations[name] as Operation;
  const fetcher = vi.fn(async (_input: RequestInfo | URL) => Response.json(upstream));
  const api = createApi(fetcher);
  return {
    fetcher,
    call: async (args: unknown) => operation.run(api, operation.input.parse(args)),
    url: () => new URL(String(fetcher.mock.calls[0]?.[0])),
  };
}

const station = { id: '008503000', name: 'Zürich HB' };
const departure = {
  to: 'Bern',
  number: '1',
  category: 'IC',
  stop: { station, platform: '3', departure: '2026-12-11T09:02:00+01:00', arrival: null },
};

describe('transport stop operations', () => {
  it('keeps the existing departures output and locally enforces the limit for ties', async () => {
    const tool = use('departures', { station, stationboard: [departure, departure] });
    expect(await tool.call({ station: 'Zürich HB', limit: 1 })).toEqual({
      station,
      departures: [{ ...departure.stop, to: 'Bern', number: '1', category: 'IC' }],
    });
    expect(tool.url().href).toBe(
      'https://transport.opendata.ch/v1/stationboard?station=Z%C3%BCrich+HB&limit=1',
    );
  });

  it('accepts local date and time and appends the checked modes in repeated query parameters', async () => {
    const tool = use('departures', { station, stationboard: [] });
    await tool.call({
      station: 'Zürich HB',
      datetime: '2026-12-11 08:00',
      transportations: ['train', 'tram'],
    });
    const query = tool.url().searchParams;
    expect(query.get('datetime')).toBe('2026-12-11 08:00');
    expect(query.get('limit')).toBe('5');
    expect(query.getAll('transportations[]')).toEqual(['train', 'tram']);
  });

  it('reads an arrival-board timestamp and trip reference without inventing an origin', async () => {
    const trip = { id: '1.TA.91-1-A-j26-1.1.H', date: '2026-12-11' };
    const tool = use('station_events', {
      station,
      stationboard: [{ ...departure, cancelled: true, trip }],
    });
    const result = await tool.call({ id: station.id, type: 'arrival', show_cancelled: true });
    expect(JSON.parse(JSON.stringify(result))).toEqual({
      station,
      type: 'arrival',
      events: [
        {
          station,
          time: departure.stop.departure,
          platform: '3',
          number: '1',
          category: 'IC',
          cancelled: true,
          trip,
        },
      ],
    });
    const query = tool.url().searchParams;
    expect(query.get('id')).toBe(station.id);
    expect(query.get('type')).toBe('arrival');
    expect(query.get('showCancelled')).toBe('1');
    expect(query.has('station')).toBe(false);
  });

  it('looks up nearby stops with x=latitude, y=longitude and preserves the exact stop ID', async () => {
    const tool = use('locations', {
      stations: [
        {
          ...station,
          type: 'station',
          coordinate: { x: 47.378, y: 8.54 },
          distance: 23,
        },
        { id: '8503001', name: 'Other stop' },
      ],
    });
    const result = await tool.call({
      latitude: 47.378,
      longitude: 8.54,
      type: 'station',
      limit: 1,
    });
    expect(result).toEqual([
      { ...station, type: 'station', latitude: 47.378, longitude: 8.54, distance_m: 23 },
    ]);
    expect(tool.url().href).toBe(
      'https://transport.opendata.ch/v1/locations?x=47.378&y=8.54&type=station',
    );
  });

  it('can look up points of interest by name, without inventing an ID', async () => {
    const tool = use('locations', { stations: [{ id: null, name: 'Grossmünster', type: 'poi' }] });
    expect(await tool.call({ query: 'Grossmünster', type: 'poi' })).toEqual([
      { id: null, name: 'Grossmünster', type: 'poi' },
    ]);
    expect(tool.url().searchParams.get('type')).toBe('poi');
  });

  it.each([
    ['departures', { station: 'Bern', datetime: '2027-02-29 08:00' }],
    ['departures', { station: 'Bern', datetime: '2026-12-11 24:00' }],
    ['departures', { station: 'Bern', datetime: '2026-12-11T08:00Z' }],
    ['departures', { station: 'Bern', transportations: ['teleport'] }],
    ['station_events', { station: 'Bern', id: '8507000', type: 'arrival' }],
    ['station_events', { type: 'departure' }],
    ['locations', { query: 'Bern', latitude: 46.9, longitude: 7.4 }],
    ['locations', { latitude: 47.1 }],
    ['locations', { latitude: 47.1, longitude: 8.5, type: 'poi' }],
    ['locations', { query: 'Bern', type: 'anything' }],
    ['locations', { query: 'Bern', where: 'arbitrary upstream filter' }],
  ] as const)('rejects invalid %s input without making an upstream request', async (name, args) => {
    const tool = use(name, {});
    await expect(tool.call(args)).rejects.toBeDefined();
    expect(tool.fetcher).not.toHaveBeenCalled();
  });
});
