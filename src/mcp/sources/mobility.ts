import { z } from 'zod';
import { coords, resultLimit, term } from '../schema';
import { operation, type SourceOperations } from './operation';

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
interface Vehicle {
  geometry: { x: number; y: number };
  attributes: { provider_name: string; vehicle_type: string[]; available: boolean };
}

const station = (x?: Station) => ({ id: x?.id, name: x?.name });
const stop = (x?: Stop) => ({
  station: station(x?.station),
  departure: x?.departure,
  arrival: x?.arrival,
  platform: x?.platform,
  delay: x?.delay,
});

export const mobility: Record<string, SourceOperations> = {
  transport: {
    departures: operation(
      {
        tool: 'swiss_departures',
        description: 'Get upcoming public transport departures from a Swiss station.',
        coverage: 'Switzerland',
        freshness: 'live',
      },
      { station: term, limit: resultLimit },
      async (api, { station: name, limit }) => {
        const x = await api<{
          station?: Station;
          stationboard: { to: string; number: string; category: string; stop: Stop }[];
        }>(`${transit}/stationboard`, { station: name, limit });
        return {
          station: station(x.station),
          departures: x.stationboard.map((d) => ({
            to: d.to,
            number: d.number,
            category: d.category,
            ...stop(d.stop),
          })),
        };
      },
    ),
    connections: operation(
      {
        tool: 'swiss_transport_connections',
        description: 'Get upcoming Swiss public transport connections between two stations.',
        coverage: 'Switzerland',
        freshness: 'live',
      },
      { from: term, to: term, limit: z.number().int().min(1).max(6).default(3) },
      async (api, { from, to, limit }) => {
        const { connections } = await api<{
          connections: {
            from: Stop;
            to: Stop;
            duration: string;
            transfers: number;
            products: string[];
          }[];
        }>(`${transit}/connections`, { from, to, limit });
        return connections.map((x) => ({
          from: stop(x.from),
          to: stop(x.to),
          duration: x.duration,
          transfers: x.transfers,
          products: x.products,
        }));
      },
    ),
  },
  'shared-mobility': {
    nearby: operation(
      {
        tool: 'swiss_shared_mobility_nearby',
        description: 'Find shared bikes, e-bikes, scooters and cars available near a point.',
        coverage: 'Switzerland, providers that publish to sharedmobility.ch',
        freshness: 'live',
      },
      { ...coords, radius_m: z.number().int().min(50).max(1000).default(300), limit: resultLimit },
      async (api, { latitude, longitude, radius_m, limit }) =>
        (
          await api<Vehicle[]>('https://api.sharedmobility.ch/v1/sharedmobility/identify', {
            Geometry: `${longitude},${latitude}`,
            Tolerance: radius_m,
            offset: 0,
            geometryFormat: 'esrijson',
          })
        )
          .filter(({ attributes }) => attributes?.available === true)
          .slice(0, limit)
          .map(({ geometry: g, attributes: a }) => ({
            provider: a.provider_name,
            vehicle: a.vehicle_type,
            available: a.available,
            latitude: g.y,
            longitude: g.x,
          })),
    ),
  },
};
