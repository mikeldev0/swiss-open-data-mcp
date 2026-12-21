import { InputError } from '@/mcp/http';

export interface Point {
  lat: number;
  lon: number;
}
/** Great-circle distance in metres. */
export function metresBetween(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** The caller's optional position; half a coordinate pair is an input error. */
export function optionalPoint(lat: number | undefined, lon: number | undefined): Point | undefined {
  if (lat === undefined && lon === undefined) return undefined;
  if (lat === undefined || lon === undefined)
    throw new InputError('Give both latitude and longitude, or neither.');
  return { lat, lon };
}
