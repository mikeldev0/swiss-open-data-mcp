import { expect, it } from 'vitest';
import { createApi } from '@/mcp/http';
import { sharedMobilityNearby as nearby } from '@/mcp/sources/mobility-public';

it('forwards both SFOE filters as distinct keys and preserves the raw offset', async () => {
  const params = nearby.input.parse({
    latitude: 47.38,
    longitude: 8.54,
    provider_id: 'dott_zurich',
    vehicle_type: 'E-Scooter',
    offset: 1,
    limit: 1,
  });
  const api = createApi(async (input) => {
    const query = new URL(String(input)).searchParams;
    expect(query.getAll('filters')).toEqual([
      'ch.bfe.sharedmobility.provider.id=dott_zurich',
      'ch.bfe.sharedmobility.vehicle_type=E-Scooter',
    ]);
    expect(query.get('offset')).toBe('1');
    expect(query.get('Geometry')).toBe('8.54,47.38');
    return Response.json([
      {},
      { attributes: null },
      ...[false, true].map((available) => ({
        geometry: { x: 8.54, y: 47.38 },
        attributes: { available, vehicle_type: ['E-Scooter'], provider_name: 'Dott' },
      })),
    ]);
  });
  expect(await nearby.run(api, params)).toEqual([
    { provider: 'Dott', vehicle: ['E-Scooter'], available: true, latitude: 47.38, longitude: 8.54 },
  ]);
});

it('rejects invalid provider expressions and out-of-range offsets', () => {
  const coords = { latitude: 47.38, longitude: 8.54 };
  for (const extra of [{ provider_id: 'a&filters=b' }, { offset: 1001 }, { vehicle_type: 'x=y' }]) {
    expect(nearby.input.safeParse({ ...coords, ...extra }).success).toBe(false);
  }
});
