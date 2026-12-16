import { z } from 'zod';
import { siteUrl } from '@root/site.config';
import { maxProviderBytes, readBoundedBody, type Api } from '@/mcp/http';
import { coords } from '@/mcp/schema';

const service = 'https://www.ogd.stadt-zuerich.ch/wfs/geoportal/Zueri_WC';
// Each group is one GetFeature response. Never combine separate or partial responses.
const layers = {
  accessible: 'poi_zueriwc_rs_view,poi_zueriwc_mobil_rs_view',
  all: 'poi_zueriwc_view,poi_zueriwc_rs_view,poi_zueriwc_mobil_view,poi_zueriwc_mobil_rs_view',
};
const ttlSeconds = 300;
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

function validated(data: unknown, accessible: boolean) {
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
  const text = await readBoundedBody(hit.body.getReader(), maxProviderBytes);
  if (!text || !Number.isSafeInteger(fetchedAt) || fetchedAt <= 0) return;
  const feed = validated(JSON.parse(text), accessible);
  const age = Date.now() - fetchedAt;
  return age >= 0 && age < ttlSeconds * 1000 && feed.features.length
    ? { feed, fetchedAt }
    : undefined;
}

function permitsCache(headers: Headers) {
  const control = headers.get('cache-control') ?? '';
  if (
    headers.has('set-cookie') ||
    headers.get('vary')?.includes('*') ||
    headers.has('expires') ||
    /private|no-store|no-cache/i.test(control)
  )
    return false;
  const age = Number(headers.get('age'));
  if (!Number.isSafeInteger(age) || age < 0) return false;
  return [...control.matchAll(/max-?age\s*=\s*"?(\d+)/gi)].every(
    ([, seconds]) => Number(seconds) - age >= ttlSeconds,
  );
}

/** Only the two public layer sets are cached, never caller parameters or filtered results. */
export async function zurichFeed(api: Api, accessible: boolean) {
  const group = accessible ? 'accessible' : 'all';
  const key = `${siteUrl}/zueri-wc/${group}`;
  const cache = await globalThis.caches?.open('zueri-wc-v1').catch(() => undefined);
  const hit = cache && (await cachedFeed(cache, key, accessible).catch(() => undefined));
  if (hit) return hit;

  const { data, headers } = await api(
    service,
    {
      SERVICE: 'WFS',
      VERSION: '1.1.0',
      REQUEST: 'GetFeature',
      TYPENAME: layers[group],
      OUTPUTFORMAT: 'GeoJSON',
      SRSNAME: 'EPSG:4326',
    },
    'publication',
  );
  const feed = validated(data, accessible);
  if (cache && feed.features.length && permitsCache(headers)) {
    const saved = Response.json(feed, {
      headers: {
        'Cache-Control': `public, max-age=${ttlSeconds}`,
        'X-Fetched-At': String(Date.now()),
      },
    });
    await cache.put(key, saved).catch(() => {});
  }
  return { feed, fetchedAt: undefined };
}
