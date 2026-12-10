import { z } from 'zod';
import { coords, resultLimit } from '../schema';
import { operation, type SourceOperations } from './operation';

interface Vehicle {
  geometry: { x: number; y: number };
  attributes: { provider_name: string; vehicle_type: string[]; available: boolean };
}

export const mobility: Record<string, SourceOperations> = {
  'shared-mobility': {
    nearby: operation(
      'Shared bikes, e-bikes, scooters and cars available near a point.',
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
