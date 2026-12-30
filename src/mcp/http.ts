import { providerTimeoutMs } from '@/constants/providers';
import {
  bodyLimit,
  edgeCache,
  postTimeouts,
  providerAccept,
  providerLanguage,
  providerUserAgent,
  zurichDownloadRedirect,
  type Format,
  type TextFormat,
} from '@/mcp/provider-policy';
import { parseJson, type JsonValue } from '@/lib/json';
import type { ForecastRead } from '@/mcp/sources/forecast';

export type Fetcher = typeof fetch;

/** A problem with the caller's input; its message is safe to return verbatim. */
export class InputError extends Error {}
type Param = string | number | boolean;
export type Params = Record<string, Param | readonly Param[] | undefined>;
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

export function transientReadError(error: unknown) {
  if (error instanceof ProviderHttpError) return [502, 503, 504].includes(error.status);
  return isProviderTimeout(error) || error instanceof TypeError;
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
  rss: { text: string; headers: Headers };
  publication: { data: JsonValue; headers: Headers };
} & Record<TextFormat, string>;

/** Calls one fixed provider URL. Pass the expected JSON shape, or 'text' for CSV feeds. */
export interface Api {
  forecast: (lat: number, lon: number) => Promise<ForecastRead>;
  <T = JsonValue>(base: string, params?: Params): Promise<T>;
  (base: string, params: Params, format: 'rss'): Promise<ProviderFormats['rss']>;
  /** Full JSON publication with provider headers for cache policy, never HTTP partial content. */
  (base: string, params: Params, format: 'publication'): Promise<ProviderFormats['publication']>;
  (base: string, params: Params, format: TextFormat): Promise<string>;
  /** Only fixed, read-only quote and table-query endpoints, never a caller-supplied URL. */
  postJson<T = JsonValue>(url: string, data: JsonValue): Promise<T>;
}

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

function acceptedStatus(response: Response, format: Format) {
  return format === 'publication' || format === 'rss' ? response.status === 200 : response.ok;
}

async function readProvider<F extends Format>(
  response: Response,
  format: F,
  maxBytes: number,
): Promise<ProviderFormats[F]>;
async function readProvider(response: Response, format: Format, maxBytes: number) {
  if (!acceptedStatus(response, format)) {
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
  if (format === 'rss') return { text, headers: response.headers };
  if (format === 'publication') return { data: parseJson(text), headers: response.headers };
  return format === 'json' ? parseJson(text) : text;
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
