import { geoAdmin } from '@/mcp/geo';
import { InputError, type Api } from '@/mcp/http';
import { stripTags } from '@/lib/text';
export const origins = {
  localities: 'gg25',
  addresses: 'address',
  postal_codes: 'zipcode',
  place_names: 'gazetteer',
  districts: 'district',
  cantons: 'kantone',
} as const;
interface SearchHit {
  attrs: { label?: string; lat: number; lon: number; detail: string };
}
interface LocationQuery {
  query: string;
  kind: keyof typeof origins;
  limit: number;
  language?: string | undefined;
  bbox_lv95?: number[] | undefined;
}
export async function searchLocations(
  api: Api,
  { query, kind, limit, language, bbox_lv95 }: LocationQuery,
) {
  const { results } = await api<{ results: SearchHit[] }>(`${geoAdmin}/ech/SearchServer`, {
    type: 'locations',
    searchText: query,
    origins: origins[kind],
    lang: language,
    bbox: bbox_lv95?.join(','),
    sr: bbox_lv95 ? 2056 : undefined,
    limit,
  });
  if (!results.length && kind === 'postal_codes' && !/^\d+$/.test(query))
    throw new InputError(
      'postal_codes matches postcode numbers only, e.g. 3011. To find a postcode by name, use swiss_postal_codes.',
    );
  return results.map(({ attrs: a }) => ({
    label: a.label && stripTags(a.label),
    latitude: a.lat,
    longitude: a.lon,
    detail: a.detail,
  }));
}
