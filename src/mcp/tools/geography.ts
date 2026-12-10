import { z } from 'zod';
import { stripTags } from '../../lib/text';
import { geoAdmin } from '../geo';
import { result, toolError } from '../http';
import type { Registry } from '../server';
import { resultLimit, term } from '../schema';

interface Locality {
  postalCode: string;
  name: string;
}
interface SearchHit {
  attrs: { label?: string; lat: number; lon: number; detail: string };
}

export function registerGeography({ tool, api }: Registry): void {
  tool(
    'swiss_postal_codes',
    'Find Swiss localities by postcode and/or name.',
    {
      postcode: z
        .string()
        .regex(/^\d{4}$/)
        .optional(),
      locality: term.optional(),
      limit: resultLimit,
    },
    async ({ postcode, locality, limit }) => {
      if (!postcode && !locality) return toolError('Enter a postcode or locality.');
      const localities = await api<Locality[]>('https://openplzapi.org/ch/Localities', {
        postalCode: postcode,
        name: locality,
        pageSize: limit,
      });
      return result('https://openplzapi.org/en/switzerland', localities.slice(0, limit));
    },
  );
  tool(
    'swiss_geo_search',
    'Search Swiss localities and addresses on the federal geoportal. No personal lookup.',
    {
      query: term,
      kind: z.enum(['localities', 'addresses']).default('localities'),
      limit: resultLimit,
    },
    async ({ query, kind, limit }) => {
      const { results } = await api<{ results: SearchHit[] }>(`${geoAdmin}/ech/SearchServer`, {
        type: 'locations',
        searchText: query,
        origins: kind === 'addresses' ? 'address' : 'gg25',
        limit,
      });
      return result(
        'https://api3.geo.admin.ch/',
        results.map(({ attrs: a }) => ({
          label: a.label && stripTags(a.label),
          latitude: a.lat,
          longitude: a.lon,
          detail: a.detail,
        })),
      );
    },
  );
  tool(
    'swiss_elevation',
    'Get ground elevation in metres from the federal geoportal. Input: Swiss LV95 grid (EPSG:2056).',
    {
      easting: z.number().min(2_385_000).max(2_935_000),
      northing: z.number().min(974_000).max(1_404_000),
    },
    async ({ easting, northing }) =>
      result(
        'https://docs.geo.admin.ch/access-data/get-point-height.html',
        await api<{ height: string }>(`${geoAdmin}/height`, {
          easting,
          northing,
          sr: 2056,
        }),
      ),
  );
}
