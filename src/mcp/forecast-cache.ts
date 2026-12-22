import { maxProviderBytes, providerTimeoutMs } from '@/constants/providers';
import { parseJson } from '@/lib/json';
import { repositoryUrl } from '@root/site.config';
import { discardBody, ProviderHttpError, readBoundedBody, type Fetcher } from '@/mcp/http';
import { providerAgent } from '@/mcp/provider-policy';
import { forecastModel, type Forecast, type ForecastRead } from '@/mcp/sources/forecast';

export const forecastUrl = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';
const product = new URL(forecastUrl);
const redirectStatuses = [301, 302, 303, 307, 308];
const threeHours = 3 * 60 * 60 * 1000;
const maxCacheMs = 24 * 60 * 60 * 1000;
type Entry = {
  until: number;
  model?: Forecast;
  modified?: string | null;
  warning?: 'non-authoritative';
};
type StorageValue = Entry | number | number[];
export interface ForecastStorage {
  get(key: string): StorageValue | undefined;
  put(key: string, value: StorageValue): void;
}
const isEntry = (value: StorageValue | undefined): value is Entry =>
  !!value && typeof value === 'object' && !Array.isArray(value);

function retryAt(value: string | null, now: number) {
  const time = value && /^\d+$/.test(value) ? now + Number(value) * 1000 : Date.parse(value ?? '');
  return Math.min(now + maxCacheMs, Math.max(now + 60_000, time || 0));
}

function forecastRedirect(response: Response, from: URL): URL {
  const location = response.headers.get('Location');
  if (!location || !URL.canParse(location, from)) throw new ProviderHttpError(response.status);
  const next = new URL(location, from);
  const previous = new URLSearchParams(from.search);
  const redirected = new URLSearchParams(next.search);
  previous.sort();
  redirected.sort();
  if (
    next.origin !== product.origin ||
    next.pathname.replace(/\/$/, '') !== product.pathname ||
    [next.username, next.password, next.hash].some(Boolean) ||
    String(redirected) !== String(previous) ||
    next.href === from.href
  )
    throw new ProviderHttpError(response.status);
  return next;
}

async function parseForecast(response: Response, previous?: Entry): Promise<Forecast> {
  if (response.status === 304 && previous?.model && previous.modified) return previous.model;
  if (!response.ok) {
    discardBody(response.body);
    throw new ProviderHttpError(response.status);
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Empty forecast body');
  const body = await readBoundedBody(reader, maxProviderBytes);
  if (!body) throw new Error('Invalid forecast body');
  return forecastModel.parse(parseJson(body));
}

/** One named SQLite Durable Object serves every region and profile that exposes forecasts. */
export class ForecastCache {
  private readonly pending = new Map<string, Promise<ForecastRead>>();

  constructor(
    private readonly storage: ForecastStorage,
    private readonly fetcher: Fetcher,
  ) {}

  async read(lat: number, lon: number): Promise<ForecastRead> {
    const key = new URLSearchParams({ lat: String(lat), lon: String(lon) }).toString();
    const active = this.pending.get(key);
    if (active) return active;

    const stored = this.storage.get(key);
    const entry = isEntry(stored) ? stored : undefined;
    const now = Date.now();
    // Entries stored before the 24 h cap must not stay poisoned forever.
    if (entry && entry.until > now + maxCacheMs) entry.until = now;
    if (entry && now < entry.until) {
      if (entry.model) return entry.model;
      if (entry.warning) return entry.warning;
      throw new Error('Forecast temporarily unavailable');
    }

    // Synchronous reservations survive eviction and prevent retries after invalid responses.
    this.reserve(now);
    this.storage.put(key, { until: now + threeHours });
    const request = this.refresh(key, entry).finally(() => this.pending.delete(key));
    this.pending.set(key, request);
    return request;
  }

  private reserve(now: number) {
    const storedPause = this.pauseDeadline();
    const paused = storedPause > now + maxCacheMs ? 0 : storedPause;
    const requests = this.storage.get('requests');
    const recent = Array.isArray(requests) ? requests.filter((t) => t > now - 1000) : [];
    if (now < paused || recent.length >= 19) throw new ProviderHttpError(429);
    this.storage.put('requests', [...recent, now]);
  }

  private async refresh(key: string, entry?: Entry): Promise<ForecastRead> {
    const headers = new Headers({
      Accept: 'application/json',
      'User-Agent': `${providerAgent} (${repositoryUrl})`,
    });
    if (entry?.modified) headers.set('If-Modified-Since', entry.modified);
    const response = await this.request(key, headers);
    const until = this.recordLimits(key, response);
    if (response.status === 203) {
      // Only a warning crosses the Durable Object boundary, not the deprecated data.
      discardBody(response.body);
      this.storage.put(key, { until, warning: 'non-authoritative' });
      return 'non-authoritative';
    }
    const model = await parseForecast(response, entry);
    const prior = response.status === 304 ? entry?.modified : null;
    const modified = response.headers.get('Last-Modified') ?? prior ?? null;
    this.storage.put(key, { until, model, modified });
    return model;
  }

  private async request(key: string, headers: Headers) {
    const url = new URL(forecastUrl + '?' + key);
    const signal = AbortSignal.timeout(providerTimeoutMs);
    const init = { headers, redirect: 'manual', signal } satisfies RequestInit;
    const first = await this.fetcher(url, init);
    if (!redirectStatuses.includes(first.status)) return first;

    // Preserve expiry and the rolling application budget for the additional hop.
    this.recordLimits(key, first);
    await first.body?.cancel();
    signal.throwIfAborted();
    const next = forecastRedirect(first, url);
    this.reserve(Date.now());
    return this.fetcher(next, init);
  }

  private pauseDeadline() {
    const paused = this.storage.get('paused');
    return typeof paused === 'number' ? paused : 0;
  }

  private recordLimits(key: string, response: Response) {
    const now = Date.now();
    const entry = this.storage.get(key);
    const storedUntil = isEntry(entry) ? entry.until : 0;
    const recorded = storedUntil > now + maxCacheMs ? 0 : storedUntil;
    const expires = Date.parse(response.headers.get('Expires') ?? '');
    const until = Math.min(now + maxCacheMs, Math.max(now + threeHours, expires || 0, recorded));
    if (response.status === 429) {
      const pause = retryAt(response.headers.get('Retry-After'), now);
      const stored = this.pauseDeadline();
      const existing = stored > now + maxCacheMs ? 0 : stored;
      this.storage.put('paused', Math.max(pause, existing));
    }
    if (until > recorded) this.storage.put(key, { until });
    return until;
  }
}
