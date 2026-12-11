import { coreTools, type Profile } from '../names';
import { economy } from './economy';
import { local } from './local';
import { mobility } from './mobility';
import { nature } from './nature';
import { officialData } from './official-data';
import type { Operation, SourceOperations } from './operation';
import { places } from './places';
import { publicRegisters } from './public-registers';
import { society } from './society';

/** Live operations by catalogue source id: the single action catalogue for both MCP profiles. */
export const adapters: Record<string, SourceOperations> = {
  ...places,
  ...mobility,
  ...local,
  ...nature,
  ...society,
  ...economy,
  ...publicRegisters,
  ...officialData,
};

/** One action with the source and operation names that reach it through swiss_query_source. */
export interface Action extends Operation {
  source: string;
  operation: string;
}

export const actions: Action[] = Object.entries(adapters).flatMap(([source, ops]) =>
  Object.entries(ops).map(([name, op]) => ({ ...op, source, operation: name })),
);

/** The actions each profile lists as their own tools; the rest of lite goes through the gateway. */
export const listedActions: Record<Profile, Action[]> = {
  lite: actions.filter((action) => coreTools.includes(action.tool)),
  full: actions,
};
