import { expect, it, vi } from 'vitest';
import type { DirectoryProfile } from '@/mcp/directory';
import { call, connectHttp } from '@test/helpers';

// Exercise the real protocol and validation without adding to either production allowlist.
vi.mock(import('@/mcp/directory'), async (original) => {
  const { directoryTools, ...rest } = await original();
  const { directoryZurichWaste } = await import('@/mcp/directory-zurich-waste');
  const entry = [directoryZurichWaste.action.tool, directoryZurichWaste] as const;
  return {
    ...rest,
    directoryTools: {
      ...directoryTools,
      plugin: new Map([...directoryTools.plugin, entry]),
      claude: new Map([...directoryTools.claude, entry]),
    },
  };
});

const tool = 'swiss_zurich_waste_calendar';
const args = { zip: '8004', waste_type: 'waste', start: '2026-12-15', end: '2026-12-18' };
const csv = [
  '"PLZ","Abholdatum"',
  '8004,"2026-12-18"',
  '8004,"2026-12-15"',
  '8003,"2026-12-16"',
  '8004,"2026-12-15"',
  '8004,"2026-12-22"',
].join('\r\n');

const clientFor = (fetcher: typeof fetch, profile: DirectoryProfile = 'claude') =>
  connectHttp(
    new URL(`https://swissdatamcp.ch/mcp/${profile === 'plugin' ? 'openai' : 'claude'}`),
    {
      profile,
      fetcher,
    },
  );

it.each([
  ['plugin', 'waste', 'kehricht'],
  ['claude', 'paper', 'papier'],
  ['plugin', 'cardboard', 'karton'],
  ['claude', 'organic', 'bioabfall'],
] as const)(
  'reads the published %s calendar for %s without forwarding the postcode',
  async (profile, kind, suffix) => {
    const fetcher = vi.fn<typeof fetch>(async () => new Response(csv));
    const client = await clientFor(fetcher, profile);
    const { tools } = await client.listTools();
    expect(tools.find(({ name }) => name === tool)).toMatchObject({
      annotations: { readOnlyHint: true, destructiveHint: false },
      inputSchema: { additionalProperties: false, required: ['zip', 'waste_type'] },
    });
    const result = await call(client, tool, { ...args, waste_type: kind, offset: 1, limit: 1 });
    const slug = `entsorgungskalender_${suffix}`;
    const source = `https://data.stadt-zuerich.ch/dataset/${slug}`;
    expect(result.structuredContent).toMatchObject({
      source,
      attribution: expect.stringMatching(/Entsorgung \+ Recycling Zürich.*CC0/),
      freshness: 'published',
      data: [{ date: '2026-12-18', waste: kind }],
    });
    expect(JSON.parse(result.content[0]!.text)).toEqual(result.structuredContent);
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([`${source}/download/${slug}_2026.csv`]);
  },
);

it('rejects unsupported types, private free text and ranges crossing a calendar year before lookup', async () => {
  const fetcher = vi.fn<typeof fetch>();
  const client = await clientFor(fetcher);
  for (const patch of [
    { waste_type: 'special' },
    { zip: 'private address' },
    { region: 'basel' },
    { end: '2027-01-02' },
  ]) {
    expect((await call(client, tool, { ...args, ...patch })).isError).toBe(true);
  }
  expect(fetcher).not.toHaveBeenCalled();
});

it('distinguishes no pickups in a covered interval from a postcode not covered by the file', async () => {
  const client = await clientFor(async () => new Response(csv));
  const empty = await call(client, tool, { ...args, start: '2026-12-19', end: '2026-12-20' });
  expect(empty.structuredContent?.data).toEqual([]);
  const outside = await call(client, tool, { ...args, zip: '9999' });
  expect(outside.isError).toBe(true);
  expect(outside.content[0]?.text).toContain('no published entries for that postcode');
});

it.each([
  [() => new Response(null, { status: 404 }), 'No verified City of Zürich calendar'],
  [() => new Response(null, { status: 503 }), 'could not be read'],
  [() => new Response(csv.replaceAll('2026', '2027')), 'could not be read'],
  [() => new Response(csv.replace('2026-12-18', '2026-02-31')), 'could not be read'],
])(
  'returns an unavailable error and the official source instead of empty data',
  async (response, reason) => {
    const fetcher = vi.fn<typeof fetch>(async () => response());
    const client = await clientFor(fetcher);
    const result = await call(client, tool, args);
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toBeUndefined();
    expect(result.content[0]?.text).toContain(reason);
    expect(result.content[0]?.text).toContain(
      'https://data.stadt-zuerich.ch/dataset/entsorgungskalender_kehricht',
    );
    expect(fetcher).toHaveBeenCalledOnce();
  },
);
