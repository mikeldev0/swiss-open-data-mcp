import { fedlexOrigin, fedlexSparqlFormat, fedlexSparqlUrl } from '@/constants/providers';
import { z } from 'zod';
import { isoDate, resultLimit } from '@/mcp/schema';
import { fsoTables } from '@/mcp/sources/fso-tables';
import { operation, type SourceOperations } from '@/mcp/sources/operation';

interface SparqlRows<K extends string> {
  results: { bindings: Record<K, { value: string }>[] };
}

const elcom = 'https://energy.ld.admin.ch/elcom/electricityprice';
const financing = 'https://disseminate.stats.swiss/rest/data/CH1.COU,DF_COU_HEALTH_FINANCING,1.0.0';
const lawLanguage = z.enum(['de', 'fr', 'it', 'rm', 'en']).default('de');
const srPattern = /^\d{1,4}(?:\.\d{1,7}){0,6}$/;
const eliPattern =
  /^(?:https:\/\/fedlex\.data\.admin\.ch\/)?eli\/cc\/\d{1,4}\/[0-9]{1,6}(?:_[0-9]{1,6}){0,3}$/;
const funding = { total: '_T', confederation: 'Q_1', cantons: 'Q_2', communes: 'Q_3' } as const;

export const officialData = {
  fedlex: {
    act: operation(
      {
        tool: 'swiss_federal_act_lookup',
        description:
          'Find official federal act titles by exact SR number or ELI path, including historical matches; not a legal status check.',
        coverage: 'Swiss federal legislation',
        freshness: 'published',
      },
      {
        identifier: z
          .string()
          .max(80)
          .refine(
            (value) => srPattern.test(value) || eliPattern.test(value),
            'Expected an SR number, ELI path or Fedlex ELI URL',
          ),
        language: lawLanguage,
      },
      async (api, { identifier, language }) => {
        const match = eliPattern.test(identifier)
          ? `VALUES ?act { <${new URL(identifier, fedlexOrigin).href}> }`
          : `?act j:historicalLegalId "${identifier}".`;
        const query = `PREFIX j: <http://data.legilux.public.lu/resource/ontology/jolux#>
          SELECT DISTINCT ?act ?sr ?title ?date WHERE { ${match}
            ?act j:historicalLegalId ?sr; j:isRealizedBy ?expression; j:dateDocument ?date .
            FILTER(STRENDS(STR(?expression),"/${language}")) ?expression j:title ?title .
          } ORDER BY DESC(?date) ?act LIMIT 20`;
        const { results } = await api<SparqlRows<'act' | 'sr' | 'title' | 'date'>>(
          fedlexSparqlUrl,
          { query, format: fedlexSparqlFormat },
        );
        return results.bindings.map(({ act, sr, title, date }) => ({
          eli: act.value,
          sr: sr.value,
          title: title.value,
          document_date: date.value,
          language,
          source: `${act.value}/${language}`,
        }));
      },
    ),
    versions: operation(
      {
        tool: 'swiss_federal_act_versions',
        description:
          'List dated Fedlex consolidations for an exact ELI, optionally up to a date; dates denote applicability, not proof of current force.',
        coverage: 'Swiss federal legislation',
        freshness: 'published',
      },
      {
        eli: z.string().max(80).regex(eliPattern),
        through: isoDate.optional(),
        limit: resultLimit,
      },
      async (api, { eli, through, limit }) => {
        const constraint = through
          ? `FILTER(?date <= "${through}"^^<http://www.w3.org/2001/XMLSchema#date>)`
          : '';
        const query = `PREFIX j: <http://data.legilux.public.lu/resource/ontology/jolux#>
          SELECT DISTINCT ?version ?date WHERE { ?version j:isMemberOf <${new URL(eli, fedlexOrigin).href}>; j:dateApplicability ?date . ${constraint} }
          ORDER BY DESC(?date) ?version LIMIT ${limit}`;
        const { results } = await api<SparqlRows<'version' | 'date'>>(fedlexSparqlUrl, {
          query,
          format: fedlexSparqlFormat,
        });
        return results.bindings.map(({ version, date }) => ({
          source: version.value,
          applicable_from: date.value,
        }));
      },
    ),
  },
  elcom: {
    household: operation(
      {
        tool: 'swiss_household_electricity_tariff',
        description:
          'Published ElCom standard-product household tariffs by municipality, tariff year and H1–H8 category, not spot prices.',
        coverage: 'Switzerland, reporting distribution operators',
        freshness: 'published',
      },
      {
        municipality_id: z.number().int().min(1).max(9999),
        year: z.number().int().min(2009).max(2099),
        category: z.enum(['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7', 'H8']),
      },
      async (api, { municipality_id, year, category }) => {
        const query = `PREFIX d: <${elcom}/dimension/> SELECT DISTINCT ?operator ?total WHERE {
          GRAPH <https://lindas.admin.ch/elcom/electricityprice> { ?s d:municipality <https://ld.admin.ch/municipality/${municipality_id}>;
          d:period "${year}"^^<http://www.w3.org/2001/XMLSchema#gYear>; d:category <${elcom}/category/${category}>;
          d:product <${elcom}/product/standard>; d:operator ?operator; d:total ?total . }
        } ORDER BY ?operator LIMIT 50`;
        const { results } = await api<SparqlRows<'operator' | 'total'>>(
          'https://lindas.admin.ch/query',
          { query, format: 'json' },
        );
        return {
          municipality_id,
          year,
          category,
          product: 'standard',
          unit: 'Rp./kWh',
          tariffs: results.bindings.map(({ operator, total }) => ({
            operator: operator.value,
            total: total.value,
          })),
          source: `https://lindas.admin.ch/query?${new URLSearchParams({ query, format: 'json' })}`,
        };
      },
    ),
  },
  bfs: {
    health_financing: operation(
      {
        tool: 'swiss_health_financing',
        description:
          'Annual FSO public health-care financing by funding source; omit year to inspect available filters and units.',
        coverage: 'Switzerland, state financing scheme',
        freshness: 'published',
        citation: 'https://opendata.swiss/en/dataset/finanzierung-des-gesundheitswesens1',
        attribution:
          'Federal Statistical Office (FSO), Financing of health care (DF_COU_HEALTH_FINANCING).',
      },
      {
        year: z.number().int().min(1900).max(2099).optional(),
        funding_source: z.enum(['total', 'confederation', 'cantons', 'communes']).default('total'),
      },
      async (api, { year, funding_source }) => {
        if (year === undefined)
          return {
            table: 'DF_COU_HEALTH_FINANCING',
            version: '1.0.0',
            scheme: 'State',
            funding_sources: Object.keys(funding),
            period: 'annual',
            unit: 'CHF with published base-10 multiplier',
            documentation:
              'https://disseminate.stats.swiss/rest/dataflow/CH1.COU/DF_COU_HEALTH_FINANCING/1.0.0',
          };
        const base = `${financing}/${funding[funding_source]}.F_1.CHF.A`;
        const params = { startPeriod: year, endPeriod: year, format: 'csv' };
        const csv = await api(base, params, 'text');
        const [header, ...lines] = csv.trim().split(/\r?\n/);
        const columns = header?.split(',') ?? [];
        // Request the code-only SDMX CSV: this bounded series has no free-text fields.
        if (
          !['Q', 'F', 'UNIT', 'FREQ', 'TIME_PERIOD', 'OBS_VALUE', 'MULT', 'OBS_STATUS'].every((k) =>
            columns.includes(k),
          )
        )
          throw new Error('Unrecognised FSO series');
        const observations = lines.map((line) => {
          const cells = line.split(',');
          const field = (k: string) => cells[columns.indexOf(k)] ?? '';
          if (
            field('Q') !== funding[funding_source] ||
            field('F') !== 'F_1' ||
            field('UNIT') !== 'CHF' ||
            field('FREQ') !== 'A' ||
            field('TIME_PERIOD') !== String(year)
          )
            throw new Error('Unexpected FSO series');
          const observed = field('OBS_VALUE'),
            mult = field('MULT');
          if (!/^-?\d+$/.test(mult) || (observed !== '' && !Number.isFinite(Number(observed))))
            throw new Error('Invalid FSO observation');
          return {
            value: observed === '' ? null : Number(observed),
            unit: 'CHF',
            power_of_ten: Number(mult),
            status: field('OBS_STATUS'),
          };
        });
        return {
          year,
          funding_source,
          scheme: 'State',
          observations,
          source: `${base}?startPeriod=${year}&endPeriod=${year}&format=csv`,
        };
      },
    ),
    ...fsoTables,
  },
} satisfies Record<string, SourceOperations>;
