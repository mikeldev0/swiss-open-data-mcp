import type { JsonObject } from '@/lib/json';
import type { z } from 'zod';
import { InputError, ProviderHttpError, type Api } from '@/mcp/http';
import type { recordOptions } from '@/mcp/tools/catalog-query';

/** CKAN portals whose DataStore answers public `datastore_search` calls. opendata.swiss has none. */
export const datastoreBase = 'https://data.stadt-zuerich.ch';

interface CkanResource {
  id: string;
  name?: string;
  format?: string;
  datastore_active?: boolean;
  url?: string;
  last_modified?: string | null;
}
interface CkanPackage {
  success: boolean;
  result: {
    name: string;
    title?: string;
    license_id?: string;
    license_title?: string;
    metadata_modified?: string;
    resources?: CkanResource[];
  };
}
type DatastoreField = {
  id: string;
  type: string;
};
interface DatastoreSearch {
  success: boolean;
  result: { total?: number; fields?: DatastoreField[]; records?: JsonObject[] };
}
interface ReadRequest {
  dataset: string;
  resource: string | undefined;
  limit: number;
  offset: number | undefined;
  options: z.infer<typeof recordOptions>;
}

const internalField = (id: string) => id === '_id' || id === '_full_text';
const numericTypes = new Set(['int', 'int4', 'int8', 'numeric', 'float8']);

function matchesType(type: string | undefined, value: string | number | boolean) {
  if (type === undefined) return false;
  if (numericTypes.has(type)) return typeof value === 'number';
  if (type === 'bool') return typeof value === 'boolean';
  return ['text', 'date', 'timestamp'].includes(type) && typeof value === 'string';
}

/** DataStore `datastore_search` only matches exact values, so other operators fail before the call. */
export function datastoreParams(options: z.infer<typeof recordOptions>, fields: DatastoreField[]) {
  const available = new Map(fields.filter((f) => !internalField(f.id)).map((f) => [f.id, f.type]));
  function field(name: string) {
    if (!available.has(name)) throw new InputError('Unknown dataset field: ' + name);
    return name;
  }
  const filters = options.filters?.map(({ field: name, op, value }) => {
    if (op !== 'eq') throw new InputError('Zürich DataStore filters only support eq');
    if (!matchesType(available.get(field(name)), value))
      throw new InputError('Unsupported comparison or value type for ' + name);
    return [name, value] as const;
  });
  // CKAN takes one value per field, so a second filter would silently replace the first.
  if (new Set(filters?.map(([name]) => name)).size !== (filters?.length ?? 0))
    throw new InputError('Zürich DataStore accepts one filter per field; call once per value');
  return {
    fields: options.fields?.map(field).join(','),
    filters: filters && JSON.stringify(Object.fromEntries(filters)),
    sort: options.sort && field(options.sort.field) + ' ' + options.sort.direction,
  };
}

async function packageShow(api: Api, dataset: string) {
  try {
    const x = await api<CkanPackage>(`${datastoreBase}/api/3/action/package_show`, { id: dataset });
    if (!x.success) throw new Error('Catalogue error');
    return x.result;
  } catch (error) {
    if (error instanceof ProviderHttpError && error.status === 404)
      throw new InputError('Unknown Zürich dataset: ' + dataset);
    throw error;
  }
}

function pickResource(resources: CkanResource[], requested: string | undefined) {
  if (requested === undefined) return resources.find((r) => r.datastore_active);
  const resource = resources.find((r) => r.id === requested);
  if (!resource) throw new InputError('Resource is not part of this dataset');
  if (!resource.datastore_active)
    throw new InputError('Resource has no DataStore table; use its download url');
  return resource;
}

const resourceDetails = (r: CkanResource) => ({
  id: r.id,
  name: r.name,
  format: r.format,
  datastore_active: r.datastore_active === true,
  url: r.url,
  last_modified: r.last_modified ?? undefined,
});

/** Lists the resources to choose from; a caller that already chose one is spared the list. */
function datasetDetails(dataset: CkanPackage['result'], chosen: boolean) {
  return {
    id: dataset.name,
    title: dataset.title,
    licence: dataset.license_title ?? dataset.license_id,
    modified: dataset.metadata_modified,
    ...(chosen ? {} : { resources: (dataset.resources ?? []).map(resourceDetails) }),
  };
}

function withoutInternal(record: JsonObject) {
  return Object.fromEntries(Object.entries(record).filter(([key]) => !internalField(key)));
}

async function search(api: Api, params: Record<string, string | number | undefined>) {
  const x = await api<DatastoreSearch>(`${datastoreBase}/api/3/action/datastore_search`, params);
  if (!x.success) throw new Error('Catalogue error');
  return x.result;
}

/** Dataset details plus rows of one DataStore resource (default: the first one with a table). */
export async function readZurichDataset(api: Api, request: ReadRequest) {
  const dataset = await packageShow(api, request.dataset);
  const details = datasetDetails(dataset, request.resource !== undefined);
  const resource = pickResource(dataset.resources ?? [], request.resource);
  if (!resource) return { dataset: details, note: 'No DataStore table; use a resource url' };
  const { fields, filters, sort } = request.options;
  const params =
    fields || filters || sort
      ? datastoreParams(
          request.options,
          (await search(api, { resource_id: resource.id, limit: 0 })).fields ?? [],
        )
      : {};
  const rows = await search(api, {
    resource_id: resource.id,
    limit: request.limit,
    offset: request.offset,
    ...params,
  });
  const records = (rows.records ?? []).map(withoutInternal);
  return {
    dataset: details,
    resource: { id: resource.id, name: resource.name },
    total_matching_records: rows.total ?? records.length,
    returned: records.length,
    fields: rows.fields?.filter((f) => !internalField(f.id)),
    records,
  };
}
