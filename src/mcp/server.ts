import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { z } from 'zod';
import { version } from '../../package.json';
import { createApi, toolError, type Api, type Fetcher } from './http';
import { registerCatalog } from './tools/catalog';
import { closedWorldTools, gatewayTools } from './names';
import { registerGateway } from './tools/gateway';
import { registerGeography } from './tools/geography';
import { registerTransport } from './tools/transport';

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
const instructions = [
  'Swiss public data, read-only.',
  'Core tools cover places, public transport and open-data catalogues.',
  `For weather, rivers, energy, parliament, shared mobility and more: ${gatewayTools.join(', then ')}.`,
  'Cite the source link in each result.',
].join(' ');

function failure(error: unknown): CallToolResult {
  const message = error instanceof Error ? error.message : '';
  const text = publicError.test(message)
    ? message
    : 'The upstream data could not be retrieved. Retry later or visit the source directly.';
  return toolError(text);
}

export function makeServer(fetcher: Fetcher = fetch): McpServer {
  const server = new McpServer({ name: 'swiss-open-data-mcp', version }, { instructions });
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
  registerGeography(registry);
  registerTransport(registry);
  registerCatalog(registry);
  registerGateway(registry);
  return server;
}
