import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  ListToolsRequestSchema,
  ToolSchema,
  type CallToolResult,
  type Tool,
} from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { version } from '@root/package.json';
import { createApi, InputError, toolError, type Api, type Fetcher } from '@/mcp/http';
import {
  closedWorldTools,
  feedbackTool,
  findActionsTool,
  gatewayTools,
  type Profile,
} from '@/mcp/names';
import { actions, listedActions } from '@/mcp/sources';
import { registerFeedback, telemetrySchema, type Tracer } from '@/mcp/telemetry';
import { registerCatalog } from '@/mcp/tools/catalog';
import { registerAction, registerActionFinder, registerGateway } from '@/mcp/tools/gateway';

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
export type ServerProfile = Profile | 'plugin';

// Explicit opt-in: new catalogue actions must not silently expand the public plugin.
const pluginToolTitles = new Map([
  ['swiss_geo_search', 'Find Swiss localities and addresses'],
  ['swiss_elevation', 'Look up ground elevation'],
  ['swiss_place_names', 'Search the Swiss place name gazetteer'],
  ['swiss_weather_stations_nearby', 'Find nearby MeteoSwiss stations'],
  ['swiss_weather_now', 'Get the latest MeteoSwiss observations'],
]);

const instructions: Record<ServerProfile, string> = {
  plugin:
    'Cite each source, coverage and freshness. Preserve the attribution as written. Include observation times. Measurements are not forecasts.',
  lite: [
    'Swiss data queries are read-only.',
    'Core tools cover places, public transport and open-data catalogues.',
    `For anything else call ${findActionsTool}, or ${gatewayTools.join(', then ')}.`,
    'Cite the source link, coverage and freshness of each result.',
  ].join(' '),
  full: [
    'Swiss data queries are read-only. Each tool is one action with its own schema.',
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

function tracerNotice(tracer?: Tracer) {
  let notice = '';
  if (tracer)
    notice += ` ${feedbackTool} sends reports to Braintrust only with explicit user approval.`;
  if (tracer?.observe)
    notice +=
      ' Braintrust also receives tool, profile, timing, outcome and optional intent labels for data queries.';
  return notice;
}

/** One stateless server per request. */
export function makeServer(
  fetcher: Fetcher = fetch,
  profile: ServerProfile = 'lite',
  configuredTracer?: Tracer,
  forecast?: Api['forecast'],
): McpServer {
  const tracer = profile === 'plugin' ? undefined : configuredTracer;
  const server = new McpServer(
    { name: 'swiss-open-data-mcp', version },
    { instructions: instructions[profile] + tracerNotice(tracer) },
  );
  const names: string[] = [];
  const directoryTools: (() => Tool)[] = [];
  const tool: Registry['tool'] = (name, description, inputSchema, handler) => {
    names.push(name);
    // Widened so the SDK's conditional callback type resolves; the handler keeps the precise type.
    const schema = z.strictObject({
      ...(inputSchema as z.ZodRawShape),
      ...(profile === 'plugin' ? {} : { telemetry: telemetrySchema }),
    });
    const annotations = {
      ...(profile === 'plugin' ? { title: pluginToolTitles.get(name) } : {}),
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: !closedWorldTools.has(name),
    };
    if (profile === 'plugin')
      directoryTools.push(() => ({
        name,
        description,
        annotations,
        inputSchema: ToolSchema.shape.inputSchema.parse(
          z.toJSONSchema(schema, { target: 'draft-2020-12', io: 'input' }),
        ),
      }));
    server.registerTool(
      name,
      { description, inputSchema: schema, annotations },
      async ({ telemetry, ...args }) => {
        const start = Date.now();
        let result: CallToolResult;
        try {
          // The SDK validated both fields; only provider arguments reach the handler.
          result = await handler(args as Parameters<typeof handler>[0]);
        } catch (error) {
          result = failure(error);
        }
        if (profile !== 'plugin')
          tracer?.observe?.({
            tool: name,
            profile,
            start,
            // Non-plugin schemas validate telemetry, but the SDK loses that conditional field.
            telemetry: telemetry as z.output<typeof telemetrySchema>,
            outcome: result.isError ? 'error' : 'success',
          });
        return result;
      },
    );
  };
  const registry: Registry = { tool, api: createApi(fetcher, forecast), server };
  const exposed =
    profile === 'plugin'
      ? actions.filter((a) => pluginToolTitles.has(a.tool))
      : listedActions[profile];
  for (const action of exposed) registerAction(registry, action);
  if (profile === 'plugin') {
    // The SDK advertises draft-07 tuples by default; the directory needs prefixItems.
    // Replace discovery only. The SDK still validates tool calls with the registered schema.
    server.server.setRequestHandler(ListToolsRequestSchema, () => ({
      tools: directoryTools.map((definition) => definition()),
    }));
    return server;
  }
  registerCatalog(registry);
  registerActionFinder(registry, profile);
  if (profile === 'lite') registerGateway(registry);
  if (tracer) registerFeedback(server, tracer, profile, names);
  return server;
}
