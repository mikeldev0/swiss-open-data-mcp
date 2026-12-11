import { sharedMobilityNearby } from './mobility-public';
import type { SourceOperations } from './operation';
import { stopOperations } from './transport-stops';
import { tripOperations } from './transport-trips';

export const mobility: Record<string, SourceOperations> = {
  transport: { ...stopOperations, ...tripOperations },
  'shared-mobility': { nearby: sharedMobilityNearby },
};
