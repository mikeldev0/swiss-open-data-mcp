import { describe, expect, it } from 'vitest';
import { searchDocs, type SearchEntry } from '@/lib/docs-search';

const page = (title: string, extra: Partial<SearchEntry> = {}): SearchEntry => ({
  title,
  section: 'Guides',
  description: '',
  path: `/docs/${title}/`,
  terms: [],
  ...extra,
});

const pages = [
  page('Introduction', { description: 'What the server does and how to start.' }),
  page('Limits and errors', { terms: ['Rate limit', 'HTTP errors'] }),
  page('swiss_departures', { section: 'Mobility', terms: ['station', 'limit'] }),
  page('swiss_station_events', { section: 'Mobility', description: 'Departures board' }),
];

describe('docs search', () => {
  it('lists pages in reading order for an empty query', () => {
    expect(searchDocs(pages, '  ', 2).map((p) => p.title)).toEqual([
      'Introduction',
      'Limits and errors',
    ]);
  });

  it('ranks a title match above a match in the description', () => {
    expect(searchDocs(pages, 'departures').map((p) => p.title)).toEqual([
      'swiss_departures',
      'swiss_station_events',
    ]);
  });

  it('finds pages by heading or parameter and needs every word', () => {
    expect(searchDocs(pages, 'limit').map((p) => p.title)).toEqual([
      'Limits and errors',
      'swiss_departures',
    ]);
    expect(searchDocs(pages, 'mobility station').map((p) => p.title)).toEqual([
      'swiss_station_events',
      'swiss_departures',
    ]);
    expect(searchDocs(pages, 'nothing here')).toEqual([]);
  });
});
