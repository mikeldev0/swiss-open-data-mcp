import { parliamentExample } from '@/constants/examples';
import { z } from 'zod';
import { decodeEntities } from '@/lib/text';
import { InputError, ProviderHttpError, SourceUnavailableError } from '@/mcp/http';
import { resultLimit, term } from '@/mcp/schema';
import { operation } from '@/mcp/sources/operation';
import { checkRange, dateRange, pageOffset } from '@/mcp/sources/society-filters';

interface Business {
  ID: number;
  BusinessShortNumber: string;
  Title: string | null;
  BusinessTypeName: string;
  BusinessStatusText: string;
  SubmissionDate: string;
}

/** OData dates look like "/Date(1796688000000)/". */
const odataDate = (value: string) =>
  new Date(Number(/-?\d+/.exec(value)?.[0])).toISOString().slice(0, 10);

const pageTotal = z
  .union([z.number(), z.string().regex(/^\d+$/).transform(Number)])
  .pipe(z.int().nonnegative());
const numericId = z.number().int().min(1).max(2147483647).optional();
const searchParams = {
  query: term.optional(),
  language: z.enum(['DE', 'FR', 'IT']).default('DE'),
  limit: resultLimit,
  id: numericId,
  business_number: z
    .string()
    .regex(/^\d{2}\.\d{3,5}$/)
    .optional(),
  type_id: numericId,
  status_id: numericId,
  council_id: numericId,
  ...dateRange,
  offset: pageOffset,
};
type SearchParams = z.output<z.ZodObject<typeof searchParams>>;

function businessFilter(input: SearchParams): string {
  const { query, id, business_number, type_id, status_id, council_id, start, end } = input;
  checkRange(start, end);
  const filters: string[] = [];
  if (query) filters.push(`substringof('${query.replaceAll("'", "''")}',Title)`);
  if (id) filters.push(`ID eq ${id}`);
  if (business_number) filters.push(`BusinessShortNumber eq '${business_number}'`);
  if (type_id) filters.push(`BusinessType eq ${type_id}`);
  if (status_id) filters.push(`BusinessStatus eq ${status_id}`);
  if (council_id) filters.push(`SubmissionCouncil eq ${council_id}`);
  if (start) filters.push(`SubmissionDate ge datetime'${start}T00:00:00'`);
  if (end) filters.push(`SubmissionDate le datetime'${end}T23:59:59'`);
  if (!filters.length) throw new InputError('Specify a title, identifier, date or subject filter.');
  filters.push(`Language eq '${input.language}'`);
  return filters.join(' and ');
}

function businessSummary(business: Business, language: SearchParams['language']) {
  return {
    number: business.BusinessShortNumber,
    title: business.Title && decodeEntities(business.Title),
    type: business.BusinessTypeName,
    status: business.BusinessStatusText,
    submitted: odataDate(business.SubmissionDate),
    link: `https://www.parlament.ch/${language.toLowerCase()}/ratsbetrieb/suche-curia-vista/geschaeft?AffairId=${business.ID}`,
  };
}

export const searchBusiness = operation(
  {
    tool: 'swiss_parliament_search',
    example: parliamentExample,
    description: `Search Federal Parliament business (motions, questions, bills) by title or business number, for example ${parliamentExample.business_number}.`,
    coverage: 'Federal Parliament',
    freshness: 'published',
    citation:
      'https://www.parlament.ch/de/%C3%BCber-das-parlament/fakten-und-zahlen/open-data-web-services',
    attributionFor: () =>
      `Parlamentsdienste der Bundesversammlung, Bern. Downloaded at ${new Date().toISOString()} (UTC). Independent extract, not an official publication.`,
  },
  searchParams,
  async (api, input) => {
    const { d } = await api<{ d: Business[] | { results: Business[]; __count?: string | number } }>(
      'https://ws.parlament.ch/odata.svc/Business',
      {
        $filter: businessFilter(input),
        $skip: input.offset,
        $orderby: 'SubmissionDate desc',
        $top: input.limit,
        $inlinecount: 'allpages',
        $select: 'ID,BusinessShortNumber,Title,BusinessTypeName,BusinessStatusText,SubmissionDate',
        $format: 'json',
      },
    ).catch((error: unknown) => {
      if (error instanceof ProviderHttpError && error.status === 403)
        throw new SourceUnavailableError(
          'Parliament declined the request (HTTP 403). No search results verified. Retry later or check Curia Vista.',
          'https://www.parlament.ch/en/ratsbetrieb/curia-vista',
          'Provider',
        );
      throw error;
    });
    const businesses = Array.isArray(d) ? d : d.results;
    const business = businesses.map((item) => businessSummary(item, input.language));
    const total = pageTotal.safeParse(Array.isArray(d) ? undefined : d['__count']);
    return {
      total_matching_records: total.data ?? null,
      returned: business.length,
      business,
    };
  },
);
