import { descriptors } from '@/mcp/sources/descriptors';

export interface Source {
  id: string;
  category: string;
  name: string;
  url: string;
  status: 'live' | 'catalogue_only';
  tools?: string[];
  operations?: string[];
  note?: string;
}

// Status is derived: a source is live when a catalogue shortcut or operation serves it.
export const sources: Source[] = descriptors.map(
  ({ id, category, name, url, tools, operations, note }) => {
    const names = Object.keys(operations ?? {});
    return {
      id,
      category,
      name,
      url,
      status: tools?.length || names.length ? 'live' : 'catalogue_only',
      ...(tools?.length && { tools }),
      ...(names.length && { operations: names }),
      ...(note && { note }),
    };
  },
);
