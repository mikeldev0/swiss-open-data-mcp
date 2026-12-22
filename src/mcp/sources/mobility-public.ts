import { z } from 'zod';
import { coords, resultLimit } from '@/mcp/schema';
import { operation } from '@/mcp/sources/operation';

interface VehicleAttributes {
  provider_name: string;
  vehicle_type: string[];
  available: boolean;
}

interface Vehicle {
  geometry: { x: number; y: number };
  attributes?: VehicleAttributes | null;
}

const nearbyEndpoint = 'https://api.sharedmobility.ch/v1/sharedmobility/identify';

export const sharedMobilityNearby = operation(
  {
    tool: 'swiss_shared_mobility_nearby',
    example: { latitude: 47.378177, longitude: 8.540192, radius_m: 550, limit: 2 },
    description:
      'Find available shared vehicles or stations near a point, optionally filtered by provider ID and vehicle type.',
    coverage:
      'Switzerland, participating providers; empty results do not prove that no vehicles exist.',
    freshness: 'live',
  },
  {
    ...coords,
    radius_m: z.number().int().min(50).max(1000).default(300),
    provider_id: z
      .string()
      .regex(/^[A-Za-z0-9_-]{1,80}$/)
      .optional()
      .describe('ID published by sharedmobility.ch, e.g. dott_zurich.'),
    vehicle_type: z
      .string()
      .trim()
      .regex(/^[A-Za-z][A-Za-z -]{0,40}$/)
      .optional()
      .describe('Published vehicle type, e.g. E-Scooter or E-Bike.'),
    offset: z
      .number()
      .int()
      .min(0)
      .max(1000)
      .default(0)
      .describe(
        'Raw provider row offset before local availability filtering; live pages can shift.',
      ),
    limit: resultLimit,
  },
  async (api, { latitude, longitude, radius_m, provider_id, vehicle_type, offset, limit }) => {
    const url = new URL(nearbyEndpoint);
    // The provider requires a repeated filters key, not a comma-separated list.
    if (provider_id)
      url.searchParams.append('filters', 'ch.bfe.sharedmobility.provider.id=' + provider_id);
    if (vehicle_type)
      url.searchParams.append('filters', 'ch.bfe.sharedmobility.vehicle_type=' + vehicle_type);
    const rows = await api<Vehicle[]>(url.href, {
      Geometry: `${longitude},${latitude}`,
      Tolerance: radius_m,
      offset,
      geometryFormat: 'esrijson',
    });
    return rows
      .filter(
        (row): row is Vehicle & { attributes: VehicleAttributes } =>
          row.attributes?.available === true,
      )
      .slice(0, limit)
      .map(({ geometry, attributes }) => ({
        provider: attributes.provider_name,
        vehicle: attributes.vehicle_type,
        available: attributes.available,
        latitude: geometry.y,
        longitude: geometry.x,
      }));
  },
);
