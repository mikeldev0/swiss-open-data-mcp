import { maxResultChars, resultTooLargeMessage } from '@/constants/mcp';
import type { JsonValue } from '@/lib/json';
import type { Freshness } from '@/mcp/sources/operation';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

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
  if (text.length > maxResultChars) throw new Error(resultTooLargeMessage);
  return { content: [{ type: 'text', text }], structuredContent };
}

export function toolError(text: string): CallToolResult {
  return { isError: true, content: [{ type: 'text', text }] };
}
