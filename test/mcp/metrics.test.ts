import { describe, expect, it, vi } from 'vitest';
import type { JsonObject } from '@/lib/json';
import { handleMcp, type McpContext } from '@/mcp/handler';
import { feedbackTool } from '@/mcp/names';
import { noUpstream } from '@test/helpers';

const url = 'https://swiss-mcp.test/mcp?token=private-url';
const fetcher = async () => Response.json({ results: [] });
const geo = {
  method: 'tools/call',
  params: { name: 'swiss_geo_search', arguments: { query: 'private-input' } },
};

function post(message: JsonObject, headers: Record<string, string> = {}) {
  return new Request(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'CF-Connecting-IP': '203.0.113.47',
      Authorization: 'Bearer private-header',
      ...headers,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 'private-request-id', ...message }),
  });
}

const gateway = (operation: string) =>
  post({
    method: 'tools/call',
    params: {
      name: 'swiss_query_source',
      arguments: { source: 'geo-admin', operation, params: { query: 'private-input' } },
    },
  });

function metricsBinding() {
  return { writeDataPoint: vi.fn<AnalyticsEngineDataset['writeDataPoint']>() };
}

function expectPoint(
  metrics: ReturnType<typeof metricsBinding>,
  profile: string,
  blobs: string[],
  statuses: [number, number],
) {
  expect(metrics.writeDataPoint).toHaveBeenCalledTimes(1);
  const point = metrics.writeDataPoint.mock.calls[0]?.[0];
  expect(point).toEqual({ indexes: [profile], blobs, doubles: [expect.any(Number), ...statuses] });
  expect(Number.isFinite(point?.doubles?.[0])).toBe(true);
  expect(point?.doubles?.[0]).toBeGreaterThanOrEqual(0);
}

describe('public MCP operational metrics', () => {
  it.each(['lite', 'full', 'plugin', 'claude'] as const)(
    'records one privacy-safe tool outcome on %s',
    async (profile) => {
      const metrics = metricsBinding();
      const context: McpContext = { profile, fetcher };
      await handleMcp(post({ method: 'tools/list' }), { ...context, metrics });
      expect(metrics.writeDataPoint).not.toHaveBeenCalled();
      const baseline = await handleMcp(post(geo), context);
      const response = await handleMcp(post(geo), { ...context, metrics });
      expect(response.status).toBe(200);
      const body = await response.text();
      expect(body).toBe(await baseline.text());
      expect(JSON.parse(body)).toMatchObject({ result: { structuredContent: { data: [] } } });
      expectPoint(
        metrics,
        profile,
        ['tool', 'swiss_geo_search', 'geo-admin', 'success', 'none'],
        [200, 0],
      );
    },
  );

  it('records tool errors without provider error text and does not double count', async () => {
    const metrics = metricsBinding();
    const response = await handleMcp(post(geo), {
      metrics,
      fetcher: async () => new Response('private-provider-error', { status: 404 }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ result: { isError: true } });
    expectPoint(
      metrics,
      'lite',
      ['tool', 'swiss_geo_search', 'geo-admin', 'error', 'provider_http'],
      [200, 404],
    );
  });

  it('labels gateway operations only from the registered catalogue', async () => {
    const metrics = metricsBinding();
    const success = await handleMcp(gateway('search'), { metrics, fetcher });
    expect(success.status).toBe(200);
    expect(await success.json()).toMatchObject({ result: { structuredContent: { data: [] } } });
    expectPoint(
      metrics,
      'lite',
      ['tool', 'swiss_query_source', 'geo-admin', 'success', 'none'],
      [200, 0],
    );
    metrics.writeDataPoint.mockClear();
    const failure = await handleMcp(gateway('private_operation'), {
      metrics,
      fetcher: noUpstream,
    });
    expect(await failure.json()).toMatchObject({ result: { isError: true } });
    expectPoint(
      metrics,
      'lite',
      ['tool', 'swiss_query_source', 'none', 'error', 'tool_error'],
      [200, 0],
    );
  });

  it.each([
    ['forbidden origin', () => post(geo, { Origin: 'https://private-origin.test' }), 403],
    ['invalid method', () => new Request(url), 405],
    ['unsupported protocol', () => post(geo, { 'MCP-Protocol-Version': 'private-version' }), 400],
  ] as const)('records %s without input or tool labels', async (_label, request, status) => {
    const metrics = metricsBinding();
    expect((await handleMcp(request(), { metrics, fetcher: noUpstream })).status).toBe(status);
    expectPoint(
      metrics,
      'lite',
      ['transport', 'none', 'none', 'error', 'http_rejected'],
      [status, 0],
    );
  });

  it('labels limiter failures separately from caller rejections', async () => {
    const metrics = metricsBinding();
    const rateLimiter: RateLimit = {
      limit: async () => {
        throw new Error('private-error');
      },
    };
    expect((await handleMcp(post(geo), { metrics, rateLimiter, fetcher: noUpstream })).status).toBe(
      503,
    );
    expectPoint(metrics, 'lite', ['transport', 'none', 'none', 'error', 'http_failure'], [503, 0]);
  });

  it('does not export metrics for feedback or private preview', async () => {
    const metrics = metricsBinding();
    const tracer = { send: vi.fn(async () => true) };
    const feedback = await handleMcp(
      post({
        method: 'tools/call',
        params: {
          name: feedbackTool,
          arguments: { feedback: 'wrong_result', context: { tool: 'swiss_departures' } },
        },
      }),
      { metrics, tracer, fetcher: noUpstream },
    );
    expect(feedback.status).toBe(200);
    expect(tracer.send).toHaveBeenCalledOnce();
    const preview = await handleMcp(post(geo), { profile: 'plugin-preview', metrics, fetcher });
    expect(preview.status).toBe(200);
    expect(await preview.json()).toMatchObject({ result: { structuredContent: { data: [] } } });
    expect((await handleMcp(new Request(url), { profile: 'plugin-preview', metrics })).status).toBe(
      405,
    );
    expect(metrics.writeDataPoint).not.toHaveBeenCalled();
  });

  it('keeps the original success and rejection responses when the metrics binding throws', async () => {
    const metrics = metricsBinding();
    metrics.writeDataPoint.mockImplementation(() => {
      throw new Error('binding unavailable');
    });
    for (const request of [() => post(geo), () => new Request(url)]) {
      const baseline = await handleMcp(request(), { fetcher });
      const response = await handleMcp(request(), { metrics, fetcher });
      expect(response.status).toBe(baseline.status);
      expect(await response.text()).toBe(await baseline.text());
    }
    expect(metrics.writeDataPoint).toHaveBeenCalledTimes(2);
  });
});
