import { z } from 'zod';
import type { JsonObject, JsonValue } from '@/lib/json';
import type { Api } from '@/mcp/http';
import type { ResultData } from '@/mcp/result';

/** How current the data is: queried in real time, an official publication, or a model estimate. */
export type Freshness = 'live' | 'published' | 'estimated';

type InputShape = Readonly<Record<string, z.ZodType<JsonValue | undefined>>>;
type Params<Shape extends InputShape> = z.output<z.ZodObject<Shape>>;

/** What an agent needs to choose an action before it loads the schema. */
export interface ActionInfo<Shape extends InputShape = InputShape> {
  /** MCP tool name on /mcp/full (and on /mcp for core tools). Uses the swiss_ prefix. */
  tool: string;
  /** One sentence: what the action answers. */
  description: string;
  /** Optional, verified public input for the docs runner; never generated from an arbitrary schema. */
  example?: z.input<z.ZodObject<Shape>> & JsonObject;
  /** Where the data applies, e.g. "Switzerland" or "Basel-Stadt". */
  coverage: string;
  freshness: Freshness;
  /** Citation link when it differs from the source's catalogue link. */
  citation?: string;
  /** Dataset citation when validated parameters select a particular dataset. */
  citationFor?(params: Params<Shape>): string | undefined;
  attribution?: string;
  /** Request-specific credit, followed by any static attribution or directory notice. */
  attributionFor?(params: Params<Shape>): string;
}

/** One callable action of a source: its card, a strict input schema and a provider call. */
export interface Operation<
  Shape extends InputShape = InputShape,
  Data extends ResultData = ResultData,
> extends ActionInfo<Shape> {
  input: z.ZodObject<Shape>;
  /** Receives params already validated against `input`. */
  run(api: Api, params: Params<Shape>): Promise<Data>;
}

export type SourceOperations = Record<string, Operation>;

export function operation<Shape extends InputShape, Data extends ResultData>(
  info: ActionInfo<Shape>,
  shape: Shape,
  run: (api: Api, params: Params<Shape>) => Promise<Data>,
): Operation<Shape, Data> {
  return { ...info, input: z.object(shape).strict(), run };
}
