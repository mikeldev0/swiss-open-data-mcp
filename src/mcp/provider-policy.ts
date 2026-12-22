/**
 * Every rule keyed by a provider URL lives in this one file, so the hosts the server
 * treats specially stay easy to audit.
 */
import { version } from '@root/package.json';
import { repositoryUrl } from '@root/site.config';

export type TextFormat = 'text' | 'text-latin1';
export type Format = 'json' | 'publication' | TextFormat;

export const providerAgent = `SwissOpenDataMCP/${version}`;
export const maxProviderBytes = 1_500_000;
/**
 * Fixed publications that have no smaller variant; every other provider keeps maxProviderBytes.
 * FSO vote files list every municipality: up to 8.8 MB per voting day (18 May 2003).
 */
export const maxVoteFileBytes = 12_000_000;
const largePublicationBytes: readonly (readonly [prefix: string, maxBytes: number])[] = [
  ['https://ogd-static.voteinfo-app.ch/v1/ogd/', maxVoteFileBytes],
];
/** How long a provider has to answer before the call fails. */
export const providerTimeoutMs = 6000;

export function bodyLimit(url: string) {
  return largePublicationBytes.find(([prefix]) => url.startsWith(prefix))?.[1] ?? maxProviderBytes;
}

export function providerAccept(url: string, format: Format) {
  if (format === 'text' || format === 'text-latin1') return 'text/plain';
  if (url.startsWith('https://fedlex.data.admin.ch/sparqlendpoint?')) {
    return 'application/sparql-results+json';
  }
  return 'application/json';
}

/** The FSO catalogue ignores its `language` filter for titles; only the header translates them. */
export function providerLanguage(url: string) {
  const { hostname, searchParams } = new URL(url);
  return hostname === 'dam-api.bfs.admin.ch' ? (searchParams.get('language') ?? 'en') : 'en';
}

export function providerUserAgent(url: string) {
  const needsContact =
    url.startsWith('https://als.wikipedia.org/') ||
    url.startsWith('https://world.openfoodfacts.org/');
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
  ['https://aws.slf.ch/api/bulletin/caaml/', 60],
  ['https://api.energy-charts.info/price?', 300],
  ['https://api.coinbase.com/v2/prices/', 60],
  ['https://data.bs.ch/api/explore/v2.1/catalog/datasets/100088/records?', 60],
  ['https://data.bs.ch/api/explore/v2.1/catalog/datasets/100089/records?', 120],
  ['https://data.geo.admin.ch/ch.meteoschweiz.ogd-pollen/', 600],
  ['https://www.pls-zh.ch/plsFeed/rss', 60],
  ['https://tecdottir.metaodi.ch/weather/', 300],
  // Closed votes never change; on a voting day the counts update every few minutes.
  ['https://ogd-static.voteinfo-app.ch/v1/ogd/', 300],
  ['https://www.pxweb.bfs.admin.ch/api/v1/', 3600],
];

export function edgeCache(url: string): RequestInit {
  const seconds = edgeCacheSeconds.find(([prefix]) => url.startsWith(prefix))?.[1];
  if (!seconds) return {};
  return { cf: { cacheEverything: true, cacheTtlByStatus: { '200': seconds, '400-599': -1 } } };
}

/**
 * STAT-TAB computes an uncached table query in 7–36 s (measured December 2026). It finishes and
 * caches the query even after we hang up, so a retry is quick.
 */
export const tableQueryTimeoutMs = 25_000;

/** The only endpoints that accept a POST, with the time each has to answer. */
export const postTimeouts: readonly (readonly [allowed: RegExp, timeoutMs: number])[] = [
  [/^https:\/\/transport\.opendata\.ch\/v1\/fare$/, providerTimeoutMs],
  [
    /^https:\/\/www\.pxweb\.bfs\.admin\.ch\/api\/v1\/(?:de|fr|it|en)\/(px-x-\d{10}_\d{3})\/\1\.px$/,
    tableQueryTimeoutMs,
  ],
];
