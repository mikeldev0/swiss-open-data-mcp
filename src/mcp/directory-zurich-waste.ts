import { z } from 'zod';
import { InputError, ProviderHttpError, SourceUnavailableError, type Api } from '@/mcp/http';
import { isoDate, resultLimit } from '@/mcp/schema';
import type { Action } from '@/mcp/sources';
import { operation } from '@/mcp/sources/operation';
import { pageOffset } from '@/mcp/sources/society-filters';
import { todayInZurich } from '@/mcp/sources/swiss-date';

const calendarType = z.enum(['waste', 'paper', 'cardboard', 'organic']);
type Calendar = z.infer<typeof calendarType>;
const calendars: Record<Calendar, string> = {
  waste: 'kehricht',
  paper: 'papier',
  cardboard: 'karton',
  organic: 'bioabfall',
};
const slug = (kind: Calendar) => `entsorgungskalender_${calendars[kind]}`;
const dataset = (kind: Calendar) => `https://data.stadt-zuerich.ch/dataset/${slug(kind)}`;

function collectionDays(csv: string, zip: string, year: string) {
  const [header, ...lines] = csv
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n/);
  if (header !== '"PLZ","Abholdatum"' || lines.length === 0)
    throw new Error('Unrecognised City of Zürich calendar');
  const days = new Set<string>();
  for (const line of lines) {
    // All four official two-column files use a numeric PLZ and a quoted ISO date.
    const [, postcode, date] = /^(\d{4}),"(\d{4}-\d{2}-\d{2})"$/.exec(line) ?? [];
    if (!date || date.slice(0, 4) !== year || !isoDate.safeParse(date).success)
      throw new Error('Invalid City of Zürich collection date');
    if (postcode === zip) days.add(date);
  }
  return [...days].toSorted();
}

async function calendarDays(api: Api, kind: Calendar, year: string, zip: string) {
  const source = dataset(kind);
  try {
    const file = await api(`${source}/download/${slug(kind)}_${year}.csv`, {}, 'text');
    return collectionDays(file, zip, year);
  } catch (error) {
    const message =
      error instanceof ProviderHttpError && error.status === 404
        ? 'No verified City of Zürich calendar is available for that year.'
        : 'The published City of Zürich calendar could not be read.';
    throw new SourceUnavailableError(message, source);
  }
}

/** Directory clients use only the City of Zürich calendar, not the broader OpenERZ feed. */
export const directoryZurichWaste: { title: string; action: Action } = {
  title: 'Find published Zürich waste collections',
  action: {
    ...operation(
      {
        tool: 'swiss_zurich_waste_calendar',
        description:
          'Find scheduled household waste, paper, cardboard or organic collections for one City of Zürich postcode and waste type. Dates must fall in one calendar year.',
        coverage: 'City of Zürich, postcodes in the selected household waste calendar only',
        freshness: 'published',
        citationFor: ({ waste_type }) => dataset(waste_type),
        attribution:
          'City of Zürich, Entsorgung + Recycling Zürich (ERZ), published waste collection calendar (CC0: https://creativecommons.org/publicdomain/zero/1.0/).',
      },
      {
        zip: z
          .string()
          .regex(/^\d{4}$/)
          .describe('Four-digit City of Zürich postcode exactly as published'),
        waste_type: calendarType.describe('Choose one of waste, paper, cardboard or organic'),
        start: isoDate.optional().describe('Inclusive Swiss date; defaults to today in Zürich'),
        end: isoDate
          .optional()
          .describe('Inclusive Swiss date in the same year; defaults to December 31'),
        offset: pageOffset,
        limit: resultLimit,
      },
      async (api, { zip, waste_type, start, end, offset = 0, limit }) => {
        const first = start ?? todayInZurich();
        const year = first.slice(0, 4);
        const last = end ?? `${year}-12-31`;
        if (last < first || last.slice(0, 4) !== year)
          throw new InputError('Use an ordered date range inside one Swiss calendar year.');

        const days = await calendarDays(api, waste_type, year, zip);
        if (!days.length)
          throw new InputError(
            `The selected calendar has no published entries for that postcode. Check ${dataset(waste_type)}`,
          );

        const matching = days.filter((date) => date >= first && date <= last);
        const collections = matching
          .slice(offset, offset + limit)
          .map((date) => ({ date, waste: waste_type }));
        return {
          total_matching_records: matching.length,
          returned: collections.length,
          collections,
        };
      },
    ),
    source: 'zurich',
    operation: 'waste_calendar',
  },
};
