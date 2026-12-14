import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { expect, it, vi } from 'vitest';
import config from '@root/plugins/swiss-open-data/.mcp.json';
import manifest from '@root/plugins/swiss-open-data/.codex-plugin/plugin.json';
import { handleMcp } from '@/mcp/handler';
import { call } from '@test/helpers';
import recorded from '@test/fixtures/providers.json';

const remote = config.mcpServers['swiss-open-data'];
const cases = manifest.extensions['com.openai'].review.test_cases;

it('only exposes the reviewed read-only tools, even with a tracer configured', async () => {
  expect(manifest.mcpServers).toBe('./.mcp.json');
  expect(remote.extensions['com.openai'].auth.type).toBe('none');
  expect(remote.url).toBe('https://swissdatamcp.ch/mcp/openai');
  const tracer = { observe: vi.fn(), send: vi.fn() };
  const fetcher = vi.fn(async () => new Response(recorded.swiss_weather_now.body));
  const client = new Client({ name: 'plugin-test', version: '1' });
  const transport = new StreamableHTTPClientTransport(new URL(remote.url), {
    fetch: (input, init) =>
      handleMcp(new Request(input, init), { profile: 'plugin', fetcher, tracer }),
  });
  await client.connect(transport);
  try {
    const { tools } = await client.listTools();
    expect(cases.positive).toHaveLength(5);
    expect(cases.negative).toHaveLength(3);
    expect(tools.map((tool) => tool.name).toSorted()).toEqual(
      cases.positive.map((c) => c.tools_triggered).toSorted(),
    );
    expect(client.getInstructions()).not.toContain('Braintrust');
    for (const tool of tools) {
      expect(tool.annotations).toMatchObject({
        title: expect.stringMatching(/\S+\s+\S+/),
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: true,
      });
      expect(tool.inputSchema.additionalProperties).toBe(false);
      expect(tool.inputSchema.properties).not.toHaveProperty('telemetry');
    }
    const result = await call(client, 'swiss_weather_now', {
      station: 'SMA',
      variables: ['temperature_c'],
    });
    expect(result.structuredContent).toMatchObject({
      source: expect.stringMatching(/^https:/),
      data: { station: 'SMA', temperature_c: 5.1, time_utc: '202612102310' },
    });
    const extra = await call(client, 'swiss_weather_now', {
      station: 'SMA',
      telemetry: { intent: 'lookup' },
    });
    expect(extra.isError).toBe(true);
    // A caller can invoke a known name without first running tools/list.
    for (const name of ['swiss_query_source', 'swiss_send_feedback', 'swiss_weather_forecast']) {
      const blocked = await call(client, name, {});
      expect(blocked.isError).toBe(true);
      expect(blocked.content[0]?.text).toContain('not found');
    }
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(tracer.observe).not.toHaveBeenCalled();
    expect(tracer.send).not.toHaveBeenCalled();
  } finally {
    await client.close();
  }
});
