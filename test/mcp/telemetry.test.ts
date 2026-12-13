import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { counts } from '@/lib/facts';
import { handleMcp } from '@/mcp/handler';
import type { Fetcher } from '@/mcp/http';
import { endpointPath, feedbackTool, type Profile } from '@/mcp/names';
import { createTracer } from '@/mcp/telemetry';
import { call, noUpstream } from '@test/helpers';

const config = {
  MCP_TELEMETRY: 'braintrust',
  BRAINTRUST_PROJECT_ID: 'd9136f39-4026-42f3-aa54-fbbdebec4acf',
  BRAINTRUST_API_KEY: 'test-key',
};
const telemetry = { intent: 'plan' };
const report = { feedback: 'wrong_result', context: { tool: 'swiss_departures' }, telemetry };

async function open(profile: Profile, exporter: Fetcher, env: unknown = config) {
  const pending: Promise<unknown>[] = [];
  const tracer = createTracer(env, (task) => pending.push(task), exporter);
  const urls: string[] = [];
  const fetcher: Fetcher = async (input) => {
    urls.push(String(input));
    return Response.json({ station: { name: 'private-result' }, stationboard: [] });
  };
  const client = new Client({ name: 'private-client', version: '1' });
  onTestFinished(() => client.close());
  await client.connect(
    new StreamableHTTPClientTransport(new URL(endpointPath[profile], 'https://test.example'), {
      fetch: (input, init) => handleMcp(new Request(input, init), { profile, fetcher, tracer }),
    }),
  );
  return { client, pending, urls };
}

it('routes EU projects to the EU endpoint and rejects unknown regions', async () => {
  const exporter = vi.fn<Fetcher>(async () => Response.json({}));
  const { client } = await open('lite', exporter, { ...config, MCP_TELEMETRY_REGION: 'eu' });
  const deadline = vi.spyOn(AbortSignal, 'timeout');
  onTestFinished(() => {
    deadline.mockRestore();
  });
  expect((await call(client, feedbackTool, report)).isError).not.toBe(true);
  expect(deadline).toHaveBeenCalledWith(6000);
  expect(exporter).toHaveBeenCalledTimes(1);
  expect(exporter.mock.calls[0]![0]).toBe(
    `https://api-eu.braintrust.dev/v1/project_logs/${config.BRAINTRUST_PROJECT_ID}/insert`,
  );
  expect(
    createTracer({ ...config, MCP_TELEMETRY_REGION: 'other' }, vi.fn(), exporter),
  ).toBeUndefined();
});

describe.each(['lite', 'full'] as const)('MCP telemetry: %s', (profile) => {
  it.each(['off', 'feedback-only', 'braintrust'])(
    'discloses only enabled writes in %s mode',
    async (mode) => {
      const { client } = await open(profile, noUpstream, { ...config, MCP_TELEMETRY: mode });
      const instructions = client.getInstructions()!;
      expect(instructions.includes('explicit user approval')).toBe(mode !== 'off');
      expect(instructions.includes('optional intent labels')).toBe(mode === 'braintrust');
      const { tools } = await client.listTools();
      const readOnly = profile === 'lite' ? counts.tools : counts.fullTools;
      const withFeedback =
        profile === 'lite' ? counts.toolsWithFeedback : counts.fullToolsWithFeedback;
      expect(tools).toHaveLength(mode === 'off' ? readOnly : withFeedback);
      expect(tools.filter((t) => !t.annotations?.readOnlyHint).map((t) => t.name)).toEqual(
        mode === 'off' ? [] : [feedbackTool],
      );
    },
  );

  it('keeps ordinary calls and read-only discovery when opt-in or credentials are missing', async () => {
    const exporter = vi.fn(noUpstream);
    expect(createTracer({ ...config, BRAINTRUST_API_KEY: '' }, vi.fn(), exporter)).toBeUndefined();
    const { client } = await open(profile, exporter, { ...config, MCP_TELEMETRY: 'off' });
    expect((await client.listTools()).tools.some((t) => t.name === feedbackTool)).toBe(false);
    expect(
      (await call(client, 'swiss_departures', { station: 'Bern', telemetry })).isError,
    ).not.toBe(true);
    expect(exporter).not.toHaveBeenCalled();
  });

  it('exports only typed labels in the background without changing the provider request', async () => {
    const exporter = vi.fn<Fetcher>(async () => Response.json({}));
    const { client, pending, urls } = await open(profile, exporter);
    const { tools } = await client.listTools();
    expect(
      tools.every(
        (t) =>
          t.inputSchema.properties?.['telemetry'] && !t.inputSchema.required?.includes('telemetry'),
      ),
    ).toBe(true);
    const data = await call(client, 'swiss_departures', { station: 'private-input', telemetry });
    expect(JSON.stringify(data)).toContain('private-result');
    expect(urls[0]).not.toContain('plan');
    expect(pending).toHaveLength(1);
    await Promise.all(pending);
    const [url, init] = exporter.mock.calls[0]!;
    expect(url).toBe(
      `https://api.braintrust.dev/v1/project_logs/${config.BRAINTRUST_PROJECT_ID}/insert`,
    );
    expect(init).toMatchObject({
      method: 'POST',
      redirect: 'manual',
      headers: { Authorization: 'Bearer test-key' },
    });
    const body = String(init?.body);
    expect(body).not.toMatch(/private-|test-key/);
    expect(JSON.parse(body)).toMatchObject({
      events: [
        {
          span_attributes: { name: 'swiss_departures', type: 'tool' },
          input: { telemetry },
          metadata: { profile },
          output: { outcome: 'success' },
        },
      ],
    });
  });

  it('rejects free text, unknown targets and nested arguments before exporting a single report', async () => {
    const exporter = vi.fn<Fetcher>(async () => Response.json({}));
    const { client, pending } = await open(profile, exporter);
    const tool = (await client.listTools()).tools.find((t) => t.name === feedbackTool);
    expect(tool?.annotations).toMatchObject({
      readOnlyHint: false,
      idempotentHint: false,
      openWorldHint: true,
    });
    for (const invalid of [
      { ...report, feedback: 'private-feedback' },
      { ...report, context: { ...report.context, symptom: 'private-error' } },
      { ...report, context: { tool: 'private-tool' } },
      { ...report, context: { ...report.context, arguments: { station: 'private-location' } } },
      { ...report, telemetry: { intent: 'private-prompt' } },
    ])
      expect((await call(client, feedbackTool, invalid)).isError).toBe(true);
    expect(exporter).not.toHaveBeenCalled();
    expect((await call(client, feedbackTool, report)).isError).not.toBe(true);
    expect(exporter).toHaveBeenCalledTimes(1);
    expect(pending).toHaveLength(0);
    expect(JSON.parse(String(exporter.mock.calls[0]![1]?.body))).toMatchObject({
      events: [{ input: report, span_attributes: { name: feedbackTool } }],
    });
  });
});

it('isolates trace failures, including tool errors, but never claims failed feedback was delivered', async () => {
  const exporter = vi.fn(noUpstream).mockResolvedValueOnce(new Response(null, { status: 503 }));
  const { client, pending } = await open('lite', exporter);
  expect((await call(client, feedbackTool, report)).isError).toBe(true);
  expect((await call(client, 'swiss_find_sources', { query: 'radon' })).isError).not.toBe(true);
  expect(
    (
      await call(client, 'swiss_query_source', {
        source: 'geo-layers',
        operation: 'at_point',
        params: { telemetry },
      })
    ).isError,
  ).toBe(true);
  await Promise.all(pending);
  expect(exporter).toHaveBeenCalledTimes(3);
  expect(String(exporter.mock.calls[2]![1]?.body)).toContain('"outcome":"error"');
});

const mail = {
  ...config,
  MCP_TELEMETRY: 'feedback-only',
  FEEDBACK_EMAIL_FROM: 'alerts@example.com',
  FEEDBACK_EMAIL_TO: 'owner@example.org',
};

it.each([undefined, 'http_504', 'provider_timeout'])(
  'links accepted mail to its report with symptom %s',
  async (symptom) => {
    const send = vi.fn();
    const limit = vi.fn().mockResolvedValue({ success: true });
    const exporter = vi
      .fn<Fetcher>(async () => Response.json({}))
      .mockResolvedValueOnce(new Response(null, { status: 503 }));
    const { client, pending } = await open('lite', exporter, {
      ...mail,
      FEEDBACK_EMAIL: { send },
      FEEDBACK_EMAIL_LIMITER: { limit },
    });
    await call(client, 'swiss_departures', { station: 'private-input', telemetry });
    expect(exporter).not.toHaveBeenCalled();
    expect((await call(client, feedbackTool, report)).isError).toBe(true);
    expect(limit).not.toHaveBeenCalled();
    const context = { ...report.context, symptom };
    expect((await call(client, feedbackTool, { ...report, context })).isError).not.toBe(true);
    await Promise.all(pending);
    expect(limit).toHaveBeenCalledWith({ key: 'feedback' });
    const [event] = JSON.parse(String(exporter.mock.calls[1]![1]?.body)).events;
    expect(event.id).toMatch(/^[a-f0-9-]{36}$/);
    expect(event.input.context).toEqual(context);
    const time = new Date(event.metrics.start * 1000).toISOString();
    const extra = symptom ? `\nReported symptom: ${symptom}` : '';
    expect(send.mock.calls).toEqual([
      [
        {
          from: mail.FEEDBACK_EMAIL_FROM,
          to: mail.FEEDBACK_EMAIL_TO,
          subject: 'Swiss Open Data MCP: new feedback',
          text: `Tool: swiss_departures\nIssue: wrong_result\nReported at: ${time}\nBraintrust report ID: ${event.id}${extra}`,
        },
      ],
    ]);
  },
);

it('never retries accepted feedback if mail is throttled or fails', async () => {
  const send = vi.fn().mockRejectedValue(new Error('mail unavailable'));
  const limit = vi
    .fn()
    .mockResolvedValueOnce({ success: false })
    .mockResolvedValueOnce({ success: true });
  const exporter = vi.fn<Fetcher>(async () => Response.json({}));
  const { client, pending } = await open('full', exporter, {
    ...mail,
    FEEDBACK_EMAIL: { send },
    FEEDBACK_EMAIL_LIMITER: { limit },
  });
  expect((await call(client, feedbackTool, report)).isError).not.toBe(true);
  await Promise.all(pending);
  expect(send).not.toHaveBeenCalled();
  expect((await call(client, feedbackTool, report)).isError).not.toBe(true);
  await Promise.all(pending);
  expect(send).toHaveBeenCalledTimes(1);
  expect(exporter).toHaveBeenCalledTimes(2);
});
