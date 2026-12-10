import { z } from 'zod';
import { result } from '../http';
import type { Registry } from '../server';
import { resultLimit, term } from '../schema';

const transit = 'https://transport.opendata.ch/v1';

interface Station {
  id?: string;
  name?: string;
}
interface Stop {
  station?: Station;
  departure?: string;
  arrival?: string;
  platform?: string;
  delay?: number;
}

const station = (x?: Station) => ({ id: x?.id, name: x?.name });
const stop = (x?: Stop) => ({
  station: station(x?.station),
  departure: x?.departure,
  arrival: x?.arrival,
  platform: x?.platform,
  delay: x?.delay,
});

export function registerTransport({ tool, api }: Registry): void {
  tool(
    'swiss_departures',
    'Get upcoming public transport departures from a Swiss station.',
    { station: term, limit: resultLimit },
    async ({ station: name, limit }) => {
      const x = await api<{
        station?: Station;
        stationboard: { to: string; number: string; category: string; stop: Stop }[];
      }>(`${transit}/stationboard`, { station: name, limit });
      return result('https://transport.opendata.ch/', {
        station: station(x.station),
        departures: x.stationboard.map((d) => ({
          to: d.to,
          number: d.number,
          category: d.category,
          ...stop(d.stop),
        })),
      });
    },
  );
  tool(
    'swiss_transport_connections',
    'Get upcoming Swiss public transport connections between two stations.',
    { from: term, to: term, limit: z.number().int().min(1).max(6).default(3) },
    async ({ from, to, limit }) => {
      const { connections } = await api<{
        connections: {
          from: Stop;
          to: Stop;
          duration: string;
          transfers: number;
          products: string[];
        }[];
      }>(`${transit}/connections`, { from, to, limit });
      return result(
        'https://transport.opendata.ch/',
        connections.map((x) => ({
          from: stop(x.from),
          to: stop(x.to),
          duration: x.duration,
          transfers: x.transfers,
          products: x.products,
        })),
      );
    },
  );
}
