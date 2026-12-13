import { repositoryUrl, siteUrl } from '@root/site.config';
import {
  maxProviderBytes,
  providerTimeoutMs,
  ProviderHttpError,
  readBoundedBody,
  type Fetcher,
} from '@/mcp/http';

export const forecastUrl = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';
const threeHours = 3 * 60 * 60 * 1000;
const freshness = 'X-Swiss-Forecast-Revalidate';
type EdgeCache = Pick<Cache, 'match' | 'put'>;

async function boundedForecast(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Empty forecast body');
  const text = await readBoundedBody(reader, maxProviderBytes);
  if (text === null) throw new Error('Provider response exceeds size limit');
  return text;
}

function forecastBody(response: Response, previous: Response | undefined) {
  if (previous) return boundedForecast(previous);
  if (!response.ok) throw new ProviderHttpError(response.status);
  return boundedForecast(response);
}

function conditionalHeaders(validator: string | null | undefined) {
  const headers = new Headers({
    Accept: 'application/json',
    'User-Agent': `SwissOpenDataMCP/0.2 (${repositoryUrl})`,
  });
  if (validator) headers.set('If-Modified-Since', validator);
  return headers;
}
function storageHeaders(response: Response, now: number, prior: string | null) {
  const expires = Date.parse(response.headers.get('Expires') ?? '');
  const expiresAt = Math.max(now + threeHours, Number.isFinite(expires) ? expires : 0);
  const stored = new Headers({
    'Content-Type': 'application/json',
    'Cache-Control': 'public, max-age=' + Math.ceil((expiresAt - now) / 1000 + 86400),
    [freshness]: String(expiresAt),
  });
  const modified = response.headers.get('Last-Modified') ?? prior;
  if (modified) stored.set('Last-Modified', modified);
  return stored;
}
/** Keep validators longer than freshness. Never call MET without a cache, nor forward user identifiers. */
export async function fetchForecast(
  url: string,
  fetcher: Fetcher,
  cache: EdgeCache | undefined = (
    globalThis.caches as (CacheStorage & { default?: EdgeCache }) | undefined
  )?.default,
): Promise<unknown> {
  if (!cache) throw new Error('Forecast cache unavailable');
  const key = new URL('/_internal/cache/locationforecast-v1', siteUrl);
  key.search = new URL(url).search;
  const cached = await cache.match(key.href);
  const now = Date.now();
  if (cached && Number(cached.headers.get(freshness)) > now) return cached.json();
  const headers = conditionalHeaders(cached?.headers.get('Last-Modified'));
  const response = await fetcher(url, {
    headers,
    redirect: 'manual',
    signal: AbortSignal.timeout(providerTimeoutMs),
  });
  const previous = response.status === 304 ? cached : undefined;
  const body = await forecastBody(response, previous);
  const data: unknown = JSON.parse(body);
  const stored = storageHeaders(response, now, previous?.headers.get('Last-Modified') ?? null);
  await cache.put(key.href, new Response(body, { headers: stored }));
  return data;
}
