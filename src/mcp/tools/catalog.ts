import { catalogSearchTool, datasetRecordsTool } from '@/mcp/names';
import { z } from 'zod';
import { InputError, type Api, type Params } from '@/mcp/http';
import type { JsonValue } from '@/lib/json';
import { result } from '@/mcp/result';
import type { Registry } from '@/mcp/server';
import { datasetId, resultLimit, term } from '@/mcp/schema';
import { datastoreBase, readZurichDataset } from '@/mcp/tools/catalog-ckan';
import { recordOptions, recordParams, type Field } from '@/mcp/tools/catalog-query';
import {
  exportLink,
  groupTotal,
  needsSchema,
  summaryOptions,
  summaryParams,
} from '@/mcp/tools/catalog-summary';

const offsetParam = z.number().int().min(0).max(9990).optional();
const recordLimit = z.number().int().min(1).max(50).default(5);
const facet = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[\p{L}\p{N} _.-]+$/u);

/** Opendatasoft portals: catalogue search and record reads. */
const ods = {
  basel: 'https://data.bs.ch',
  'st-gallen': 'https://daten.stadt.sg.ch',
  sbb: 'https://data.sbb.ch',
  'basel-landschaft': 'https://data.bl.ch',
  thurgau: 'https://data.tg.ch',
};
/** CKAN portals: catalogue search; Zürich also serves dataset details and DataStore rows. */
const ckan = {
  swiss: 'https://opendata.swiss',
  zurich: datastoreBase,
};
type OdsPortal = keyof typeof ods;
type CkanPortal = keyof typeof ckan;
const odsPortals = Object.keys(ods) as [OdsPortal, ...OdsPortal[]];
const ckanPortals = Object.keys(ckan) as [CkanPortal, ...CkanPortal[]];
const isCkan = (portal: string): portal is CkanPortal => portal in ckan;

// CKAN portals publish either a plain title or a dictionary of translations.
type CkanTitle = string | Record<string, string> | null;
interface CkanSearch {
  success: boolean;
  result: {
    count?: number;
    results: { name: string; title?: CkanTitle; organization?: { title?: CkanTitle } }[];
  };
}
interface OdsSearch {
  total_count?: number;
  results: {
    dataset_id: string;
    has_records: boolean;
    metas?: { default?: { title?: string; license?: string } };
  }[];
}

interface OdsGroups {
  results: JsonValue[];
}

/** Resolve a provider ID under its own portal. Absent IDs/dot segments are not dataset links. */
function odsDatasetLink(base: string, id: string): string | undefined {
  if (!id || id === '.' || id === '..') return undefined;
  return `${base}/explore/dataset/${encodeURIComponent(id)}/`;
}

interface OdsRecordsQuery extends Params {
  limit: number;
  offset: number | undefined;
  group_by?: string | undefined;
}

async function odsRecords(api: Api, endpoint: string, query: OdsRecordsQuery) {
  const url = `${endpoint}/records`;
  if (!query.group_by) return api(url, query);
  return groupTotal(await api<OdsGroups>(url, query), query.limit, query.offset);
}

function matching<T>(total: number | undefined, datasets: T[]) {
  return { total_matching_records: total ?? null, returned: datasets.length, datasets };
}

export function registerCatalog({ tool, api }: Registry): void {
  tool(
    catalogSearchTool,
    'Search open data catalogues: national (opendata.swiss), city of Zürich, Basel, St. Gallen, Basel-Landschaft, Thurgau or SBB.',
    {
      portal: z.enum([...ckanPortals, ...odsPortals]).default('swiss'),
      query: term,
      limit: resultLimit,
      offset: offsetParam,
      organization: facet.optional().describe('CKAN organization slug'),
      tag: facet.optional().describe('CKAN tag'),
      publisher: facet.optional().describe('Opendatasoft exact publisher'),
    },
    async ({ portal, query, limit, offset, organization, tag, publisher }) => {
      if (isCkan(portal)) {
        if (publisher) throw new InputError('Publisher is only available on Opendatasoft');
        const base = ckan[portal];
        const x = await api<CkanSearch>(`${base}/api/3/action/package_search`, {
          q: query
            .split(/\s+/)
            .map((w) => JSON.stringify(w))
            .join(' '),
          start: offset,
          fq:
            [
              organization && 'organization:' + JSON.stringify(organization),
              tag && 'tags:' + JSON.stringify(tag),
            ]
              .filter(Boolean)
              .join(' AND ') || undefined,
          rows: limit,
        });
        if (!x.success) throw new Error('Catalogue error');
        const datasets = x.result.results.map((dataset) => {
          const id = datasetId.safeParse(dataset.name);
          const key = id.success ? encodeURIComponent(id.data) : undefined;
          return {
            id: dataset.name,
            title: dataset.title,
            organization: dataset.organization?.title,
            link: key && `${base}/dataset/${key}`,
            metadata_link: key && `${base}/api/3/action/package_show?id=${key}`,
          };
        });
        return result(base, matching(x.result.count, datasets));
      }
      if (tag || organization) throw new InputError('Organization and tag are CKAN filters');
      const base = ods[portal];
      const { results, total_count } = await api<OdsSearch>(
        `${base}/api/explore/v2.1/catalog/datasets`,
        {
          where: [
            `search(${JSON.stringify(query)})`,
            publisher && `publisher = ${JSON.stringify(publisher)}`,
          ]
            .filter(Boolean)
            .join(' AND '),
          offset,
          limit,
        },
      );
      const datasets = results.map((d) => ({
        id: d.dataset_id,
        link: odsDatasetLink(base, d.dataset_id),
        title: d.metas?.default?.title,
        licence: d.metas?.default?.license,
        has_records: d.has_records,
      }));
      return result(base, matching(total_count, datasets));
    },
  );
  tool(
    datasetRecordsTool,
    'Read, filter, count, group or export Basel, St. Gallen, Basel-Landschaft, Thurgau or SBB records; read Zürich rows and resources.',
    {
      portal: z.enum([...odsPortals, 'zurich']),
      dataset: datasetId,
      resource: z
        .guid()
        .optional()
        .describe('Zürich resource ID; default: first DataStore one. Zürich filters: eq only'),
      limit: recordLimit,
      offset: offsetParam,
      ...recordOptions.shape,
      ...summaryOptions.shape,
    },
    async ({ portal, dataset, resource, limit, offset, ...query }) => {
      if (portal === 'zurich') {
        const { group_by, aggregate, export: format, ...options } = query;
        if (group_by || aggregate || format)
          throw new InputError('Group, aggregate and export are only available on Opendatasoft');
        const data = await readZurichDataset(api, { dataset, resource, limit, offset, options });
        return result(`${datastoreBase}/dataset/${dataset}`, data);
      }
      if (resource) throw new InputError('Resource is only available on Zürich');
      const base = ods[portal];
      const page = `${base}/explore/dataset/${dataset}`;
      const endpoint = `${base}/api/explore/v2.1/catalog/datasets/${dataset}`;
      const fields = needsSchema(query) ? (await api<{ fields: Field[] }>(endpoint)).fields : [];
      const params =
        query.group_by || query.aggregate
          ? summaryParams(query, fields)
          : recordParams(query, fields);
      if (query.export)
        return result(page, {
          format: query.export,
          link: exportLink(endpoint, query.export, params, fields),
        });
      return result(page, await odsRecords(api, endpoint, { limit, offset, ...params }));
    },
  );
}
