import { describe, expect, it } from 'vitest';
import { call, connect } from '@test/helpers';

describe('core tools', () => {
  it('map provider data, bound the request and report provider failures', async () => {
    const urls: URL[] = [];
    const client = await connect(async (input) => {
      urls.push(new URL(String(input)));
      return urls.length === 1
        ? Response.json([{ postalCode: '8001', name: 'Zürich' }])
        : new Response('', { status: 429 });
    });
    try {
      const ok = await call(client, 'swiss_postal_codes', { postcode: '8001', limit: 1 });
      expect(ok.structuredContent?.data).toEqual([{ postalCode: '8001', name: 'Zürich' }]);
      expect(urls[0]?.hostname).toBe('openplzapi.org');
      expect(urls[0]?.searchParams.get('pageSize')).toBe('1');

      const failed = await call(client, 'swiss_departures', { station: 'Zürich HB', limit: 1 });
      expect(failed.isError).toBe(true);
      expect(failed.content[0]?.text).toBe('Provider HTTP 429');
    } finally {
      await client.close();
    }
  });

  it('elevation asks the federal height service in LV95', async () => {
    let seen: URL | undefined;
    const client = await connect(async (input) => {
      seen = new URL(String(input));
      return Response.json({ height: '542.2' });
    });
    try {
      const res = await call(client, 'swiss_elevation', {
        easting: 2_600_000,
        northing: 1_200_000,
      });
      expect(res.structuredContent?.data).toEqual({ height: '542.2' });
      expect(seen?.pathname).toBe('/rest/services/height');
      expect(seen?.searchParams.get('sr')).toBe('2056');
    } finally {
      await client.close();
    }
  });

  it('returns a citable ODS dataset page per result, without inventing timestamps', async () => {
    const results = ['100031', 'unit/test?', '..'].map((dataset_id) => ({
      dataset_id,
      has_records: true,
    }));
    const client = await connect(async () => Response.json({ results }));
    try {
      const result = await call(client, 'swiss_catalog_search', {
        portal: 'basel',
        query: 'toilets',
      });
      expect(result.structuredContent).toEqual({
        source: 'https://data.bs.ch',
        data: [
          { id: '100031', has_records: true, link: 'https://data.bs.ch/explore/dataset/100031/' },
          {
            id: 'unit/test?',
            has_records: true,
            link: 'https://data.bs.ch/explore/dataset/unit%2Ftest%3F/',
          },
          { id: '..', has_records: true },
        ],
      });
    } finally {
      await client.close();
    }
  });

  it('rejects dataset ids that are paths', async () => {
    const client = await connect(async () => Response.json({}));
    try {
      const bad = await call(client, 'swiss_open_dataset_records', {
        portal: 'sbb',
        dataset: '../private',
      });
      expect(bad.isError).toBe(true);
    } finally {
      await client.close();
    }
  });
});
