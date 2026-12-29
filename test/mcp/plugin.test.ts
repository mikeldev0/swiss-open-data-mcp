import { expect, it } from 'vitest';
import config from '@root/plugins/swiss-open-data/.mcp.json';
import manifest from '@root/plugins/swiss-open-data/.codex-plugin/plugin.json';
import { call, connect } from '@test/helpers';
const remote = config.mcpServers['swiss-open-data'];
const cases = manifest.extensions['com.openai'].review.test_cases;

it('only exposes the reviewed read-only tools', async () => {
  expect(manifest.mcpServers).toBe('./.mcp.json');
  expect(remote.extensions['com.openai'].auth.type).toBe('none');
  expect(remote.url).toBe('https://swissdatamcp.ch/mcp/openai');
  const client = await connect('plugin');
  const { tools } = await client.listTools();
  expect(cases.positive).toHaveLength(5);
  expect(cases.negative).toHaveLength(3);
  expect(tools).toHaveLength(31);
  expect(tools.map((tool) => tool.name)).toEqual(
    expect.arrayContaining(cases.positive.map((c) => c.tools_triggered)),
  );
  expect(client.getInstructions()).not.toContain('Braintrust');
  for (const tool of tools) {
    expect(tool.annotations).toMatchObject({
      title: expect.stringMatching(/\S+\s+\S+/),
      readOnlyHint: true,
      destructiveHint: false,
      openWorldHint: tool.name !== 'swiss_river_stations',
    });
    expect(tool.inputSchema.additionalProperties).toBe(false);
    expect(tool.inputSchema.properties).not.toHaveProperty('telemetry');
  }
  const extra = await call(client, 'swiss_weather_now', {
    station: 'SMA',
    telemetry: { intent: 'lookup' },
  });
  expect(extra.isError).toBe(true);
  // A caller can invoke a known name without first running tools/list.
  for (const name of ['swiss_query_source', 'swiss_send_feedback', 'swiss_crypto_quote']) {
    const blocked = await call(client, name, {});
    expect(blocked.isError).toBe(true);
    expect(blocked.content[0]?.text).toContain('not found');
  }
});
it('uses a 2020-12 tuple in directory discovery without changing the existing clients', async () => {
  const plugin = await connect('plugin');
  const { tools } = await plugin.listTools();
  for (const { inputSchema } of tools) {
    expect(inputSchema.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
    expect(inputSchema.additionalProperties).toBe(false);
  }
  const geo = tools.find((tool) => tool.name === 'swiss_geo_search');
  expect(geo?.inputSchema.properties?.bbox_lv95).toEqual({
    type: 'array',
    prefixItems: [
      { type: 'number', minimum: 2_385_000, maximum: 2_935_000 },
      { type: 'number', minimum: 974_000, maximum: 1_404_000 },
      { type: 'number', minimum: 2_385_000, maximum: 2_935_000 },
      { type: 'number', minimum: 974_000, maximum: 1_404_000 },
    ],
    minItems: 4,
    maxItems: 4,
    items: false,
  });
  const lite = await connect();
  expect(
    (await lite.listTools()).tools.find((tool) => tool.name === 'swiss_geo_search')?.inputSchema,
  ).toMatchObject({ properties: { bbox_lv95: { items: expect.any(Array) } } });
});
