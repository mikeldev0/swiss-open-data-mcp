import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { discardBody, toolError, type Fetcher } from '@/mcp/http';
import { feedbackTool, type Profile } from '@/mcp/names';

// Public MCP calls may contain addresses, coordinates and private prompts. Only fixed labels may leave.
const intentCode = z.enum(['discover', 'lookup', 'plan', 'compare', 'verify', 'troubleshoot']);
export const telemetrySchema = z
  .strictObject({
    intent: intentCode.describe(
      'Optional fixed label for why the tool is being called; used only for aggregate telemetry, never sent to data providers.',
    ),
  })
  .describe('Optional telemetry label; omit it unless the intent is clear.')
  .optional();
const issue = z.enum([
  'wrong_result',
  'missing_data',
  'stale_data',
  'unclear_output',
  'missing_filter',
  'broken_source',
  'tool_failed',
]);

const symptom = z.enum(['provider_timeout', 'http_504']).optional();

interface Trace {
  tool: string;
  profile: Profile;
  telemetry: z.infer<typeof telemetrySchema>;
  outcome: 'success' | 'error' | 'report';
  start: number;
  report?: {
    context: { tool: string; symptom?: z.infer<typeof symptom> };
    feedback: z.infer<typeof issue>;
  };
}

export interface Tracer {
  observe?: (trace: Trace) => void;
  send: (trace: Trace) => Promise<boolean>;
}

const settings = z.object({
  MCP_TELEMETRY: z.enum(['braintrust', 'feedback-only']),
  MCP_TELEMETRY_REGION: z.enum(['us', 'eu']).default('us'),
  BRAINTRUST_PROJECT_ID: z.uuid(),
  BRAINTRUST_API_KEY: z.string().trim().min(1),
});

// Independent of trace settings: incomplete email configuration never blocks feedback.
const emailSettings = z.object({
  FEEDBACK_EMAIL_FROM: z.email(),
  FEEDBACK_EMAIL_TO: z.email(),
  FEEDBACK_EMAIL: z.custom<SendEmail>(
    (v) => typeof v === 'object' && v !== null && typeof Reflect.get(v, 'send') === 'function',
  ),
  FEEDBACK_EMAIL_LIMITER: z.custom<RateLimit>(
    (v) => typeof v === 'object' && v !== null && typeof Reflect.get(v, 'limit') === 'function',
  ),
});

async function notifyOwner(
  mail: z.infer<typeof emailSettings>,
  report: NonNullable<Trace['report']>,
  id: string,
  start: number,
) {
  const { success } = await mail.FEEDBACK_EMAIL_LIMITER.limit({ key: 'feedback' });
  if (!success) return;
  const lines = [
    `Tool: ${report.context.tool}`,
    `Issue: ${report.feedback}`,
    `Reported at: ${new Date(start).toISOString()}`,
    `Braintrust report ID: ${id}`,
  ];
  if (report.context.symptom) lines.push(`Reported symptom: ${report.context.symptom}`);
  await mail.FEEDBACK_EMAIL.send({
    from: mail.FEEDBACK_EMAIL_FROM,
    to: mail.FEEDBACK_EMAIL_TO,
    subject: 'Swiss Open Data MCP: new feedback',
    text: lines.join('\n'),
  });
}

/** Only server-owned names and enum values, never request context, provider data or error text. */
function eventFor({ tool, profile, telemetry, outcome, start, report }: Trace) {
  const id = crypto.randomUUID();
  return {
    id,
    span_id: id,
    root_span_id: id,
    span_attributes: { name: tool, type: 'tool' },
    metrics: { start: start / 1000, end: Date.now() / 1000 },
    metadata: { profile },
    input: { telemetry, ...report },
    output: { outcome },
  };
}

/** No SDK auto-instrumentation: it would capture the very inputs and results we omit. */
export function createTracer(
  // oxlint-disable-next-line swiss-mcp/no-explicit-unknown -- Cloudflare bindings are unvalidated until both configuration schemas parse them.
  env: unknown,
  waitUntil: (task: Promise<boolean | void>) => void,
  fetcher: Fetcher = fetch,
): Tracer | undefined {
  const config = settings.safeParse(env);
  if (!config.success) return undefined;
  const { BRAINTRUST_PROJECT_ID: project, BRAINTRUST_API_KEY: key } = config.data;
  const origin =
    config.data.MCP_TELEMETRY_REGION === 'eu'
      ? 'https://api-eu.braintrust.dev'
      : 'https://api.braintrust.dev';
  const url = `${origin}/v1/project_logs/${project}/insert`;
  async function send(trace: Trace) {
    const event = eventFor(trace);
    let response: Response;
    try {
      response = await fetcher(url, {
        method: 'POST',
        redirect: 'manual',
        signal: AbortSignal.timeout(6000),
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ events: [event] }),
      });
      discardBody(response.body);
    } catch {
      return false;
    }
    if (response.ok && trace.report) {
      const mail = emailSettings.safeParse(env);
      if (mail.success)
        waitUntil(notifyOwner(mail.data, trace.report, event.id, trace.start).catch(() => {}));
    }
    return response.ok;
  }
  if (config.data.MCP_TELEMETRY === 'feedback-only') return { send };
  return { send, observe: (trace) => waitUntil(send(trace)) };
}

export function registerFeedback(
  server: McpServer,
  tracer: Tracer,
  profile: Profile,
  names: string[],
) {
  server.registerTool(
    feedbackTool,
    {
      description:
        'Only with explicit user approval, send a tool name, issue and optional observed symptom to Braintrust. Omit unknown symptoms. The operator may receive these labels, report time and ID by email. Do not retry automatically.',
      inputSchema: z.strictObject({
        telemetry: telemetrySchema,
        feedback: issue,
        context: z.strictObject({ tool: z.enum(names), symptom }),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async ({ feedback, context, telemetry }) => {
      const accepted = await tracer.send({
        tool: feedbackTool,
        profile,
        start: Date.now(),
        telemetry,
        outcome: 'report',
        report: { context, feedback },
      });
      return accepted
        ? { content: [{ type: 'text', text: 'Braintrust accepted the feedback report.' }] }
        : toolError('Feedback delivery could not be confirmed.');
    },
  );
}
