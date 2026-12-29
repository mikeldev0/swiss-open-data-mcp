import type { JsonObject } from '@/lib/json';
import { describe, expect, it } from 'vitest';
import { sources } from '@/mcp/catalog';
import { adapters } from '@/mcp/sources';
import { descriptors } from '@/mcp/sources/descriptors';

import { call, connect } from '@test/helpers';

describe('catalogue', () => {
  it('has unique ids and HTTPS citation links', () => {
    expect(new Set(sources.map((s) => s.id)).size).toBe(sources.length);
    expect(sources.every((s) => s.url.startsWith('https://'))).toBe(true);
  });

  it('routes every curated operation search hint to an available operation', () => {
    for (const { id, operations, search } of descriptors)
      for (const name of Object.keys(search?.operations ?? {}))
        expect(operations?.[name], id + '/' + name).toBeDefined();
  });

  it('marks every adapter source as live', () => {
    for (const id of Object.keys(adapters))
      expect(sources.find((s) => s.id === id)?.status, id).toBe('live');
  });
});

describe('gateway resources', () => {
  it('reads a known catalogue resource and rejects a missing one', async () => {
    const client = await connect();
    const uri = 'swiss://sources/geo-admin';
    const resource = await client.readResource({ uri });
    expect(resource.contents).toMatchObject([
      { uri, mimeType: 'application/json', text: expect.stringContaining('"id":"geo-admin"') },
    ]);
    await expect(client.readResource({ uri: 'swiss://sources/retired' })).rejects.toMatchObject({
      code: -32002,
    });
  });
});

describe('gateway tools', () => {
  it('send operation schemas only on request', async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    expect(JSON.stringify(tools)).not.toContain('radon');
    const res = await call(client, 'swiss_describe_source', { source: 'geo-layers' });
    const data = res.structuredContent?.data as { operations: { name: string }[] };
    const point = data.operations.find((op) => op.name === 'at_point');
    expect(point).toHaveProperty('params.properties.layer.enum', [
      'radon',
      'solar_roof',
      'building_zone',
    ]);
  });

  it('rejects invalid coordinates, extra fields and unknown operations', async () => {
    const client = await connect();
    const query = (params: JsonObject, operation = 'at_point', source = 'geo-layers') =>
      call(client, 'swiss_query_source', { source, operation, params });
    const params = { layer: 'radon', latitude: 46.95, longitude: 7.44 };
    const outside = await query({ ...params, latitude: 52 });
    expect(outside.isError).toBe(true);
    expect(outside.content[0]?.text).toMatch(/latitude/);
    expect((await query({ ...params, url: 'https://evil.test' })).isError).toBe(true);
    expect((await query({}, 'search', 'nominatim')).content[0]?.text).toMatch(
      /swiss_describe_source/,
    );
  });
});
