import type { SourceOperations } from '@/mcp/sources/operation';

/** One source registration. Catalogue-only sources omit operations. */
export interface SourceDescriptor {
  id: string;
  category: string;
  name: string;
  url: string;
  operations?: SourceOperations;
  /** Catalogue shortcuts, including generic portal tools, not all available operations. */
  tools?: string[];
  note?: string;
  /** Optional search hints, kept out of the public catalogue projection. */
  search?: {
    /** Short multilingual domain phrases, separated by "|". */
    aliases?: string;
    /** Local amenity coverage, checked only against known place names. */
    localScope?: string;
    /** Operations inherit source hints only when explicitly selected. */
    operations?: Readonly<Record<string, { aliases?: string; includeSourceAliases?: true }>>;
  };
  /** Compatibility hint for the historical tools/list order; omit on new sources. */
  actionOrder?: number;
}
