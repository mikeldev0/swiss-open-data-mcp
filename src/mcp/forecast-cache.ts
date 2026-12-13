import { repositoryUrl } from '@root/site.config';
import {
  maxProviderBytes,
  providerAgent,
  providerTimeoutMs,
  ProviderHttpError,
  readBoundedBody,
  type Fetcher,
} from '@/mcp/http';
import { forecastModel, type Forecast } from '@/mcp/sources/forecast';

export const forecastUrl = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';
const threeHours = 3 * 60 * 60 * 1000;
type Entry = { until: number; model?: Forecast; modified?: string | null };
type Storage = Pick<SyncKvStorage, 'get' | 'put'>;

function retryAt(value: string | null, now: number) {
  const time = value && /^\d+$/.test(value) ? now + Number(value) * 1000 : Date.parse(value ?? '');
  return Math.max(now + 60_000, time || 0);
}

async function parseForecast(response: Response, previous?: Entry) {
  if (response.status === 304 && previous?.model && previous.modified) return previous.model;
  if (!response.ok) throw new ProviderHttpError(response.status);
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Empty forecast body');
  const body = await readBoundedBody(reader, maxProviderBytes);
  if (!body) throw new Error('Invalid forecast body');
  return forecastModel.parse(JSON.parse(body));
}

/** One instance in one named SQLite Durable Object for every region and both MCP profiles. */
export class ForecastCache {
  private readonly pending = new Map<string, Promise<Forecast>>();

  constructor(
    private readonly storage: Storage,
    private readonly fetcher: Fetcher,
  ) {}

  async read(lat: number, lon: number): Promise<Forecast> {
    const key = new URLSearchParams({ lat: String(lat), lon: String(lon) }).toString();
    const active = this.pending.get(key);
    if (active) return active;

    const entry = this.storage.get<Entry>(key);
    const now = Date.now();
    if (entry && now < entry.until) {
      if (entry.model) return entry.model;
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
    const paused = this.storage.get<number>('paused') ?? 0;
    const recent = (this.storage.get<number[]>('requests') ?? []).filter((t) => t > now - 1000);
    if (now < paused || recent.length >= 19) throw new ProviderHttpError(429);
    this.storage.put('requests', [...recent, now]);
  }

  private async refresh(key: string, entry?: Entry) {
    const headers = new Headers({
      Accept: 'application/json',
      'User-Agent': `${providerAgent} (${repositoryUrl})`,
    });
    if (entry?.modified) headers.set('If-Modified-Since', entry.modified);
    const response = await this.fetcher(forecastUrl + '?' + key, {
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(providerTimeoutMs),
    });
    const until = this.recordLimits(key, response);
    const model = await parseForecast(response, entry);
    const prior = response.status === 304 ? entry?.modified : null;
    const modified = response.headers.get('Last-Modified') ?? prior ?? null;
    this.storage.put(key, { until, model, modified });
    return model;
  }

  private recordLimits(key: string, response: Response) {
    const now = Date.now();
    const expires = Date.parse(response.headers.get('Expires') ?? '');
    const until = Math.max(now + threeHours, expires || 0);
    if (response.status === 429) {
      const pause = retryAt(response.headers.get('Retry-After'), now);
      this.storage.put('paused', Math.max(pause, this.storage.get<number>('paused') ?? 0));
    }
    if (until > now + threeHours) this.storage.put(key, { until });
    return until;
  }
}
