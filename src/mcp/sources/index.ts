import { coreTools, type Profile } from '@/mcp/names';
import { hourlyForecast } from '@/mcp/sources/forecast';
import { economy } from '@/mcp/sources/economy';
import { local } from '@/mcp/sources/local';
import { mobility } from '@/mcp/sources/mobility';
import { nature } from '@/mcp/sources/nature';
import { officialData } from '@/mcp/sources/official-data';
import type { Operation, SourceOperations } from '@/mcp/sources/operation';
import { places } from '@/mcp/sources/places';
import { publicRegisters } from '@/mcp/sources/public-registers';
import { society } from '@/mcp/sources/society';

import { zefix } from '@/mcp/sources/zefix';

/** Live operations by catalogue source id: the single action catalogue for both MCP profiles. */
export const adapters: Record<string, SourceOperations> = {
  ...places,
  ...mobility,
  ...local,
  ...nature,
  'met-norway': { hourly_forecast: hourlyForecast },
  ...society,
  ...economy,
  ...publicRegisters,
  zefix,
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
