import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { z } from 'zod';
import { version } from '../../package.json';
import { createApi, InputError, toolError, type Api, type Fetcher } from './http';
import { closedWorldTools, coreTools, findActionsTool, gatewayTools, type Profile } from './names';
import { actions } from './sources';
import { registerCatalog } from './tools/catalog';
import { registerAction, registerActionFinder, registerGateway } from './tools/gateway';

/** What each tool module needs: a read-only tool registrar, the provider client and the server. */
export interface Registry {
  tool: <Shape extends z.ZodRawShape>(
    name: string,
    description: string,
    input: Shape,
    handler: (args: z.output<z.ZodObject<Shape>>) => Promise<CallToolResult>,
  ) => void;
  api: Api;
  server: McpServer;
}

/** Provider errors safe to show verbatim; anything else gets a generic message. */
const publicError =
  /^Provider HTTP \d{3}$|^Provider response exceeds size limit$|^Result too large; lower the limit$/;
const instructions: Record<Profile, string> = {
  lite: [
    'Swiss public data, read-only.',
    'Core tools cover places, public transport and open-data catalogues.',
    `For anything else call ${findActionsTool}, or ${gatewayTools.join(', then ')}.`,
    'Cite the source link, coverage and freshness of each result.',
  ].join(' '),
  full: [
    'Swiss public data, read-only. Each tool is one action with its own schema.',
    `If unsure which tool fits, call ${findActionsTool}.`,
    'Cite the source link, coverage and freshness of each result.',
  ].join(' '),
};

function failure(error: unknown): CallToolResult {
  if (error instanceof InputError) return toolError(error.message);
  const message = error instanceof Error ? error.message : '';
  const text = publicError.test(message)
    ? message
    : 'The upstream data could not be retrieved. Retry later or visit the source directly.';
  return toolError(text);
}

/** One server per profile: lite lists core tools and the gateway, full lists every action. */
export function makeServer(fetcher: Fetcher = fetch, profile: Profile = 'lite'): McpServer {
  const server = new McpServer(
    { name: 'swiss-open-data-mcp', version },
    { instructions: instructions[profile] },
  );
  const tool: Registry['tool'] = (name, description, inputSchema, handler) => {
    server.registerTool(
      name,
      {
        description,
        // Widened so the SDK's conditional callback type resolves; handler keeps the precise type.
        inputSchema: inputSchema as z.ZodRawShape,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: !closedWorldTools.has(name),
        },
      },
      async (args) => {
        try {
          // The SDK has validated args against inputSchema.
          return await handler(args as Parameters<typeof handler>[0]);
        } catch (error) {
          return failure(error);
        }
      },
    );
  };
  const registry: Registry = { tool, api: createApi(fetcher), server };
  const listed =
    profile === 'full'
      ? actions
      : coreTools.flatMap((name) => actions.filter((a) => a.tool === name));
  for (const action of listed) registerAction(registry, action);
  registerCatalog(registry);
  registerActionFinder(registry, profile);
  if (profile === 'lite') registerGateway(registry);
  return server;
}
