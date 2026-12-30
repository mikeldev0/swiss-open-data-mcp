/**
 * Every rule keyed by a provider URL lives in this one file, so the hosts the server
 * treats specially stay easy to audit.
 */
import {
  alemannicWikipediaUrl,
  avalancheBulletinBase,
  baselDatasetApi,
  baselParkingDatasetId,
  baselRhineDatasetId,
  coinbasePricesBase,
  energyChartsPriceUrl,
  federalVotesBase,
  fedlexSparqlFormat,
  fedlexSparqlUrl,
  fsoCatalogueHost,
  maxProviderBytes,
  maxVoteFileBytes,
  openFoodFactsUrl,
  pollenFilesBase,
  providerTimeoutMs,
  statTabApiBase,
  tableQueryTimeoutMs,
  zurichLakeWeatherBase,
  zurichParkingFeed,
} from '@/constants/providers';
import { version } from '@root/package.json';
import { repositoryUrl } from '@root/site.config';

export type TextFormat = 'text' | 'text-latin1';
export type Format = 'json' | 'publication' | 'rss' | TextFormat;

export const providerAgent = `SwissOpenDataMCP/${version}`;
/** Fixed publications that have no smaller variant; every other provider keeps maxProviderBytes. */
const largePublicationBytes: readonly (readonly [prefix: string, maxBytes: number])[] = [
  [federalVotesBase, maxVoteFileBytes],
];

export function bodyLimit(url: string) {
  return largePublicationBytes.find(([prefix]) => url.startsWith(prefix))?.[1] ?? maxProviderBytes;
}

export function providerAccept(url: string, format: Format) {
  if (format === 'rss') return 'application/rss+xml, application/xml, text/xml, text/plain';
  if (format === 'text' || format === 'text-latin1') return 'text/plain';
  if (url.startsWith(`${fedlexSparqlUrl}?`)) {
    return fedlexSparqlFormat;
  }
  return 'application/json';
}

/** The FSO catalogue ignores its `language` filter for titles; only the header translates them. */
export function providerLanguage(url: string) {
  const { hostname, searchParams } = new URL(url);
  return hostname === fsoCatalogueHost ? (searchParams.get('language') ?? 'en') : 'en';
}

export function providerUserAgent(url: string) {
  const needsContact = url.startsWith(alemannicWikipediaUrl) || url.startsWith(openFoodFactsUrl);
  return `${providerAgent} (${needsContact ? `${repositoryUrl}/issues` : 'public open-data integration'})`;
}

/**
 * The City of Zürich CKAN portal redirects dataset downloads to its Datopian
 * host, which redirects again to a signed Cloudflare R2 object. Follow only
 * that chain; every other redirect still fails closed.
 */
export function zurichDownloadRedirect(url: string, response: Response): string | null {
  if (![301, 302, 307, 308].includes(response.status)) return null;
  const from = new URL(url).hostname;
  const location = response.headers.get('Location');
  if (!location) return null;
  const target = new URL(location, url);
  if (target.protocol !== 'https:') return null;
  const allowed =
    (from === 'data.stadt-zuerich.ch' && target.hostname === 'ckan-prod.zurich.datopian.com') ||
    (from === 'ckan-prod.zurich.datopian.com' && target.hostname === 'proxy-server.datopian.com') ||
    (from === 'proxy-server.datopian.com' && target.hostname.endsWith('.r2.cloudflarestorage.com'));
  return allowed ? target.href : null;
}

/**
 * Public feeds that every caller shares, keyed by fixed URL prefixes. Workers share egress IPs,
 * so per-IP provider quotas are spent by other tenants too; caching successful answers at the
 * edge keeps our share small. Never cache a caller's location or an error.
 */
const edgeCacheSeconds: readonly (readonly [prefix: string, seconds: number])[] = [
  [avalancheBulletinBase, 60],
  [`${energyChartsPriceUrl}?`, 300],
  [coinbasePricesBase, 60],
  [`${baselDatasetApi}/${baselParkingDatasetId}/records?`, 60],
  [`${baselDatasetApi}/${baselRhineDatasetId}/records?`, 120],
  [`${pollenFilesBase}/`, 600],
  [zurichParkingFeed, 60],
  ['https://www.smard.de/app/chart_data/259/DE/259_DE_quarterhour_', 300],
  [`${zurichLakeWeatherBase}/`, 300],
  // Closed votes never change; on a voting day the counts update every few minutes.
  [federalVotesBase, 300],
  [statTabApiBase, 3600],
];

export function edgeCache(url: string): RequestInit {
  const seconds = edgeCacheSeconds.find(([prefix]) => url.startsWith(prefix))?.[1];
  if (!seconds) return {};
  return { cf: { cacheEverything: true, cacheTtlByStatus: { '200': seconds, '400-599': -1 } } };
}

/** The only endpoints that accept a POST, with the time each has to answer. */
export const postTimeouts: readonly (readonly [allowed: RegExp, timeoutMs: number])[] = [
  [/^https:\/\/transport\.opendata\.ch\/v1\/fare$/, providerTimeoutMs],
  [
    /^https:\/\/www\.pxweb\.bfs\.admin\.ch\/api\/v1\/(?:de|fr|it|en)\/(px-x-\d{10}_\d{3})\/\1\.px$/,
    tableQueryTimeoutMs,
  ],
];

export function cacheSeconds(headers: Headers, maxRetentionSeconds: number) {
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
  return Math.max(
    0,
    Math.min(maxRetentionSeconds, ...limits.map(([, seconds]) => Number(seconds))) - age,
  );
}
