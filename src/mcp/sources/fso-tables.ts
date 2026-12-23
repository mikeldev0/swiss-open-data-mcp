import {
  fsoCatalogueHost,
  statTabApiBase,
  statTabMaxCells,
  statTabOrigin,
} from '@/constants/providers';
import { z } from 'zod';
import {
  InputError,
  isProviderTimeout,
  ProviderHttpError,
  SourceUnavailableError,
  type Api,
} from '@/mcp/http';
import { resultLimit } from '@/mcp/schema';
import { operation } from '@/mcp/sources/operation';

/** One STAT-TAB cube in the FSO asset catalogue (DAM). */
interface CatalogueAsset {
  shop: { orderNr: string };
  bfs: { embargo?: string };
  description: {
    titles: { main: string };
    bibliography?: { period?: string };
    shortSummary?: { raw?: string };
    language?: string;
    discontinued?: boolean;
  };
  links: { rel: string; href: string }[];
}

interface Variable {
  code: string;
  text: string;
  values: string[];
  valueTexts: string[];
  time?: boolean;
  elimination?: boolean;
}

interface TableMetadata {
  title: string;
  variables: Variable[];
}

/** JSON-stat 2.0: one value per combination of the selected codes, the last dimension fastest. */
interface TableData {
  source?: string;
  id: string[];
  size: number[];
  dimension: Record<
    string,
    {
      label: string;
      category: { index: string[] | Record<string, number>; label?: Record<string, string> };
    }
  >;
  value: (number | null)[];
  /** Observation markers apply to numeric or missing values. */
  status?: string | string[] | Record<number, string>;
}

const catalogue = `https://${fsoCatalogueHost}/hub/api/dam/assets`;
const cubeArticleModel = 900033;
/** Keeps a labelled answer well inside the result limit. */
const maxDimensions = 12;
const valuesShown = 30;
const tablePattern = /^px-x-\d{10}_\d{3}$/;

const language = z.enum(['de', 'fr', 'it', 'en']).default('en');
const table = z
  .string()
  .regex(tablePattern, 'Expected a STAT-TAB table ID such as px-x-0102010000_101');
// Plain words only: the catalogue treats % and _ as wildcards.
const words = z
  .string()
  .trim()
  .min(2)
  .max(100)
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} '’().,/-]*$/u, 'Use plain words');

const tableUrl = (lang: string, id: string) => `${statTabApiBase}${lang}/${id}/${id}.px`;
const tablePage = (lang: string, id: string) =>
  `${statTabOrigin}/pxweb/${lang}/${id}/${id}/${id}.px`;
const unavailable = (message: string) =>
  new SourceUnavailableError(message, `${statTabOrigin}/pxweb/`, 'Provider');

/** The error to throw for a failed STAT-TAB call; `badRequest` explains a rejected table or query. */
function statTabError(error: unknown, badRequest: Error) {
  if (!(error instanceof ProviderHttpError)) return error;
  if (error.status === 429)
    return unavailable('STAT-TAB HTTP 429: its limit is 50 calls per 15 seconds. Retry shortly.');
  return error.status === 400 || error.status === 404 ? badRequest : error;
}

async function readMetadata(api: Api, id: string, lang: string) {
  try {
    return await api<TableMetadata>(tableUrl(lang, id));
  } catch (error) {
    throw statTabError(
      error,
      new InputError(
        `STAT-TAB has no table ${id} in language "${lang}". Check the ID with find_table, or try language "de".`,
      ),
    );
  }
}

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();

/** A filter that matches nothing in one dimension leaves its values listed, newest period first. */
function matching(variable: Variable, filter: string | undefined) {
  const values = variable.values.map((code, i) => ({
    code,
    label: variable.valueTexts[i] ?? code,
  }));
  if (variable.time && (values[0]?.label ?? '') < (values.at(-1)?.label ?? '')) values.reverse();
  const needle = fold(filter ?? '');
  const hits = values.filter(({ code, label }) => fold(`${code} ${label}`).includes(needle));
  return hits.length ? { values: hits, filtered: true } : { values, filtered: false };
}

/** Dimensions a read must select: PxWeb cannot sum them away. */
const required = (variable: Variable) => !variable.elimination && variable.values.length > 1;

function describeTable(id: string, lang: string, meta: TableMetadata, filter?: string) {
  return {
    table: id,
    title: meta.title,
    language: lang,
    dimensions: meta.variables.map((variable) => {
      const { values, filtered } = matching(variable, filter);
      return {
        code: variable.code,
        label: variable.text,
        required: required(variable),
        ...(variable.time ? { time: true } : {}),
        value_count: variable.values.length,
        ...(filter ? { matches_filter: filtered } : {}),
        values: values.slice(0, valuesShown),
        omitted_values: Math.max(0, values.length - valuesShown),
      };
    }),
    next_step: `Call read_table with a selection of value codes for every required dimension; at most ${statTabMaxCells} cells.`,
    source: tablePage(lang, id),
  };
}

async function searchTables(api: Api, query: string, lang: string, limit: number) {
  const { total, data } = await api<{ total: number; data: CatalogueAsset[] }>(catalogue, {
    articleModel: cubeArticleModel,
    language: lang,
    extendedSearch: query,
    // Over-fetch: a few catalogue cubes are retired from STAT-TAB.
    limit: Math.min(limit * 2, 20),
  });
  const tables = data
    .filter(
      ({ shop, links }) =>
        tablePattern.test(shop.orderNr) &&
        links.some(
          ({ rel, href }) => rel === 'related' && href.startsWith(`${statTabOrigin}/pxweb/`),
        ),
    )
    .slice(0, limit)
    .map(({ shop, bfs, description }) => ({
      table: shop.orderNr,
      title: description.titles.main,
      summary: description.shortSummary?.raw?.slice(0, 300),
      period: description.bibliography?.period,
      published: bfs.embargo,
      languages: description.language?.toLowerCase().split('/'),
      discontinued: description.discontinued ?? false,
      source: tablePage(lang, shop.orderNr),
    }));
  return {
    query,
    language: lang,
    catalogue_matches: total,
    tables,
    next_step: tables.length
      ? 'Call find_table with a table ID, and values_matching for a place, to list its dimensions.'
      : 'Search the topic only, such as "population commune"; places and years are values inside a table.',
  };
}

type Selection = Record<string, string[]>;

function resolveDimension(meta: TableMetadata, name: string) {
  const wanted = name.toLocaleLowerCase();
  const variable = meta.variables.find(
    ({ code, text }) => code === name || text.toLocaleLowerCase() === wanted,
  );
  if (!variable)
    throw new InputError(
      `Unknown dimension "${name}". Dimensions: ${meta.variables.map(({ code }) => `"${code}"`).join(', ')}.`,
    );
  return variable;
}

function checkValues(variable: Variable, codes: string[]) {
  const unknown = codes.filter((code) => !variable.values.includes(code));
  if (unknown.length)
    throw new InputError(
      `Unknown value code ${unknown.map((code) => `"${code}"`).join(', ')} for dimension "${variable.code}". Use find_table with values_matching to look up codes.`,
    );
  return [...new Set(codes)];
}

/** Validates every code against the table metadata, so only listed values reach STAT-TAB. */
function buildQuery(meta: TableMetadata, selection: Selection) {
  const chosen = new Map<Variable, string[]>();
  for (const [name, codes] of Object.entries(selection)) {
    const variable = resolveDimension(meta, name);
    if (chosen.has(variable))
      throw new InputError(`Dimension "${variable.code}" is selected twice.`);
    chosen.set(variable, checkValues(variable, codes));
  }
  const missing = meta.variables.filter((v) => required(v) && !chosen.has(v));
  if (missing.length)
    throw new InputError(
      `Select values for the required dimensions ${missing.map(({ code }) => `"${code}"`).join(', ')}.`,
    );
  const cells = [...chosen.values()].reduce((product, codes) => product * codes.length, 1);
  if (cells > statTabMaxCells)
    throw new InputError(
      `The selection has ${cells} cells; the limit is ${statTabMaxCells}. Select fewer values.`,
    );
  return [...chosen].map(([variable, values]) => ({
    code: variable.code,
    selection: { filter: 'item', values },
  }));
}

/** Labels come from the answer itself, never from metadata that may be cached. */
function labelRows({ id, size, dimension, value, status }: TableData) {
  const axes = id.map((code) => {
    const { label, category } = dimension[code]!;
    const { index } = category;
    const codes = Array.isArray(index)
      ? index
      : Object.keys(index).toSorted((a, b) => index[a]! - index[b]!);
    return { label, values: codes.map((item) => category.label?.[item] ?? item) };
  });
  const cells = axes.reduce((product, { values }) => product * values.length, 1);
  if (cells !== value.length || axes.some(({ values }, i) => values.length !== size[i]))
    throw new Error('Unexpected STAT-TAB answer');
  return value.map((cell, position) => {
    let rest = position;
    const labels = axes.toReversed().map(({ label, values }) => {
      const item = values[rest % values.length];
      rest = Math.floor(rest / values.length);
      return [label, item] as const;
    });
    const symbol = typeof status === 'string' ? status : status?.[position];
    return {
      dimensions: Object.fromEntries(labels.toReversed()),
      value: cell,
      ...(symbol || cell === null ? { symbol: symbol ?? '' } : {}),
    };
  });
}

async function readTable(api: Api, id: string, lang: string, selection: Selection) {
  const meta = await readMetadata(api, id, lang);
  const query = buildQuery(meta, selection);
  let answer: TableData;
  try {
    answer = await api.postJson<TableData>(tableUrl(lang, id), {
      query,
      response: { format: 'json-stat2' },
    });
  } catch (error) {
    if (isProviderTimeout(error))
      throw unavailable(
        'STAT-TAB is still computing this uncached query. Repeat the same call in about 30 seconds; finished queries are cached.',
      );
    throw statTabError(error, unavailable('STAT-TAB rejected this selection.'));
  }
  return {
    table: id,
    title: meta.title,
    language: lang,
    rows: labelRows(answer),
    provider_source: answer.source,
    source: tablePage(lang, id),
  };
}

const statTab = {
  coverage: 'Switzerland, cantons, districts and communes as published per table',
  freshness: 'published',
  attribution:
    'Federal Statistical Office (FSO), STAT-TAB. Open use; the source must be cited (OGD terms OPEN-BY).',
} as const;

export const fsoTables = {
  find_table: operation(
    {
      tool: 'swiss_fso_find_table',
      example: { query: 'population commune', language: 'en', limit: 3 },
      description:
        'Find FSO STAT-TAB statistics tables by topic words (no places or years), or list one table’s dimensions and value codes for read_table.',
      ...statTab,
      citationFor: ({ table: id, language: lang }) =>
        id ? tablePage(lang, id) : `${statTabOrigin}/pxweb/${lang}/`,
    },
    {
      query: words.optional(),
      table: table.optional(),
      values_matching: words.optional(),
      language,
      limit: resultLimit,
    },
    async (api, { query, table: id, values_matching, language: lang, limit }) => {
      if (!!query === !!id) throw new InputError('Pass either query or table.');
      if (id) return describeTable(id, lang, await readMetadata(api, id, lang), values_matching);
      if (values_matching) throw new InputError('values_matching needs a table.');
      return searchTables(api, query ?? '', lang, limit);
    },
  ),
  read_table: operation(
    {
      tool: 'swiss_fso_read_table',
      example: {
        table: 'px-x-0102020000_201',
        language: 'en',
        selection: {
          Jahr: ['2024'],
          'Kanton (-) / Bezirk (>>) / Gemeinde (......)': ['0'],
          'Demografische Komponente': ['16'],
        },
      },
      description: `Read labelled values from one FSO STAT-TAB table for dimension value codes from find_table, up to ${statTabMaxCells} cells.`,
      ...statTab,
      citationFor: ({ table: id, language: lang }) => tablePage(lang, id),
    },
    {
      table,
      selection: z
        .record(
          z.string().min(1).max(200),
          z.array(z.string().min(1).max(40)).min(1).max(statTabMaxCells),
        )
        .refine(
          (value) => Object.keys(value).length <= maxDimensions,
          `Select at most ${maxDimensions} dimensions`,
        ),
      language,
    },
    (api, { table: id, selection, language: lang }) => readTable(api, id, lang, selection),
  ),
};
