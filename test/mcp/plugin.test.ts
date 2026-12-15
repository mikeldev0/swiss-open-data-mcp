import { expect, it, vi } from 'vitest';
import config from '@root/plugins/swiss-open-data/.mcp.json';
import manifest from '@root/plugins/swiss-open-data/.codex-plugin/plugin.json';
import { call, connectHttp, noUpstream } from '@test/helpers';
import recorded from '@test/fixtures/providers.json';

const remote = config.mcpServers['swiss-open-data'];
const cases = manifest.extensions['com.openai'].review.test_cases;

it('only exposes the reviewed read-only tools, even with a tracer configured', async () => {
  expect(manifest.mcpServers).toBe('./.mcp.json');
  expect(remote.extensions['com.openai'].auth.type).toBe('none');
  expect(remote.url).toBe('https://swissdatamcp.ch/mcp/openai');
  const tracer = { observe: vi.fn(), send: vi.fn() };
  const fetcher = vi.fn(async () => new Response(recorded.swiss_weather_now.body));
  const client = await connectHttp(new URL(remote.url), { profile: 'plugin', fetcher, tracer });
  const { tools } = await client.listTools();
  expect(cases.positive).toHaveLength(5);
  expect(cases.negative).toHaveLength(3);
  const names = tools.map((tool) => tool.name);
  const claude = await connectHttp(new URL('/mcp/claude', remote.url), {
    profile: 'claude',
    fetcher: noUpstream,
  });
  expect(names).toEqual((await claude.listTools()).tools.map((tool) => tool.name));
  expect(names).toEqual(expect.arrayContaining(cases.positive.map((c) => c.tools_triggered)));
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
    source: 'https://opendatadocs.meteoswiss.ch/a-data-groundbased/a1-automatic-weather-stations',
    attribution: expect.stringMatching(/^Source: MeteoSwiss .*CC BY 4\.0.*VQHA80\.csv/),
    data: { station: 'SMA', temperature_c: 5.1, time_utc: '202612102310' },
  });
  expect(JSON.parse(result.content[0]!.text)).toEqual(result.structuredContent);
  const extra = await call(client, 'swiss_weather_now', {
    station: 'SMA',
    telemetry: { intent: 'lookup' },
  });
  expect(extra.isError).toBe(true);
  // A caller can invoke a known name without first running tools/list.
  for (const name of ['swiss_query_source', 'swiss_send_feedback', 'swiss_transport_fare']) {
    const blocked = await call(client, name, {});
    expect(blocked.isError).toBe(true);
    expect(blocked.content[0]?.text).toContain('not found');
  }
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(tracer.observe).not.toHaveBeenCalled();
  expect(tracer.send).not.toHaveBeenCalled();
});

it('credits the requested geoportal layer without assigning a publisher to ambiguous hits', async () => {
  const client = await connectHttp(new URL(remote.url), {
    profile: 'plugin',
    fetcher: async () => Response.json({ results: [] }),
  });
  const localities = await call(client, 'swiss_geo_search', { query: 'Bern' });
  expect(localities.structuredContent?.attribution).toBe(
    'swissBOUNDARIES3D (municipalities): Federal Office of Topography swisstopo (https://www.swisstopo.admin.ch/en/landscape-model-swissboundaries3d)',
  );
  const names = await call(client, 'swiss_geo_search', { query: 'Bern', kind: 'place_names' });
  expect(names.structuredContent?.attribution).toMatch(
    /Possible sources: swissNAMES3D.*Federal Office of Transport/,
  );
});

it('uses a 2020-12 tuple in directory discovery without changing the existing clients', async () => {
  const fetcher = vi.fn(async (_url: string | URL | Request) => Response.json({ results: [] }));
  const plugin = await connectHttp(new URL(remote.url), { profile: 'plugin', fetcher });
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
  const bbox_lv95 = [2_595_000, 1_195_000, 2_605_000, 1_205_000];
  expect(
    (await call(plugin, 'swiss_geo_search', { query: 'Bern', bbox_lv95 })).isError,
  ).toBeUndefined();
  expect(fetcher).toHaveBeenCalledOnce();
  const url = new URL(String(fetcher.mock.calls.at(0)?.at(0)));
  expect(url.searchParams.get('bbox')).toBe(bbox_lv95.join(','));
  for (const bbox of [bbox_lv95.slice(0, 3), [2_605_000, 1_195_000, 2_595_000, 1_205_000]]) {
    expect(
      (await call(plugin, 'swiss_geo_search', { query: 'Bern', bbox_lv95: bbox })).isError,
    ).toBe(true);
  }
  expect(fetcher).toHaveBeenCalledOnce();
  const lite = await connectHttp(new URL('/mcp', remote.url), {
    profile: 'lite',
    fetcher: noUpstream,
  });
  expect(
    (await lite.listTools()).tools.find((tool) => tool.name === 'swiss_geo_search')?.inputSchema,
  ).toMatchObject({ properties: { bbox_lv95: { items: expect.any(Array) } } });
});
