import { zurichParkingFeed, zurichParkingFreshHours } from '@/constants/providers';
import { z } from 'zod';
import { decodeEntities } from '@/lib/text';
import { transientReadError, SourceUnavailableError, type Api } from '@/mcp/http';
import { cacheSeconds } from '@/mcp/provider-policy';
import { CachedData, DataNotice } from '@/mcp/result';
import { coords } from '@/mcp/schema';
import { metresBetween, optionalPoint, type Point } from '@/mcp/sources/distance';
import { operation } from '@/mcp/sources/operation';

/** The feed time is the last report of a car park; quiet car parks can go a while unchanged. */
const staleAfterMs = zurichParkingFreshHours * 60 * 60_000;

// WGS84 points of the PLS car parks, keyed by the feed's pid, from the City of Zürich geodata
// "Öffentlich zugängliche Parkhäuser" (CC0, link_pls field, 2026-12-21). Car parks the city
// layer does not link (hafen_enge, theater_11, unispital_sued) have no position.
const positions: Readonly<Record<string, readonly [lat: number, lon: number]>> = {
  accu: [47.414853, 8.540591],
  albisriederplatz: [47.379393, 8.50812],
  bleicherweg: [47.367372, 8.535696],
  center_11: [47.412826, 8.540275],
  cityport: [47.410875, 8.540895],
  cp: [47.37569, 8.535496],
  crowne_plaza: [47.381153, 8.506867],
  dorflinde: [47.407595, 8.548751],
  feldegg: [47.360383, 8.553527],
  globus: [47.376055, 8.537717],
  hardau: [47.381678, 8.509422],
  hb: [47.381563, 8.537598],
  helvetia: [47.37641, 8.526968],
  jelmoli: [47.373841, 8.536501],
  jungholz: [47.412941, 8.543832],
  max_bill_platz: [47.414233, 8.5391],
  messe: [47.413894, 8.553397],
  nordhaus: [47.412086, 8.547492],
  octavo: [47.413603, 8.536488],
  opera: [47.365203, 8.547099],
  p_west: [47.392039, 8.510836],
  park_hyatt: [47.36591, 8.53612],
  parkside: [47.412431, 8.539127],
  pfingstweid: [47.387572, 8.517785],
  promenade: [47.3687, 8.54801],
  puls5: [47.390902, 8.517561],
  stampfenbach: [47.386645, 8.539427],
  talgarten: [47.372146, 8.536012],
  uni_irchel: [47.398158, 8.546502],
  unispital_nord: [47.378908, 8.549771],
  urania: [47.374372, 8.540752],
  utoquai: [47.361735, 8.548526],
  zueri11: [47.410812, 8.545114],
  zuerichhorn: [47.355402, 8.553073],
};

type CarPark = {
  id: string;
  name: string;
  address: string;
  status: 'open' | 'closed' | 'unknown';
  free: number | null;
  published_utc: string;
  stale: boolean;
  latitude?: number;
  longitude?: number;
  distance_m?: number;
};

function tag(item: string, name: string) {
  const match = new RegExp(`<${name}>([^<]*)</${name}>`).exec(item);
  return match ? decodeEntities(match[1]!).trim() : undefined;
}

function readStatus(description: string) {
  const [state = '', free = ''] = description.split('/').map((part) => part.trim());
  const status = state === 'open' || state === 'closed' ? state : 'unknown';
  return { status, free: /^\d+$/.test(free) ? Number(free) : null } as const;
}

function readCarPark(item: string, now: number): CarPark | undefined {
  const title = tag(item, 'title');
  const id = /[?&]pid=(\w+)/.exec(tag(item, 'link') ?? '')?.[1];
  const published = Date.parse(tag(item, 'dc:date') ?? '');
  if (!title || !id || !Number.isFinite(published)) return undefined;
  const [name = title, ...address] = title.split(' / ');
  const position = positions[id];
  return {
    id,
    name,
    address: address.join(' / '),
    ...readStatus(tag(item, 'description') ?? ''),
    published_utc: new Date(published).toISOString(),
    stale: now - published > staleAfterMs,
    ...(position && { latitude: position[0], longitude: position[1] }),
  };
}

/** Parses the city's fixed RSS 2.0 feed. Rejects anything that is not that feed. */
function readParkingFeed(xml: string, now = Date.now()): CarPark[] {
  if (!/<title>FEED Parkleitsystem Stadt Zürich<\/title>/.test(xml))
    throw new Error('Unrecognized parking feed');
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  const carParks = items.flatMap((item) => readCarPark(item, now) ?? []);
  if (!carParks.length) throw new Error('Empty parking feed');
  return carParks;
}

/** Nearest first; car parks without a known position go last, without a distance. */
function nearestFirst(carParks: CarPark[], here: Point) {
  return carParks
    .map((park) =>
      park.latitude === undefined || park.longitude === undefined
        ? park
        : {
            ...park,
            distance_m: Math.round(
              metresBetween(here, { lat: park.latitude, lon: park.longitude }),
            ),
          },
    )
    .toSorted((a, b) => (a.distance_m ?? Infinity) - (b.distance_m ?? Infinity));
}

// Keep only the public RSS in this isolate. Recompute freshness and distance on every read.
let previous: { text: string; fetchedAt: number; expiresAt: number } | undefined;
async function parkingFeed(api: Api) {
  const publication = await api(zurichParkingFeed, {}, 'rss').catch((error: unknown) => {
    if (!transientReadError(error)) throw error;
    return undefined;
  });
  const now = Date.now();
  if (publication) {
    const { text, headers } = publication;
    const all = readParkingFeed(text, now);
    const ttl = cacheSeconds(headers, 300);
    previous =
      ttl > 0
        ? { text, fetchedAt: now - Number(headers.get('age')) * 1000, expiresAt: now + ttl * 1000 }
        : undefined;
    return { all };
  }
  if (previous && previous.fetchedAt <= now && now < previous.expiresAt)
    return { all: readParkingFeed(previous.text, now), fetchedAt: previous.fetchedAt };
  throw new SourceUnavailableError(
    'Zürich parking feed unavailable. No free-space counts verified.',
    'https://www.pls-zh.ch/',
    'Provider',
  );
}

export const zurichParking = {
  free_spaces: operation(
    {
      tool: 'swiss_zurich_parking',
      example: { latitude: 47.3779, longitude: 8.5403, only_open: true, limit: 3 },
      description: `Free spaces in Zürich city car parks (PLS guidance system), nearest first from a point; readings over ${zurichParkingFreshHours} hours old are flagged.`,
      coverage: 'City of Zürich, car parks in the PLS guidance system',
      freshness: 'live',
      citation: 'https://data.stadt-zuerich.ch/dataset/parkleitsystem',
      attribution:
        'PLS Parkleitsystem Zürich AG, via Open Data Zürich (feed and catalogue: CC0; the operator’s website asks for its consent before commercial use). Car park positions: City of Zürich, Öffentlich zugängliche Parkhäuser (CC0). Not every car park in the city is in the PLS.',
    },
    {
      latitude: coords.latitude.optional(),
      longitude: coords.longitude.optional(),
      only_open: z.boolean().default(false).describe('Only open car parks with a current count'),
      limit: z.number().int().min(1).max(50).default(10),
    },
    async (api, { latitude, longitude, only_open, limit }) => {
      const here = optionalPoint(latitude, longitude);
      const { all, fetchedAt } = await parkingFeed(api);
      const current = all.filter((park) => !park.stale);
      const matching = only_open
        ? current.filter((park) => park.status === 'open' && park.free !== null)
        : all;
      const car_parks = (here ? nearestFirst(matching, here) : matching).slice(0, limit);
      const data = {
        total_matching_records: matching.length,
        current_car_parks: current.length,
        returned: car_parks.length,
        car_parks,
      };
      if (fetchedAt !== undefined)
        return new CachedData(
          data,
          fetchedAt,
          'PLS unavailable. Cached parking reports only. Check availability before travelling.',
        );
      if (current.length) return data;
      return new DataNotice(
        data,
        `No car park has reported in the last ${zurichParkingFreshHours} hours. Do not present these counts as current.`,
      );
    },
  ),
};
