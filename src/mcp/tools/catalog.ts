import { z } from 'zod';
import { result } from '../http';
import type { Registry } from '../server';
import { datasetId, resultLimit, term } from '../schema';

/** Opendatasoft portals: catalogue search and record reads. */
const ods = {
  basel: 'https://data.bs.ch',
  'st-gallen': 'https://daten.stadt.sg.ch',
  sbb: 'https://data.sbb.ch',
  'basel-landschaft': 'https://data.bl.ch',
  thurgau: 'https://data.tg.ch',
};
/** CKAN portals: catalogue search only. */
const ckan = {
  swiss: 'https://opendata.swiss',
  zurich: 'https://data.stadt-zuerich.ch',
};
type OdsPortal = keyof typeof ods;
type CkanPortal = keyof typeof ckan;
const odsPortals = Object.keys(ods) as [OdsPortal, ...OdsPortal[]];
const ckanPortals = Object.keys(ckan) as [CkanPortal, ...CkanPortal[]];
const isCkan = (portal: string): portal is CkanPortal => portal in ckan;

interface CkanSearch {
  success: boolean;
  result: { results: { name: string; title: unknown; organization?: { title: unknown } }[] };
}
interface OdsSearch {
  results: {
    dataset_id: string;
    has_records: boolean;
    metas?: { default?: { title?: string; license?: string } };
  }[];
}

/** Resolve a provider ID under its own portal. Absent IDs/dot segments are not dataset links. */
function odsDatasetLink(base: string, id: string): string | undefined {
  if (!id || id === '.' || id === '..') return undefined;
  return `${base}/explore/dataset/${encodeURIComponent(id)}/`;
}

export function registerCatalog({ tool, api }: Registry): void {
  tool(
    'swiss_catalog_search',
    'Search open data catalogues: national (opendata.swiss), city of Zürich, Basel, St. Gallen, Basel-Landschaft, Thurgau or SBB.',
    {
      portal: z.enum([...ckanPortals, ...odsPortals]).default('swiss'),
      query: term,
      limit: resultLimit,
    },
    async ({ portal, query, limit }) => {
      if (isCkan(portal)) {
        const base = ckan[portal];
        const x = await api<CkanSearch>(`${base}/api/3/action/package_search`, {
          q: query,
          rows: limit,
        });
        if (!x.success) throw new Error('Catalogue error');
        return result(
          base,
          x.result.results.map((d) => ({
            id: d.name,
            title: d.title,
            organization: d.organization?.title,
            link: `${base}/dataset/${encodeURIComponent(d.name)}`,
          })),
        );
      }
      const base = ods[portal];
      const { results } = await api<OdsSearch>(`${base}/api/explore/v2.1/catalog/datasets`, {
        where: `search(${JSON.stringify(query)})`,
        limit,
      });
      return result(
        base,
        results.map((d) => ({
          id: d.dataset_id,
          link: odsDatasetLink(base, d.dataset_id),
          title: d.metas?.default?.title,
          licence: d.metas?.default?.license,
          has_records: d.has_records,
        })),
      );
    },
  );
  tool(
    'swiss_open_dataset_records',
    'Read the first records of a Basel, St. Gallen, Basel-Landschaft, Thurgau or SBB dataset by its ID.',
    { portal: z.enum(odsPortals), dataset: datasetId, limit: resultLimit },
    async ({ portal, dataset, limit }) => {
      const base = ods[portal];
      return result(
        `${base}/explore/dataset/${dataset}`,
        await api(`${base}/api/explore/v2.1/catalog/datasets/${dataset}/records`, { limit }),
      );
    },
  );
}
