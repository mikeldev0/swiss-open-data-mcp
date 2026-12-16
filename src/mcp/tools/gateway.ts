import { ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import { McpError, type CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { sources } from '@/mcp/catalog';
import { result, toolError } from '@/mcp/http';
import type { Registry } from '@/mcp/server';
import { term } from '@/mcp/schema';
import { findActions, findSources } from '@/mcp/discovery';
import { adapters, listedActions, type Action } from '@/mcp/sources';
import type { Operation } from '@/mcp/sources/operation';
import {
  describeTool,
  findActionsTool,
  findTool,
  gatewayTools,
  queryTool,
  type Profile,
} from '@/mcp/names';

const catalogue = 'Swiss Open Data MCP catalogue';
const resourceNotFound = -32002; // MCP resources/read error code, not exposed by the SDK.
const sourceIds = sources.map((s) => s.id) as [string, ...string[]];
const categories = [...new Set(sources.map((s) => s.category))] as [string, ...string[]];

const citation = (operation: Operation, source: string) =>
  operation.citation ?? sources.find((s) => s.id === source)?.url ?? catalogue;

/** Each source with its operation schemas, sent only when a client asks for that source. */
const described = new Map<string, ReturnType<typeof withOperations>>();
function withOperations(source: (typeof sources)[number]) {
  return {
    ...source,
    operations: Object.entries(adapters[source.id] ?? {}).map(([name, op]) => ({
      name,
      tool: op.tool,
      description: op.description,
      coverage: op.coverage,
      freshness: op.freshness,
      source_url: citation(op, source.id),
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
    (uri, { id }) => {
      const source = describeSource(String(id));
      if (!source) throw new McpError(resourceNotFound, 'Resource not found', { uri: uri.href });
      return {
        contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify(source) }],
      };
    },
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

async function runAction(action: Action, api: Registry['api'], params: Record<string, unknown>) {
  const data = await action.run(api, params);
  const { coverage, freshness, attribution: credit } = action;
  const attribution = typeof credit === 'function' ? credit(params) : credit;
  const source = action.citationFor?.(params) ?? citation(action, action.source);
  return result(source, data, {
    coverage,
    freshness,
    ...(attribution && { attribution }),
  });
}

/** How to call an action on this profile: its own tool, or the gateway with source and operation. */
function howToCall(action: Action, profile: Profile) {
  if (listedActions[profile].includes(action)) return { tool: action.tool };
  return {
    tool: queryTool,
    source: action.source,
    operation: action.operation,
    schema: `${describeTool} {"source":"${action.source}","operation":"${action.operation}"}`,
  };
}

/** Registers one action as its own MCP tool, with the same validation and limits as the gateway. */
export function registerAction(
  { tool, api }: Registry,
  action: Action,
  onFailure?: (error: unknown, source: string) => CallToolResult,
): void {
  tool(action.tool, action.description, action.input.shape, (params) => {
    const response = runAction(action, api, params);
    return onFailure
      ? response.catch((error: unknown) =>
          onFailure(error, action.citationFor?.(params) ?? citation(action, action.source)),
        )
      : response;
  });
}

/** Action search: short cards first, schemas only when the agent picks one. */
export function registerActionFinder({ tool }: Registry, profile: Profile): void {
  tool(
    findActionsTool,
    'Find the Swiss data actions that answer a question: name, purpose, coverage, freshness and source.',
    { query: term, limit: z.number().int().min(1).max(10).default(3) },
    async ({ query, limit }) =>
      result(
        catalogue,
        findActions(query, limit).map((action) => ({
          action: action.tool,
          purpose: action.description,
          coverage: action.coverage,
          freshness: action.freshness,
          source: sources.find((s) => s.id === action.source)?.name,
          source_url: citation(action, action.source),
          call: howToCall(action, profile),
        })),
      ),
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
    `Show a source: link, terms and its operations with parameter schemas for ${queryTool}. Pass operation to get only that one.`,
    {
      source: z.enum(sourceIds),
      operation: z
        .string()
        .regex(/^[a-z_]{1,40}$/)
        .optional(),
    },
    async ({ source, operation }) => {
      const card = describeSource(source);
      if (!operation) return result(catalogue, card);
      const op = card?.operations.find((o) => o.name === operation);
      return op
        ? result(catalogue, { source, url: card?.url, ...op })
        : toolError(`Unknown operation. Call ${describeTool} for "${source}".`);
    },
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
      const action = { ...op, source, operation };
      return runAction(action, api, parsed.data);
    },
  );
  registerResources(registry);
}
