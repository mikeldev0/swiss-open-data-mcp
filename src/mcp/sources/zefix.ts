import { companyExample } from '@/constants/examples';
import { z } from 'zod';
import { DataNotice } from '@/mcp/result';
import { operation } from '@/mcp/sources/operation';
import { resultLimit } from '@/mcp/schema';

const endpoint = 'https://ld.admin.ch/query';
const source = 'https://opendata.swiss/en/dataset/zefix-zentraler-firmenindex';
const uidPattern = /^CHE(?:\d{9}|-\d{3}\.\d{3}\.\d{3})$/i;
const queryTerm = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .refine(
    (text) => !/\p{Cc}/u.test(text) && (!/^CHE[.\s\d-]+$/i.test(text) || uidPattern.test(text)),
    'Use an exact legal name or a UID such as CHE-102.753.938.',
  );
interface Binding {
  value: string;
}
interface Company {
  company: Binding;
  name: Binding;
  uid: Binding;
  seat?: Binding;
  canton?: Binding;
}

function lookupQuery(term: string, limit: number) {
  // Indexed RDF term matching, never a regex scan of the national register.
  const match = uidPattern.test(term)
    ? 'VALUES ?uid { ' + JSON.stringify(term.toUpperCase().replace(/[-.]/g, '')) + ' }'
    : 'VALUES ?name { ' + JSON.stringify(term) + ' }';
  return `PREFIX s: <http://schema.org/> PREFIX a: <https://schema.ld.admin.ch/>
SELECT DISTINCT ?company ?name ?uid ?seat ?canton WHERE {
  ${match}
  ?company a a:ZefixOrganisation; s:legalName ?name; s:identifier [s:name "CompanyUID"; s:value ?uid].
  OPTIONAL { ?company a:municipality ?m. ?m s:name ?seat.
    OPTIONAL { ?c s:containsPlace ?m; s:alternateName ?canton.
      FILTER(STRSTARTS(STR(?c),"https://ld.admin.ch/canton/")) } }
} LIMIT ${limit}`;
}

class NoCompanyMatch extends DataNotice<[]> {
  readonly hint =
    'No exact match. Retry with the full registered name, including capitalization and legal form (e.g. Swisscom AG), or its CHE UID. Verify the name or UID at https://www.zefix.admin.ch/.';
}

export const zefix = {
  search: operation(
    {
      tool: 'swiss_company_lookup',
      example: companyExample,
      description:
        'Find active entities by exact case-sensitive legal name or CHE UID; matches are not certificates and a miss does not prove nonexistence.',
      coverage: 'Swiss Federal Commercial Registry Office (Zefix/LINDAS)',
      freshness: 'published',
      citation: source,
    },
    { query: queryTerm, limit: resultLimit },
    async (api, { query, limit }) => {
      const { results } = await api<{ results: { bindings: Company[] } }>(endpoint, {
        query: lookupQuery(query, limit),
        format: 'application/sparql-results+json',
      });
      if (!results.bindings.length) return new NoCompanyMatch([]);
      return results.bindings.map(({ company, name, uid, seat, canton }) => ({
        name: name.value,
        uid: uid.value,
        seat: seat?.value,
        canton: canton?.value,
        source: /^https:\/\/register\.ld\.admin\.ch\/zefix\/company\/\d+$/.test(company.value)
          ? company.value
          : source,
      }));
    },
  ),
};
