import { mobility } from './mobility';
import { nature } from './nature';
import type { SourceOperations } from './operation';
import { places } from './places';
import { society } from './society';

/** Live operations by catalogue source id, reached through swiss_describe_source and swiss_query_source. */
export const adapters: Record<string, SourceOperations> = {
  ...places,
  ...mobility,
  ...nature,
  ...society,
};
