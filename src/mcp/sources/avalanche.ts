import { bulletinExample } from '@/constants/examples';
import { avalancheBulletinBase } from '@/constants/providers';
import { type JsonValue } from '@/lib/json';
import { z } from 'zod';
import { InputError } from '@/mcp/http';
import { coords } from '@/mcp/schema';
import { operation } from '@/mcp/sources/operation';

const position = z.tuple([z.number(), z.number()]);
type Point = z.infer<typeof position>;
const ring = z
  .array(position)
  .min(4)
  .refine((points) => {
    if (!points.length) return false;
    const [x, y] = points[0]!;
    const [lastX, lastY] = points.at(-1)!;
    return x === lastX && y === lastY;
  });
const polygon = z.array(ring).min(1);
const geometry = z.discriminatedUnion('type', [
  z.object({ type: z.literal('Polygon'), coordinates: polygon }),
  z.object({ type: z.literal('MultiPolygon'), coordinates: z.array(polygon).min(1) }),
]);

const bulletinLanguage = z.enum(['de', 'fr', 'it', 'en']);
const timestamp = z.iso.datetime({ offset: true });
const danger = z.enum([
  'low',
  'moderate',
  'considerable',
  'high',
  'very_high',
  'no_snow',
  'no_rating',
]);
// CAAML allows strings and treeline; the v3 GeoJSON also sends metres as numbers and null limits.
const bound = z
  .union([z.int().nonnegative(), z.string().regex(/^\d+$/), z.literal('treeline')])
  .nullish();
const elevation = z
  .object({ lowerBound: bound, upperBound: bound })
  .refine(({ lowerBound, upperBound }) => {
    if (lowerBound == null || upperBound == null) return lowerBound != null || upperBound != null;
    if (lowerBound === 'treeline' || upperBound === 'treeline') return lowerBound !== upperBound;
    return Number(lowerBound) < Number(upperBound);
  });

const qualifiers = {
  validTimePeriod: z.enum(['all_day', 'earlier', 'later']).optional(),
  elevation: elevation.optional(),
  aspects: z.array(z.enum(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW', 'n/a'])).optional(),
  customData: z
    .object({
      CH: z
        .object({ subdivision: z.enum(['minus', 'neutral', 'plus']).nullish() })
        .catchall(z.json())
        .optional(),
    })
    .catchall(z.json())
    .nullish(),
};
const rating = z.object({ mainValue: danger, ...qualifiers }).catchall(z.json());
const problem = z
  .object({
    problemType: z.string().min(1),
    dangerRatingValue: danger.optional(),
    ...qualifiers,
  })
  .catchall(z.json());

// An isolated earlier or later rating cannot stand in for the whole publication.
function coversDay(ratings: z.infer<typeof rating>[]) {
  const periods = new Set(ratings.map(({ validTimePeriod }) => validTimePeriod ?? 'all_day'));
  return periods.has('all_day') || (periods.has('earlier') && periods.has('later'));
}

const bulletin = z.object({
  bulletinID: z.string().min(1),
  regions: z.array(z.object({ regionID: z.string().min(1), name: z.string().min(1) })).min(1),
  lang: bulletinLanguage,
  publicationTime: timestamp,
  validTime: z.object({ startTime: timestamp, endTime: timestamp }),
  nextUpdate: timestamp.nullish(),
  dangerRatings: z.array(rating).min(1).refine(coversDay),
  avalancheProblems: z.array(problem).optional(),
});
interface Collection {
  type?: JsonValue;
  features: { geometry: JsonValue; properties: JsonValue }[];
}

// Horizontal ray crossing. On a shared boundary picking either region could hide a warning.
function insideRing([x, y]: Point, points: Point[]) {
  let inside = false;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1]!;
    const [bx, by] = points[i]!;
    const cross = (x - ax) * (by - ay) - (y - ay) * (bx - ax);
    if (Math.abs(cross) < 1e-12 && (x - ax) * (x - bx) <= 0 && (y - ay) * (y - by) <= 0)
      throw new InputError(
        'Point on an SLF region boundary. Check the official map at https://whiterisk.ch/en/conditions',
      );
    const startAbove = ay > y;
    const endAbove = by > y;
    if (startAbove === endAbove) continue;
    const intersectionX = ax + ((y - ay) * (bx - ax)) / (by - ay);
    if (intersectionX > x) inside = !inside;
  }
  return inside;
}

function covers(point: Point, raw: JsonValue) {
  const shape = geometry.parse(raw);
  const polygons = shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates;
  return polygons.some(
    ([outer, ...holes]) =>
      insideRing(point, outer!) && !holes.some((hole) => insideRing(point, hole)),
  );
}

export const avalancheBulletin = operation(
  {
    tool: 'swiss_avalanche_bulletin',
    example: bulletinExample,
    description:
      'Read the current regional SLF avalanche bulletin for Swiss coordinates; not a route assessment or an all-clear.',
    coverage: 'Switzerland, SLF warning regions',
    freshness: 'published',
  },
  { ...coords, language: bulletinLanguage.default('en') },
  async (api, { latitude, longitude, language }) => {
    // Official v3 GeoJSON includes the warning areas, so no coordinates leave the server.
    const feed = await api<Collection>(`${avalancheBulletinBase}v3/${language}/geojson`);
    if (feed.type !== 'FeatureCollection') throw new Error('Invalid SLF response');
    const matches = feed.features.filter((feature) =>
      covers([longitude, latitude], feature.geometry),
    );
    if (matches.length !== 1)
      throw new InputError(
        'No unambiguous SLF bulletin for this point. Danger is unknown. Check https://whiterisk.ch/en/conditions',
      );
    const parsed = bulletin.safeParse(matches[0]!.properties);
    if (!parsed.success)
      throw new InputError(
        'Invalid SLF bulletin. Danger is unknown. Check https://whiterisk.ch/en/conditions',
      );
    const { data } = parsed;
    const now = Date.now();
    if (
      Date.parse(data.publicationTime) > now ||
      Date.parse(data.validTime.startTime) > now ||
      Date.parse(data.validTime.endTime) <= now ||
      (data.nextUpdate && Date.parse(data.nextUpdate) <= now)
    )
      throw new InputError(
        'No current SLF bulletin. Danger is unknown. Check https://whiterisk.ch/en/conditions',
      );
    return {
      ...data,
      notice:
        'Regional extract only. Missing ratings do not mean low danger. Check the full bulletin; this does not assess route safety.',
      bulletin: `https://whiterisk.ch/${data.lang}/conditions`,
      attribution:
        'WSL Institute for Snow and Avalanche Research SLF (https://www.slf.ch/), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)',
      observations: 'https://pro.slf.ch/reply/public/',
    };
  },
);
