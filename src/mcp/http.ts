import { parseJson, type JsonValue } from '@/lib/json';
import { version } from '@root/package.json';
import { repositoryUrl } from '@root/site.config';
import type { ForecastRead } from '@/mcp/sources/forecast';
import type { Freshness } from '@/mcp/sources/operation';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

export type Fetcher = typeof fetch;

/** A problem with the caller's input; its message is safe to return verbatim. */
export class InputError extends Error {}
type Param = string | number | boolean;
export type Params = Record<string, Param | readonly Param[] | undefined>;
type TextFormat = 'text' | 'text-latin1';
type Format = 'json' | 'publication' | TextFormat;
export class ProviderHttpError extends Error {
  readonly hasRetryAfter: boolean;
  readonly retryAfterSeconds?: number;

  constructor(
    readonly status: number,
    retryAfter: string | null = null,
  ) {
    super(`Provider HTTP ${status}`);
    this.hasRetryAfter = retryAfter !== null;
    // Never reflect arbitrary upstream header text into an agent response.
    if (retryAfter && /^\d+$/.test(retryAfter) && Number.isSafeInteger(Number(retryAfter)))
      this.retryAfterSeconds = Number(retryAfter);
  }
}
export function isProviderTimeout(error: unknown) {
  return error instanceof Error && error.name === 'TimeoutError';
}

export class ProviderBodyError extends Error {
  constructor(readonly kind: 'empty' | 'too_large') {
    super(
      kind === 'empty' ? 'Provider returned an empty body' : 'Provider response exceeds size limit',
    );
  }
}

/** Safe to display: the caller must use a fixed source and a public, prewritten message. */
export class SourceUnavailableError extends Error {
  constructor(
    message: string,
    source: string,
    label: 'Official dataset' | 'Provider' = 'Official dataset',
  ) {
    super(`${message} ${label}: ${source}`);
  }
}

type ProviderFormats = {
  json: JsonValue;
  publication: { data: JsonValue; headers: Headers };
} & Record<TextFormat, string>;

/** Calls one fixed provider URL. Pass the expected JSON shape, or 'text' for CSV feeds. */
export interface Api {
  forecast: (lat: number, lon: number) => Promise<ForecastRead>;
  <T = JsonValue>(base: string, params?: Params): Promise<T>;
  /** Full JSON publication with provider headers for cache policy, never HTTP partial content. */
  (base: string, params: Params, format: 'publication'): Promise<ProviderFormats['publication']>;
  (base: string, params: Params, format: TextFormat): Promise<string>;
  /** Only fixed, read-only quote and table-query endpoints, never a caller-supplied URL. */
  postJson<T = JsonValue>(url: string, data: JsonValue): Promise<T>;
}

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
export const maxResultChars = 100_000;
/** How long a provider has to answer before the call fails. */
export const providerTimeoutMs = 6000;

function endpoint(base: string, params: Params = {}): URL {
  const url = new URL(base);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) url.searchParams.append(key, String(item));
    } else {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

function bodyLimit(url: string) {
  return largePublicationBytes.find(([prefix]) => url.startsWith(prefix))?.[1] ?? maxProviderBytes;
}

function providerAccept(url: string, format: Format) {
  if (format === 'text' || format === 'text-latin1') return 'text/plain';
  if (url.startsWith('https://fedlex.data.admin.ch/sparqlendpoint?')) {
    return 'application/sparql-results+json';
  }
  return 'application/json';
}

/** The FSO catalogue ignores its `language` filter for titles; only the header translates them. */
function providerLanguage(url: string) {
  const { hostname, searchParams } = new URL(url);
  return hostname === 'dam-api.bfs.admin.ch' ? (searchParams.get('language') ?? 'en') : 'en';
}

function providerUserAgent(url: string) {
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
function zurichDownloadRedirect(url: string, response: Response): string | null {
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

function edgeCache(url: string): RequestInit {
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
const postTimeouts: readonly (readonly [allowed: RegExp, timeoutMs: number])[] = [
  [/^https:\/\/transport\.opendata\.ch\/v1\/fare$/, providerTimeoutMs],
  [
    /^https:\/\/www\.pxweb\.bfs\.admin\.ch\/api\/v1\/(?:de|fr|it|en)\/(px-x-\d{10}_\d{3})\/\1\.px$/,
    tableQueryTimeoutMs,
  ],
];

export function createApi(fetcher: Fetcher, forecast?: Api['forecast'], client?: AbortSignal): Api {
  async function request<F extends Format>(
    url: string,
    format: F,
    post?: { body: string; timeoutMs: number },
    followed = 0,
  ): Promise<ProviderFormats[F]> {
    const timeout = AbortSignal.timeout(post?.timeoutMs ?? providerTimeoutMs);
    const response = await fetcher(url, {
      redirect: 'manual',
      ...(post ? {} : edgeCache(url)),
      signal: client ? AbortSignal.any([timeout, client]) : timeout,
      ...(post ? { method: 'POST', body: post.body } : {}),
      headers: {
        Accept: providerAccept(url, format),
        'Accept-Language': providerLanguage(url),
        'User-Agent': providerUserAgent(url),
        ...(post ? { 'Content-Type': 'application/json' } : {}),
      },
    });
    const redirect = followed < 3 ? zurichDownloadRedirect(url, response) : null;
    if (redirect) {
      discardBody(response.body);
      return request(redirect, format, post, followed + 1);
    }
    return readProvider(response, format, bodyLimit(url));
  }

  function get<T = JsonValue>(base: string, params?: Params): Promise<T>;
  function get<F extends Format>(
    base: string,
    params: Params,
    format: F,
  ): Promise<ProviderFormats[F]>;
  function get(base: string, params?: Params, format: Format = 'json') {
    return request(endpoint(base, params).href, format);
  }

  function postJson<T = JsonValue>(url: string, data: JsonValue): Promise<T>;
  async function postJson(url: string, data: JsonValue) {
    const timeoutMs = postTimeouts.find(([allowed]) => allowed.test(url))?.[1];
    if (!timeoutMs) throw new Error('Unexpected POST endpoint');
    const body = JSON.stringify(data);
    if (!body || new TextEncoder().encode(body).byteLength > 262_144)
      throw new Error('POST request exceeds size limit');
    return request(url, 'json', { body, timeoutMs });
  }

  return Object.assign(get, {
    forecast:
      forecast ??
      (async () => {
        throw new Error('Forecast cache unavailable');
      }),
    postJson,
  });
}

/** Discard unread bytes without allowing cleanup to mask the HTTP status or trigger a retry. */
export function discardBody(body: Pick<ReadableStream<Uint8Array>, 'cancel'> | null) {
  void body?.cancel().catch(() => undefined);
}

async function readProvider<F extends Format>(
  response: Response,
  format: F,
  maxBytes: number,
): Promise<ProviderFormats[F]>;
async function readProvider(response: Response, format: Format, maxBytes: number) {
  if (!response.ok || (format === 'publication' && response.status !== 200)) {
    discardBody(response.body);
    throw new ProviderHttpError(response.status, response.headers.get('Retry-After'));
  }
  const reader = response.body?.getReader();
  if (!reader) throw new ProviderBodyError('empty');
  const text = await readBoundedBody(
    reader,
    maxBytes,
    format === 'text-latin1' ? 'windows-1252' : undefined,
  );
  if (text === null) throw new ProviderBodyError('too_large');
  if (format === 'publication') return { data: parseJson(text), headers: response.headers };
  return format === 'json' ? parseJson(text) : text;
}

/** Coverage, freshness and any required source credit sent with an action result. */
export interface Provenance {
  coverage: string;
  freshness: Freshness;
  attribution?: string;
}

// Public documentation links only, never provider request URLs, credentials or query strings.
const citationPattern = /^https:\/\/(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[\w.%:/-]*)?(?:#[\w-]+)?$/;
export function publicCitation(link: string | undefined) {
  if (!link || link.length > 512 || !citationPattern.test(link))
    throw new Error('Invalid public citation');
  return link;
}

export class DataNotice<Data extends JsonValue = JsonValue> {
  // Private so the metadata cannot become part of the serialized notice.
  #origin?: { source: string; provenance: Provenance };

  static fromSource<Data extends JsonValue>(data: Data, source: string, provenance: Provenance) {
    const notice = new DataNotice(data);
    notice.#origin = { source: publicCitation(source), provenance };
    return notice;
  }

  get origin() {
    return this.#origin;
  }

  constructor(
    readonly data: Data,
    readonly stale_reason?: string,
    readonly observation_age_ms?: number,
  ) {}
}

/** Retrieval time is not the publication date and does not imply real-time availability. */
export class CachedData<Data extends JsonValue> extends DataNotice<Data> {
  readonly fetched_at: string;
  readonly cache_age_seconds: number;
  constructor(data: Data, fetchedAt: number, staleReason?: string) {
    super(data, staleReason);
    this.fetched_at = new Date(fetchedAt).toISOString();
    this.cache_age_seconds = Math.floor((Date.now() - fetchedAt) / 1000);
  }
}

/** Wraps provider data with its citation link (and provenance), as text and structured content. */
export type ResultData = JsonValue | DataNotice;

export function result(source: string, data: ResultData, provenance?: Provenance): CallToolResult {
  const notice = data instanceof DataNotice ? data : undefined;
  if (notice?.origin) {
    source = notice.origin.source;
    provenance = notice.origin.provenance;
  }
  const structuredContent = {
    source,
    // oxlint-disable-next-line typescript/no-misused-spread -- Only the notice's own public fields go on the wire.
    ...(notice ?? { data }),
    ...provenance,
    ...(notice?.stale_reason && provenance?.freshness === 'live' && { freshness: 'published' }),
  };
  const text = JSON.stringify(structuredContent);
  if (text.length > maxResultChars) throw new Error('Result too large; lower the limit');
  return { content: [{ type: 'text', text }], structuredContent };
}

export function toolError(text: string): CallToolResult {
  return { isError: true, content: [{ type: 'text', text }] };
}

/** Reads a stream up to maxBytes; returns null when it is larger. */
export async function readBoundedBody(
  // Runtimes type body streams as `any`, so each chunk is narrowed below.
  reader: ReadableStreamDefaultReader<unknown>,
  maxBytes: number,
  encoding?: 'windows-1252',
): Promise<string | null> {
  let total = 0;
  let buffer = '';
  const decoder = new TextDecoder(encoding);
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return buffer + decoder.decode();
      if (!(value instanceof Uint8Array)) throw new TypeError('Expected a byte stream');
      total += value.byteLength;
      if (total > maxBytes) {
        discardBody(reader);
        return null;
      }
      buffer += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}
