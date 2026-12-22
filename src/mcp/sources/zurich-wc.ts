import { parseJson, type JsonValue } from '@/lib/json';
import { z } from 'zod';
import { siteUrl } from '@root/site.config';
import { isProviderTimeout, readBoundedBody, type Api } from '@/mcp/http';
import { maxProviderBytes } from '@/constants/providers';
import { coords } from '@/mcp/schema';

const service = 'https://www.ogd.stadt-zuerich.ch/wfs/geoportal/Zueri_WC';
// Each group is one GetFeature response. Never combine separate or partial responses.
const layers = {
  accessible: 'poi_zueriwc_rs_view,poi_zueriwc_mobil_rs_view',
  all: 'poi_zueriwc_view,poi_zueriwc_rs_view,poi_zueriwc_mobil_view,poi_zueriwc_mobil_rs_view',
};
// WFS 1.1 needs one parenthesized projection per type, including 'geometry' for QGIS.
const fields = '(geometry,name,adresse,kategorie,gebuehren,oeffnungsz)';
const freshSeconds = 300;
const maxRetentionSeconds = 3600;
const count = z
  .union([z.int().nonnegative(), z.literal('unknown'), z.string().regex(/^\d+$/).transform(Number)])
  .optional();
const feature = z.object({
  geometry: z.object({
    coordinates: z.tuple([coords.longitude, coords.latitude]).rest(z.number()),
  }),
  properties: z.object({
    name: z.string(),
    adresse: z.string().nullish(),
    kategorie: z.string().min(1),
    gebuehren: z.string().nullish(),
    oeffnungsz: z.string().nullish(),
  }),
});
export type ZurichToilet = z.infer<typeof feature>;
const collection = z.object({
  features: z.array(feature),
  totalFeatures: count,
  numberOfFeatures: count,
  numberMatched: count,
  numberReturned: count,
  links: z.array(z.object({ rel: z.string() })).optional(),
});

function validated(data: JsonValue, accessible: boolean) {
  const { features, totalFeatures, numberOfFeatures, numberMatched, numberReturned, links } =
    collection.parse(data);
  const incomplete = [totalFeatures, numberOfFeatures, numberMatched, numberReturned].some(
    (n) => typeof n === 'number' && n !== features.length,
  );
  if (incomplete || links?.some((link) => link.rel === 'next')) throw new SyntaxError();
  if (accessible && features.some((f) => f.properties.kategorie.includes('nicht rollstuhlgängig')))
    throw new SyntaxError();
  return { features };
}

async function cachedFeed(cache: Cache, key: string, accessible: boolean) {
  const hit = await cache.match(key);
  if (!hit?.body || hit.status !== 200) return;
  const fetchedAt = Number(hit.headers.get('x-fetched-at'));
  const expiresAt = Number(hit.headers.get('x-expires-at'));
  const now = Date.now();
  if (!(fetchedAt <= now && now < expiresAt && expiresAt <= fetchedAt + maxRetentionSeconds * 1000))
    return;
  const text = await readBoundedBody(hit.body.getReader(), maxProviderBytes);
  if (!text) return;
  const feed = validated(parseJson(text), accessible);
  return feed.features.length ? { feed, fetchedAt, expiresAt } : undefined;
}

function cacheSeconds(headers: Headers) {
  const control = headers.get('cache-control') ?? '';
  if (
    headers.has('set-cookie') ||
    headers.get('vary')?.includes('*') ||
    headers.has('expires') ||
    /private|no-store|no-cache/i.test(control)
  )
    return 0;
  const age = Number(headers.get('age'));
  if (!Number.isSafeInteger(age) || age < 0) return 0;
  const limits = [...control.matchAll(/max-?age\s*=\s*"?(\d+)/gi)];
  return Math.min(maxRetentionSeconds, ...limits.map(([, seconds]) => Number(seconds) - age));
}

async function loadFeed(
  api: Api,
  group: keyof typeof layers,
  cache: Cache | undefined,
  key: string,
) {
  const { data, headers } = await api(
    service,
    {
      SERVICE: 'WFS',
      VERSION: '1.1.0',
      REQUEST: 'GetFeature',
      TYPENAME: layers[group],
      OUTPUTFORMAT: 'GeoJSON',
      SRSNAME: 'EPSG:4326',
      PROPERTYNAME: fields.repeat(layers[group].split(',').length),
    },
    'publication',
  );
  const feed = validated(data, group === 'accessible');
  const lifetime = cacheSeconds(headers);
  if (!cache) return feed;
  if (feed.features.length && lifetime >= freshSeconds) {
    const fetchedAt = Date.now();
    const saved = Response.json(feed, {
      headers: {
        'Cache-Control': `public, max-age=${lifetime}`,
        'X-Fetched-At': String(fetchedAt),
        'X-Expires-At': String(fetchedAt + lifetime * 1000),
      },
    });
    await cache.put(key, saved).catch(() => {});
  } else {
    // A valid but uncacheable refresh supersedes the previous public layer.
    await cache.delete(key).catch(() => {});
  }
  return feed;
}

interface Publication {
  feed: { features: ZurichToilet[] };
  fetchedAt?: number;
  stale?: true;
}

// The Workers runtime supplies CacheStorage, but it can be absent in local runtimes.
const openFeedCache = (storage?: CacheStorage | null) =>
  storage?.open('zueri-wc-v2').catch(() => undefined);

/** Cache public layers, never caller parameters. Expired data must not outlive a slow refresh. */
export async function zurichFeed(api: Api, accessible: boolean): Promise<Publication> {
  const group = accessible ? 'accessible' : 'all';
  const key = `${siteUrl}/zueri-wc/${group}`;
  const cache = await openFeedCache(globalThis.caches);
  const hit = cache && (await cachedFeed(cache, key, accessible).catch(() => undefined));
  if (hit && Date.now() - hit.fetchedAt < freshSeconds * 1000) return hit;

  try {
    return { feed: await loadFeed(api, group, cache, key) };
  } catch (error) {
    if (isProviderTimeout(error) && hit && Date.now() < hit.expiresAt)
      return { ...hit, stale: true };
    throw error;
  }
}
