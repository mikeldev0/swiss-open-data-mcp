import { z } from 'zod';
import type { Api, Provenance } from '@/mcp/http';

/** How current the data is: queried in real time, an official publication, or a model estimate. */
export type Freshness = 'live' | 'published' | 'estimated';

/** What an agent needs to choose an action before it loads the schema. */
export interface ActionInfo {
  /** MCP tool name on /mcp/full (and on /mcp for core tools). Uses the swiss_ prefix. */
  tool: string;
  /** One sentence: what the action answers. */
  description: string;
  /** Where the data applies, e.g. "Switzerland" or "Basel-Stadt". */
  coverage: string;
  freshness: Freshness;
  /** Citation link when it differs from the source's catalogue link. */
  citation?: string;
  /** Dataset citation when validated parameters select a particular dataset. */
  citationFor?: (params: Record<string, unknown>) => string | undefined;
  /** An early result may come from a different provider than the requested action. */
  resultSource?: (data: unknown) => (Provenance & { source: string }) | undefined;
  /** Credit may depend on the requested dataset, e.g. the geoportal's search origin. */
  attribution?: string | ((params: Record<string, unknown>) => string);
}

/** One callable action of a source: its card, a strict input schema and a provider call. */
export interface Operation extends ActionInfo {
  input: z.ZodObject;
  /** Receives params already validated against `input`. */
  run: (api: Api, params: unknown) => Promise<unknown>;
}

export type SourceOperations = Record<string, Operation>;

export function operation<Shape extends z.ZodRawShape>(
  info: ActionInfo,
  shape: Shape,
  run: (api: Api, params: z.output<z.ZodObject<Shape>>) => Promise<unknown>,
): Operation {
  return { ...info, input: z.object(shape).strict(), run: run as Operation['run'] };
}
