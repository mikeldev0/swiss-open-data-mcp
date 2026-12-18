import { z } from 'zod';
import { InputError, ProviderHttpError } from '@/mcp/http';
import { isoDate, resultLimit, term } from '@/mcp/schema';
import { operation, type SourceOperations } from '@/mcp/sources/operation';
import { todayInZurich } from '@/mcp/sources/swiss-date';

const fso = 'https://www.agvchapp.bfs.admin.ch/api/communes/snapshot';
const sed = 'https://eida.ethz.ch/fdsnws/event/1/query';

const day = 86_400_000;
const utcToday = () => new Date().toISOString().slice(0, 10);
const swissDate = (date: string) => date.split('-').toReversed().join('-');
const normalize = (name: string) =>
  name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

interface CommuneRow {
  id: string;
  bfs: string;
  level: string;
  parent: string;
  name: string;
  shortName: string;
}

const registerDay = (value?: string) => {
  const [dd, month, year] = value?.split('.') ?? [];
  return dd && month && year ? `${year}-${month}-${dd}` : undefined;
};

const validOn = (validFrom: string | undefined, validTo: string | undefined, date: string) => {
  const from = registerDay(validFrom);
  const to = registerDay(validTo);
  return (!from || from <= date) && (!to || to >= date);
};

function communeRows(csv: string, date: string): CommuneRow[] {
  return csv
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .flatMap((line) => {
      const [id, bfs, validFrom, validTo, level, parent, name, shortName] = line.split(',');
      // HistoricalCode repeats across eras; only rows valid on the date may resolve parents.
      const valid = validOn(validFrom, validTo, date);
      return valid && id && bfs && level && name
        ? [{ id, bfs, level, parent: parent ?? '', name, shortName: shortName ?? '' }]
        : [];
    });
}

function cantonOf(row: CommuneRow, index: Map<string, CommuneRow[]>) {
  // HistoricalCode repeats across levels; a commune's parent is a district or canton.
  const parent = index.get(row.parent)?.find((candidate) => candidate.level !== '3');
  if (parent?.level === '1') return parent;
  return index.get(parent?.parent ?? '')?.find((candidate) => candidate.level === '1');
}

function searchCommunes(
  rows: CommuneRow[],
  filter: {
    query?: string | undefined;
    bfs_code?: string | undefined;
    canton?: string | undefined;
    limit: number;
  },
) {
  const index = new Map<string, CommuneRow[]>();
  for (const row of rows) index.set(row.id, [...(index.get(row.id) ?? []), row]);
  const name = normalize(filter.query ?? '');
  const bfsCode = filter.bfs_code?.padStart(4, '0');
  const matching = rows
    .filter(
      (row) => row.level === '3' && (bfsCode === undefined || row.bfs.padStart(4, '0') === bfsCode),
    )
    .map((row) => ({ row, canton: cantonOf(row, index) }))
    .filter(
      ({ row, canton }) =>
        normalize(row.name).includes(name) &&
        (!filter.canton || canton?.shortName === filter.canton),
    );
  const municipalities = matching.slice(0, filter.limit).map(({ row, canton }) => ({
    name: row.name,
    bfs_code: row.bfs,
    canton: canton?.shortName,
    canton_name: canton?.name,
  }));
  return { total: matching.length, municipalities };
}

function numeric(value?: string) {
  if (!value?.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function eventRows(report: string) {
  return report
    .trim()
    .split(/\r?\n/)
    .flatMap((line) => {
      if (line.startsWith('#')) return [];
      const [id, time, lat, lon, depth, , , , , magType, mag, , location, eventType] =
        line.split('|');
      const magnitude = numeric(mag);
      if (!id || !time || magnitude === null || !Number.isFinite(Date.parse(time))) return [];
      return [
        {
          id,
          time_utc: time.endsWith('Z') ? time : time + 'Z',
          latitude: numeric(lat),
          longitude: numeric(lon),
          depth_km: numeric(depth),
          magnitude,
          magnitude_type: magType,
          location,
          event_type: eventType?.trim() || null,
        },
      ];
    });
}

const cantons = [
  'AG',
  'AI',
  'AR',
  'BE',
  'BL',
  'BS',
  'FR',
  'GE',
  'GL',
  'GR',
  'JU',
  'LU',
  'NE',
  'NW',
  'OW',
  'SG',
  'SH',
  'SO',
  'SZ',
  'TG',
  'TI',
  'UR',
  'VD',
  'VS',
  'ZG',
  'ZH',
] as const;

const seismicBounds = z
  .tuple([
    z.number().min(4).max(12),
    z.number().min(44).max(50),
    z.number().min(4).max(12),
    z.number().min(44).max(50),
  ])
  .refine(
    ([west, south, east, north]) => west < east && south < north,
    'Use an ordered bounding box',
  )
  .describe('West, south, east, north in WGS84; Switzerland and neighbouring regions.');

function seismicRectangle(bounds?: z.output<typeof seismicBounds>) {
  if (!bounds) return {};
  const [minlongitude, minlatitude, maxlongitude, maxlatitude] = bounds;
  return { minlongitude, minlatitude, maxlongitude, maxlatitude };
}

export const publicRegisters: Record<string, SourceOperations> = {
  municipalities: {
    search: operation(
      {
        tool: 'swiss_municipality_lookup',
        description:
          'Find official Swiss municipality names and FSO codes by name, code, canton or date.',
        coverage: 'Swiss Federal Statistical Office municipality register',
        freshness: 'published',
        citation:
          'https://opendata.swiss/en/dataset/historisiertes-gemeindeverzeichnis-der-schweiz',
        attribution:
          'Federal Statistical Office (FSO), Swiss official commune’s historicized list.',
      },
      {
        query: term.optional(),
        bfs_code: z
          .string()
          .regex(/^\d{1,4}$/)
          .optional(),
        canton: z.enum(cantons).optional(),
        date: isoDate.optional(),
        limit: resultLimit,
      },
      async (api, { date: requestedDate, ...filter }) => {
        if (!filter.query && !filter.bfs_code && !filter.canton) {
          throw new InputError('Enter a municipality name, FSO code or canton.');
        }
        const today = todayInZurich();
        const date = requestedDate ?? today;
        if (date > today) throw new InputError('Use today or a past date.');
        const csv = await api(fso, { date: swissDate(date) }, 'text');
        if (!csv.trimStart().startsWith('HistoricalCode,BfsCode,')) {
          throw new Error('Unrecognized municipality register response');
        }
        const { total, municipalities } = searchCommunes(communeRows(csv, date), filter);
        return {
          as_of: date,
          total_matching_records: total,
          returned: municipalities.length,
          municipalities,
        };
      },
    ),
  },
  earthquakes: {
    events: operation(
      {
        tool: 'swiss_seismic_events',
        description:
          'Find recorded seismic events in Switzerland and nearby areas, by dates and minimum magnitude.',
        coverage: 'Swiss Seismological Service catalogue; Switzerland and neighbouring regions',
        freshness: 'published',
        citation:
          'https://www.seismo.ethz.ch/en/knowledge/earthquake-data-and-analysis-tools/fdsn-web-services/',
      },
      {
        from_date: isoDate.optional(),
        to_date: isoDate.optional(),
        min_magnitude: z.number().min(0).max(10).default(2),
        bounds: seismicBounds.optional(),
        limit: resultLimit,
      },
      async (api, { from_date, to_date = utcToday(), min_magnitude, bounds, limit }) => {
        const end = Date.parse(to_date);
        const start = from_date ?? new Date(end - 29 * day).toISOString().slice(0, 10);
        const duration = (end - Date.parse(start)) / day;
        if (duration < 0 || duration > 366 || to_date > utcToday()) {
          throw new InputError(
            'Use an ordered UTC date range of at most 367 days, ending today or earlier.',
          );
        }
        try {
          const report = await api(
            sed,
            {
              starttime: start,
              endtime: new Date(end + day - 1).toISOString(),
              minmagnitude: min_magnitude,
              ...seismicRectangle(bounds),
              orderby: 'time',
              format: 'text',
              nodata: 404,
              limit,
            },
            'text',
          );
          if (!report.trimStart().startsWith('#EventID|'))
            throw new Error('Unrecognized seismic catalogue response');
          return eventRows(report).slice(0, limit);
        } catch (error) {
          if (error instanceof ProviderHttpError && error.status === 404) return [];
          throw error;
        }
      },
    ),
  },
};
