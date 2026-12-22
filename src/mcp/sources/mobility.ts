import { sharedMobilityNearby } from '@/mcp/sources/mobility-public';
import type { SourceOperations } from '@/mcp/sources/operation';
import { stopOperations } from '@/mcp/sources/transport-stops';
import { tripOperations } from '@/mcp/sources/transport-trips';

export const transportOperations = {
  ...stopOperations,
  ...tripOperations,
} satisfies SourceOperations;

export const sharedMobilityOperations = { nearby: sharedMobilityNearby } satisfies SourceOperations;
