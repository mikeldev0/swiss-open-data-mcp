import { ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { sources } from '../catalog';
import { result, toolError } from '../http';
import type { Registry } from '../server';
import { term } from '../schema';
import { findSources } from '../discovery';
import { adapters } from '../sources';

import { describeTool, findTool, gatewayTools, queryTool } from '../names';

const catalogue = 'Swiss Open Data MCP catalogue';
const sourceIds = sources.map((s) => s.id) as [string, ...string[]];
const categories = [...new Set(sources.map((s) => s.category))] as [string, ...string[]];

/** Each source with its operation schemas, sent only when a client asks for that source. */
const described = new Map<string, ReturnType<typeof withOperations>>();
function withOperations(source: (typeof sources)[number]) {
  return {
    ...source,
    operations: Object.entries(adapters[source.id] ?? {}).map(([name, op]) => ({
      name,
      description: op.description,
      params: z.toJSONSchema(op.input, { io: 'input' }),
    })),
  };
}
/** Built on first request and cached, so isolate startup skips the schema conversion. */
function describeSource(id: string) {
  const cached = described.get(id);
  if (cached) return cached;
  const source = sources.find((s) => s.id === id);
  if (!source) return null;
  const entry = withOperations(source);
  described.set(id, entry);
  return entry;
}

function registerResources({ server }: Registry): void {
  server.registerResource(
    'source',
    new ResourceTemplate('swiss://sources/{id}', {
      list: () => ({
        resources: sources.map((s) => ({ uri: `swiss://sources/${s.id}`, name: s.name })),
      }),
    }),
    { description: 'One Swiss data source and its operations', mimeType: 'application/json' },
    (uri, { id }) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'application/json',
          text: JSON.stringify(describeSource(String(id))),
        },
      ],
    }),
  );
  server.registerPrompt(
    'explore_swiss_data',
    { description: 'Answer a question with Swiss public data', argsSchema: { question: term } },
    ({ question }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `${question}\n\nUse the core tools when they fit. Otherwise call ${gatewayTools.join(', then ')}. Cite the source link of each result.`,
          },
        },
      ],
    }),
  );
}

export function registerGateway(registry: Registry): void {
  const { tool, api } = registry;
  tool(
    findTool,
    `Find up to five ranked Swiss data sources. Use browse:true to list all matching sources; then call ${describeTool} for live ones.`,
    {
      query: term.optional(),
      category: z.enum(categories).optional(),
      live_only: z.boolean().default(false),
      browse: z.boolean().default(false),
    },
    async (filters) =>
      result(
        catalogue,
        findSources(filters).map(({ id, name, category, status, tools, operations }) => ({
          id,
          name,
          category,
          status,
          ...(tools && { tools }),
          ...(operations && { operations }),
        })),
      ),
  );
  tool(
    describeTool,
    `Show a source: link, terms and its operations with parameter schemas for ${queryTool}.`,
    { source: z.enum(sourceIds) },
    async ({ source }) => result(catalogue, describeSource(source)),
  );
  tool(
    queryTool,
    `Run one operation of a live source with parameters from ${describeTool}.`,
    {
      source: z.enum(sourceIds),
      operation: z.string().regex(/^[a-z_]{1,40}$/),
      params: z.record(z.string(), z.unknown()).default({}),
    },
    async ({ source, operation, params }) => {
      const op = adapters[source]?.[operation];
      if (!op) return toolError(`Unknown operation. Call ${describeTool} for "${source}".`);
      const parsed = op.input.safeParse(params);
      if (!parsed.success) return toolError(z.prettifyError(parsed.error));
      const url = sources.find((s) => s.id === source)?.url ?? catalogue;
      return result(url, await op.run(api, parsed.data));
    },
  );
  registerResources(registry);
}
