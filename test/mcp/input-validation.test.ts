import { expect, it } from 'vitest';
import { sharedMobilityNearby as nearby } from '@/mcp/sources/mobility-public';
import { fedlexOperations } from '@/mcp/sources/official-data';
import { directoryPointLayerOperation, pointLayerOperation } from '@/mcp/sources/point-layer';
import { tripOperations } from '@/mcp/sources/transport-trips';
const point = { latitude: 46.95, longitude: 7.44 };
it('rejects invalid provider expressions and out-of-range offsets', () => {
  const coords = { latitude: 47.38, longitude: 8.54 };
  for (const extra of [{ provider_id: 'a&filters=b' }, { offset: 1001 }, { vehicle_type: 'x=y' }]) {
    expect(nearby.input.safeParse({ ...coords, ...extra }).success).toBe(false);
  }
});
it.each([
  'https://fedlex.data.admin.ch.example.org/eli/cc/1999/404',
  'https://fedlex.data.admin.ch/eli/cc/1999/404/de',
  'https://fedlex.data.admin.ch/eli/cc/1999/404?x=1',
  'https://fedlex.data.admin.ch/eli/cc/1999/404> UNION {',
])('rejects non-canonical ELI %s', (eli) => {
  expect(fedlexOperations.act.input.safeParse({ identifier: eli }).success).toBe(false);
  expect(fedlexOperations.versions.input.safeParse({ eli }).success).toBe(false);
});
it('keeps radon in Full but excludes it from the candidate directory schema', () => {
  const directory = directoryPointLayerOperation.input;
  for (const layer of ['solar_roof', 'building_zone']) {
    expect(directory.safeParse({ ...point, layer }).success).toBe(true);
  }
  expect(directory.safeParse({ ...point, layer: 'radon' }).success).toBe(false);
  expect(pointLayerOperation.input.safeParse({ ...point, layer: 'radon' }).success).toBe(true);
});
const query = { from: 'Bern', to: 'Basel SBB' };
const connections = tripOperations.connections;
const fare = tripOperations.fare_for_itinerary;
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

it.each([{ url: 'https://example.org' }, { itinerary: 'external' }])(
  'rejects untrusted fare inputs %j',
  (extra) => {
    expect(fare.input.safeParse({ ...query, ...extra }).success).toBe(false);
  },
);
