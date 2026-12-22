import { coreTools, type Profile } from '@/mcp/names';
import { descriptors } from '@/mcp/sources/descriptors';
import type { Operation, SourceOperations } from '@/mcp/sources/operation';

/** Historical action order stays stable; new sources append in their registration order. */
const ordered = descriptors.toSorted(
  (a, b) => (a.actionOrder ?? descriptors.length) - (b.actionOrder ?? descriptors.length),
);

/** Live operations by catalogue source id: derived from the source descriptors. */
export const adapters: Record<string, SourceOperations> = Object.fromEntries(
  ordered.flatMap(({ id, operations }) => (operations ? [[id, operations] as const] : [])),
);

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
