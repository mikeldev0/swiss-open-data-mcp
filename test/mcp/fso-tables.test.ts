import { describe, expect, it, onTestFinished, vi } from 'vitest';
import recorded from '@test/fixtures/fso-stat-tab.json';
import { call, connect } from '@test/helpers';

const table = 'px-x-0102010000_101';
const geo = 'Kanton (-) / Bezirk (>>) / Gemeinde (......)';
const metadataUrl = `https://www.pxweb.bfs.admin.ch/api/v1/en/${table}/${table}.px`;
const page = `https://www.pxweb.bfs.admin.ch/pxweb/en/${table}/${table}/${table}.px`;

/** Answers like STAT-TAB: catalogue search, table metadata (GET) and a table query (POST). */
function statTab(answer: () => Response = () => Response.json(recorded.answer)) {
  return vi.fn<typeof fetch>(async (url, init) => {
    const href = String(url);
    if (href.startsWith('https://dam-api.bfs.admin.ch/')) return Response.json(recorded.search);
    if (href !== metadataUrl) return new Response('Bad Request', { status: 400 });
    return init?.method === 'POST' ? answer() : Response.json(recorded.metadata);
  });
}

const posts = (fetcher: ReturnType<typeof statTab>) =>
  fetcher.mock.calls.filter(([, init]) => init?.method === 'POST');

/** The data of a successful result, in the shape a test needs. */
const dataOf = <T>(result: Awaited<ReturnType<typeof call>>) => {
  expect(result.isError, result.content[0]?.text).toBeFalsy();
  return result.structuredContent!.data as T;
};

const lausanne = {
  Jahr: ['2023', '2024'],
  [geo]: ['5586'],
  Bevölkerungstyp: ['1'],
  Sex: ['1', '2'],
};

interface Row {
  dimensions: Record<string, string>;
  value: number | null;
  symbol?: string;
}

describe('FSO STAT-TAB tables', () => {
  it('finds tables by topic, in the requested language and without retired cubes', async () => {
    const fetcher = statTab();
    const client = await connect(fetcher, 'full');
    const found = await call(client, 'swiss_fso_find_table', {
      query: 'population commune',
      language: 'fr',
    });
    const [url, init] = fetcher.mock.calls[0]!;
    expect(new URL(String(url)).searchParams.get('extendedSearch')).toBe('population commune');
    expect(new Headers(init?.headers).get('Accept-Language')).toBe('fr');
    expect(init).not.toHaveProperty('cf');
    const { tables } = dataOf<{ tables: { table: string }[] }>(found);
    expect(tables.map((t) => t.table)).toEqual([
      'px-x-0102020000_201',
      'px-x-0103010200_121',
      'px-x-0103010000_202',
    ]);
  });

  it('lists the dimensions of a table and the codes of a place', async () => {
    const client = await connect(statTab(), 'full');
    const described = await call(client, 'swiss_fso_find_table', {
      table,
      values_matching: 'lausanne',
    });
    expect(described.structuredContent).toMatchObject({ source: page });
    const { dimensions } = dataOf<{
      dimensions: { code: string; required: boolean; values: { code: string }[] }[];
    }>(described);
    const codes = (i: number) => dimensions[i]!.values.map((v) => v.code);
    expect(dimensions.filter((d) => d.required).map((d) => d.code)).toEqual([
      'Jahr',
      'Bevölkerungstyp',
    ]);
    // Without a match every value stays listed, with the newest period first.
    expect(codes(0)).toEqual(['2024', '2023']);
    expect(codes(1)).toEqual(['002225', '5582', '5586']);
  });

  it('answers "Population of Lausanne in 2024" the same way on Full and through Lite', async () => {
    const fetcher = statTab();
    const args = { table, selection: lausanne };
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    onTestFinished(() => timeout.mockRestore());
    const read = await call(await connect(fetcher, 'full'), 'swiss_fso_read_table', args);
    // Only the slow table query waits longer, and the POST never uses the edge cache.
    expect(timeout.mock.calls).toEqual([[6000], [25_000]]);
    expect(fetcher.mock.calls[0]![1]).toHaveProperty('cf');
    const [[, init]] = posts(fetcher) as [Parameters<typeof fetch>];
    expect(init).not.toHaveProperty('cf');
    expect(JSON.parse(String(init!.body))).toEqual({
      query: [
        { code: 'Jahr', selection: { filter: 'item', values: ['2023', '2024'] } },
        { code: geo, selection: { filter: 'item', values: ['5586'] } },
        { code: 'Bevölkerungstyp', selection: { filter: 'item', values: ['1'] } },
        { code: 'Geschlecht', selection: { filter: 'item', values: ['1', '2'] } },
      ],
      response: { format: 'json-stat2' },
    });
    expect(read.structuredContent).toMatchObject({
      source: page,
      attribution: expect.stringContaining('Federal Statistical Office'),
      freshness: 'published',
      data: { provider_source: 'FSO - Population and Households Statistics - © FSO' },
    });
    const { rows } = dataOf<{ rows: Row[] }>(read);
    const place = {
      'Canton (-) / District (>>) / Commune (......)': '......5586 Lausanne',
      'Population type': 'Permanent resident population',
    };
    // 144,873 in total, as in the demographic balance (px-x-0102020000_201).
    expect(rows.slice(2)).toEqual([
      { dimensions: { Year: '2024', ...place, Sex: 'Male' }, value: 70480 },
      { dimensions: { Year: '2024', ...place, Sex: 'Female' }, value: 74393 },
    ]);

    const lite = await call(await connect(fetcher), 'swiss_query_source', {
      source: 'bfs',
      operation: 'read_table',
      params: args,
    });
    expect(lite.structuredContent).toEqual(read.structuredContent);
  });

  it.each([
    [
      { Jahr: ['2024'], Bevölkerungstyp: ['1'], Gemeinde: ['5586'] },
      /Unknown dimension "Gemeinde"/,
    ],
    [{ Jahr: ['2024'], Bevölkerungstyp: ['1'], [geo]: ['Lausanne'] }, /values_matching/],
    [{ Jahr: ['2024'], [geo]: ['5586'] }, /required dimensions "Bevölkerungstyp"/],
    [
      {
        Jahr: ['2023', '2024'],
        [geo]: ['8100', 'VD', '002225', '5582', '5586'],
        Bevölkerungstyp: ['1', '2'],
        Geschlecht: ['-99999', '1', '2'],
        Alter: ['-99999', '0', '1'],
        'Staatsangehörigkeit (Kategorie)': ['-99999', '1', '2'],
      },
      /has 540 cells; the limit is 200/,
    ],
  ])(
    'rejects a selection outside the table metadata before querying: %j',
    async (selection, error) => {
      const fetcher = statTab();
      const client = await connect(fetcher, 'full');
      const result = await call(client, 'swiss_fso_read_table', { table, selection });
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toMatch(error);
      expect(posts(fetcher)).toHaveLength(0);
    },
  );

  it('labels array and map category indices identically', async () => {
    const { dimension } = recorded.answer;
    const sex = dimension.Geschlecht;
    const index = Object.entries(sex.category.index)
      .toSorted((a, b) => a[1] - b[1])
      .map(([code]) => code);
    const answer = {
      ...recorded.answer,
      dimension: {
        ...dimension,
        Geschlecht: { ...sex, category: { ...sex.category, index } },
      },
    };
    const [map, array] = await Promise.all([
      connect(statTab(), 'full'),
      connect(
        statTab(() => Response.json(answer)),
        'full',
      ),
    ]);
    const params = { table, selection: lausanne };
    const expected = dataOf<{ rows: Row[] }>(await call(map, 'swiss_fso_read_table', params));
    const actual = dataOf<{ rows: Row[] }>(await call(array, 'swiss_fso_read_table', params));
    expect(actual).toEqual(expected);
    expect(actual.rows.map(({ dimensions, value }) => [dimensions.Sex, value])).toEqual([
      ['Male', 69890],
      ['Female', 74270],
      ['Male', 70480],
      ['Female', 74393],
    ]);
  });

  it.each([
    {
      kind: 'per-cell map',
      status: { '0': '...', '1': 'p' },
      symbols: ['...', 'p', undefined, undefined],
    },
    {
      kind: 'per-cell array',
      status: ['...', 'p', '', ''],
      symbols: ['...', 'p', undefined, undefined],
    },
    { kind: 'one marker for the table', status: 'e', symbols: ['e', 'e', 'e', 'e'] },
  ])(
    'preserves the published markers for null and numeric cells: $kind',
    async ({ status, symbols }) => {
      const answer = {
        ...recorded.answer,
        value: [null, ...recorded.answer.value.slice(1)],
        status,
      };
      const client = await connect(
        statTab(() => Response.json(answer)),
        'full',
      );
      const read = await call(client, 'swiss_fso_read_table', { table, selection: lausanne });
      const { rows } = dataOf<{ rows: Row[] }>(read);
      expect(rows.map(({ symbol }) => symbol)).toEqual(symbols);
      expect(rows[0]?.value).toBeNull();
      expect(rows[1]?.value).toBe(74270);
      expect(rows[3]).toMatchObject({
        dimensions: expect.objectContaining({ Year: '2024', Sex: 'Female' }),
        value: 74393,
      });
    },
  );

  it('turns STAT-TAB failures into actionable errors', async () => {
    const timeout = Object.assign(new Error('timed out'), { name: 'TimeoutError' });
    const cases: [() => Response, RegExp][] = [
      [
        () => {
          throw timeout;
        },
        /still computing.*Repeat the same call/,
      ],
      [() => new Response('', { status: 429 }), /50 calls per 15 seconds/],
    ];
    const selection = { Jahr: ['2024'], [geo]: ['5586'], Bevölkerungstyp: ['1'] };
    for (const [answer, error] of cases) {
      const client = await connect(statTab(answer), 'full');
      const result = await call(client, 'swiss_fso_read_table', { table, selection });
      expect(result.content[0]?.text).toMatch(error);
    }
    const client = await connect(statTab(), 'full');
    const unknown = await call(client, 'swiss_fso_find_table', { table: 'px-x-0102010000_999' });
    expect(unknown.content[0]?.text).toMatch(/no table px-x-0102010000_999.*find_table/);
    const both = await call(client, 'swiss_fso_find_table', { query: 'population', table });
    expect(both.content[0]?.text).toMatch(/either query or table/);
    const wildcard = await call(client, 'swiss_fso_find_table', { query: '%' });
    expect(wildcard.isError).toBe(true);
  });
});
