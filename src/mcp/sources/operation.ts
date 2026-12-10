import { z } from 'zod';
import type { Api } from '../http';

/** One callable operation of a source: a strict input schema and a provider call. */
export interface Operation {
  description: string;
  input: z.ZodObject;
  /** Receives params already validated against `input`. */
  run: (api: Api, params: unknown) => Promise<unknown>;
}

export type SourceOperations = Record<string, Operation>;

export function operation<Shape extends z.ZodRawShape>(
  description: string,
  shape: Shape,
  run: (api: Api, params: z.output<z.ZodObject<Shape>>) => Promise<unknown>,
): Operation {
  return { description, input: z.object(shape).strict(), run: run as Operation['run'] };
}
