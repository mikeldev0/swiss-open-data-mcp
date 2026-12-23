import { swissCoordinates } from '@/constants/swiss';
import { trailMaxSpanDegrees } from '@/constants/providers';
import { z } from 'zod';
import { stripTags } from '@/lib/text';
import { origins, searchLocations } from '@/mcp/sources/location-search';
import { geoAdmin, geoSearchDocs } from '@/mcp/geo';
import { InputError } from '@/mcp/http';
import { coords, resultLimit, term } from '@/mcp/schema';
import { pointLayerOperation } from '@/mcp/sources/point-layer';
import { elevationProfile, pointElevation } from '@/mcp/sources/elevation';
import { operation, type SourceOperations } from '@/mcp/sources/operation';

const swisstopo = 'Federal Office of Topography swisstopo';
// geo.admin identify returns at most 201 features. Stop at 200: a full page means the total is unknown.
const trailNoticeCap = 200;

const gazetteerCredit = [
  `Possible sources: swissNAMES3D (${swisstopo}, https://www.swisstopo.admin.ch/en/landscape-model-swissnames3d)`,
  'or Public transport stops (Federal Office of Transport FOT, https://opendata.swiss/en/dataset/haltestellen-des-offentlichen-verkehrs).',
  'The layer is not identified per result.',
].join(' ');

function searchCredit(kind: keyof typeof origins): string {
  if (kind === 'place_names') return gazetteerCredit;
  if (kind === 'addresses')
    return `Official directory of building addresses: ${swisstopo} (https://www.swisstopo.admin.ch/en/official-directory-of-building-addresses)`;
  if (kind === 'postal_codes')
    return `Official directory of towns and cities: ${swisstopo} (https://www.swisstopo.admin.ch/en/official-directory-of-towns-and-cities)`;
  const layer = kind === 'districts' || kind === 'cantons' ? kind : 'municipalities';
  return `swissBOUNDARIES3D (${layer}): ${swisstopo} (https://www.swisstopo.admin.ch/en/landscape-model-swissboundaries3d)`;
}

const lv95East = z.number().min(swissCoordinates.easting.min).max(swissCoordinates.easting.max);
const lv95North = z.number().min(swissCoordinates.northing.min).max(swissCoordinates.northing.max);
const searchBounds = z
  .tuple([lv95East, lv95North, lv95East, lv95North])
  .refine(([w, s, e, n]) => w < e && s < n, 'Use west,south,east,north in Swiss LV95 metres.');
const bounds = z
  .tuple([coords.longitude, coords.latitude, coords.longitude, coords.latitude])
  .refine(
    ([w, s, e, n]) => w < e && s < n,
    'Use west,south,east,north in Swiss WGS84 coordinates.',
  );

type Locality = {
  postalCode: string;
  name: string;
};
interface GazetteerHit {
  attrs: { label: string; objectclass: string; lat: number; lon: number };
}

export const openPlzOperations = {
  localities: operation(
    {
      tool: 'swiss_postal_codes',
      example: { postcode: '8001' },
      description: 'Find Swiss localities by postcode and/or name.',
      coverage: 'Switzerland',
      freshness: 'published',
    },
    {
      postcode: z
        .string()
        .regex(/^\d{4}$/)
        .optional(),
      locality: term.optional(),
      page: z.number().int().min(1).max(1000).optional(),
      limit: resultLimit,
    },
    async (api, { postcode, locality, page, limit }) => {
      if (!postcode && !locality) throw new InputError('Enter a postcode or locality.');
      const localities = await api<Locality[]>('https://openplzapi.org/ch/Localities', {
        postalCode: postcode,
        name: locality,
        pageSize: limit,
        page,
      });
      return localities.slice(0, limit);
    },
  ),
} satisfies SourceOperations;

export const geoAdminOperations = {
  search: operation(
    {
      tool: 'swiss_geo_search',
      example: { query: 'Bern', kind: 'localities', limit: 2 },
      citation: geoSearchDocs,
      attributionFor: ({ kind }) => searchCredit(kind),
      description:
        'Search Swiss municipalities (localities), postal localities (postal_codes) or building addresses, without personal lookups.',
      coverage: 'Switzerland',
      freshness: 'published',
    },
    {
      query: term,
      kind: z
        .enum(Object.keys(origins) as [keyof typeof origins, ...(keyof typeof origins)[]])
        .default('localities'),
      language: z
        .enum(['de', 'fr', 'it', 'rm', 'en'])
        .optional()
        .describe('Language for label descriptors; official place names are not translated.'),
      bbox_lv95: searchBounds.optional(),
      limit: resultLimit,
    },
    searchLocations,
  ),
  elevation: pointElevation,
  elevation_profile: elevationProfile,
} satisfies SourceOperations;

export const placeNameOperations = {
  search: operation(
    {
      tool: 'swiss_place_names',
      example: { query: 'Matterhorn', limit: 2 },
      attribution: gazetteerCredit,
      description:
        'Find Swiss place names, including hamlets, fields and landmarks (federal gazetteer).',
      coverage: 'Switzerland',
      freshness: 'published',
    },
    { query: term, limit: resultLimit },
    async (api, { query, limit }) =>
      (
        await api<{ results: GazetteerHit[] }>(`${geoAdmin}/ech/SearchServer`, {
          type: 'locations',
          origins: 'gazetteer',
          searchText: query,
          limit,
        })
      ).results.map(({ attrs: a }) => ({
        label: stripTags(a.label),
        kind: a.objectclass,
        latitude: a.lat,
        longitude: a.lon,
      })),
  ),
} satisfies SourceOperations;

export const geoLayerOperations = {
  trail_closures: operation(
    {
      tool: 'swiss_trail_closures',
      example: { bbox: [7.6, 46.4, 8.05, 46.76], language: 'en', limit: 2 },
      description:
        'Find published hiking trail closures and diversions intersecting a Swiss map area.',
      coverage: 'Switzerland, reported hiking trail notices only',
      freshness: 'published',
      citation:
        'https://opendata.swiss/de/dataset/sperrungen-umleitungen-wanderwege-und-wanderland',
      attribution:
        'Federal Roads Office FEDRO and cantons, hiking trail closures and detours. Dataset maintained with swisstopo, the Swiss Hiking Federation and SwitzerlandMobility. Absence of a notice does not show that a trail is safe.',
    },
    {
      bbox: bounds.refine(
        ([w, s, e, n]) => e - w <= trailMaxSpanDegrees && n - s <= trailMaxSpanDegrees,
        `Search an area no larger than ${trailMaxSpanDegrees}° per side.`,
      ),
      language: z.enum(['de', 'fr', 'it', 'en']).default('en'),
      limit: resultLimit,
    },
    async (api, { bbox, language, limit }) => {
      const { results } = await api<{
        results: { featureId: string | number; attributes: Record<string, string | null> }[];
      }>(`${geoAdmin}/ech/MapServer/identify`, {
        geometry: bbox.join(','),
        geometryType: 'esriGeometryEnvelope',
        layers: 'all:ch.astra.wanderland-sperrungen_umleitungen',
        sr: 4326,
        tolerance: 0,
        returnGeometry: false,
        limit: trailNoticeCap,
      });
      const notices = results.slice(0, limit);
      return {
        notice:
          'Coverage is incomplete. Dates in a reported period and its description can disagree; neither confirms reopening. Check the official local notice and signage. An absent notice does not mean a trail is open or safe.',
        total_matching_records: results.length < trailNoticeCap ? results.length : null,
        returned: notices.length,
        notices: notices.map(({ featureId, attributes: a }) => ({
          id: featureId,
          type: a.sperrungen_type,
          title: a[`title_${language}`],
          reason: a[`reason_${language}`],
          period: a[`duration_${language}`],
          details: a[`abstract_${language}`],
        })),
      };
    },
  ),
  at_point: pointLayerOperation,
} satisfies SourceOperations;
