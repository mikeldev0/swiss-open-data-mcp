import { describe, expect, it, vi } from 'vitest';
import { loadIndex, searchDialog } from '@/lib/docs-search-dialog';
import { searchDocs, type SearchEntry } from '@/lib/docs-search';
import { actionPhrases } from '@/mcp/discovery';
import { actions } from '@/mcp/sources';
import { GET as searchIndex } from '@/pages/[...locale]/docs/search.json';

// The static content store is populated by Astro's build, not in Vitest.
vi.mock('astro:content', () => ({
  getCollection: async () => [
    {
      data: {
        slug: 'install',
        locale: 'es',
        title: 'Instalación en tu agente',
        section: 'Guías',
        searchTerms: 'instalar configurar',
        description: 'Configura Claude o ChatGPT.',
        order: 0,
      },
    },
    {
      data: {
        slug: 'actions/swiss_departures',
        locale: 'es',
        title: 'swiss_departures',
        section: 'Movilidad',
        description: '',
        order: 1,
      },
    },
  ],
  render: async () => ({
    headings: [
      { depth: 2, text: 'Instalación' },
      { depth: 3, text: 'Meta Muse' },
    ],
  }),
}));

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
  page('swiss_departures', {
    label: 'Departures by stop',
    section: 'Mobility',
    terms: ['station', 'limit'],
  }),
  page('swiss_station_events', { section: 'Mobility', description: 'Departures board' }),
];

describe('docs search', () => {
  it('lists pages in reading order for an empty query', () => {
    expect(searchDocs(pages, '  ', 2).map((p) => p.title)).toEqual([
      'Introduction',
      'Limits and errors',
    ]);
  });

  it('matches localized results even without accents', () => {
    const intro = page('Introducción', { description: 'Zürich', path: '/es/docs/' });
    expect(searchDocs([intro], 'introduccion zurich')).toEqual([intro]);
  });

  it('ranks a title match above a match in the description', () => {
    expect(searchDocs(pages, 'departures').map((p) => p.title)).toEqual([
      'swiss_departures',
      'swiss_station_events',
    ]);
  });

  it('accepts punctuation and partial words without matching inside unrelated words', () => {
    const train = page('Horarios de trenes suizos');
    const river = page('swiss_river_stations', { description: 'Busca por nombre, río o lago.' });
    const localized = [train, river];
    expect(searchDocs(localized, '¿Río?')).toEqual([river]);
    expect(searchDocs(localized, 'río,')).toEqual([river]);
    expect(searchDocs(localized, 'swiss_river_sta')).toEqual([river]);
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

it.each([
  ['rubbish', 'swiss_zurich_waste_calendar'],
  ['trash', 'swiss_zurich_waste_calendar'],
  ['Abfall', 'swiss_zurich_waste_calendar'],
  ['tram', 'swiss_departures'],
  ['bus', 'swiss_departures'],
  ['votes', 'swiss_federal_vote_results'],
  ['law', 'swiss_federal_act_lookup'],
  ['Gesetz', 'swiss_federal_act_lookup'],
  ['loi', 'swiss_federal_act_lookup'],
  ['earthquake', 'swiss_seismic_events'],
  ['séisme', 'swiss_seismic_events'],
  ['snow', 'swiss_avalanche_bulletin'],
  ['Strom', 'swiss_household_electricity_tariff'],
  ['Wechselkurs', 'swiss_exchange_rates'],
  ['vélo', 'swiss_shared_mobility_nearby'],
  ['tariffs', 'swiss_household_electricity_tariff'],
])('finds an action from the everyday word %s', (word, tool) => {
  const entries = actions.map((a) =>
    page(a.tool, { description: a.description, phrases: actionPhrases(a.tool) }),
  );
  expect(searchDocs(entries, word).map((p) => p.title)).toContain(tool);
});

it('only consumes the two modified search shortcuts, not printable keys', () => {
  const part = new EventTarget();
  // Already open so these assertions only measure which global keys the dialog consumes.
  const dialog = Object.assign(new EventTarget(), { open: true, querySelector: () => part });
  const doc = Object.assign(new EventTarget(), {
    querySelector: (selector: string) => (selector === '.docs-search' ? dialog : part),
  });
  vi.stubGlobal('document', doc);
  try {
    searchDialog();
    for (const [key, ctrlKey, metaKey, consumed] of [
      ['/', false, false, false],
      ['k', false, false, false],
      ['/', true, false, false],
      ['k', true, false, true],
      ['K', false, true, true],
    ] as const) {
      const event = Object.assign(new Event('keydown', { cancelable: true }), {
        key,
        ctrlKey,
        metaKey,
      });
      doc.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(consumed);
    }
  } finally {
    vi.unstubAllGlobals();
  }
});

it('retries failed index loads and shares the successful request', async () => {
  const request = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(Response.json([], { status: 503 }))
    .mockResolvedValueOnce(new Response('invalid JSON'))
    .mockResolvedValueOnce(Response.json(pages));
  vi.stubGlobal('fetch', request);
  try {
    await expect(loadIndex('/es/docs/search.json')).resolves.toBeUndefined();
    await expect(loadIndex('/es/docs/search.json')).resolves.toBeUndefined();
    await expect(loadIndex('/es/docs/search.json')).resolves.toBeUndefined();
    await expect(
      Promise.all([loadIndex('/es/docs/search.json'), loadIndex('/es/docs/search.json')]),
    ).resolves.toEqual([pages, pages]);
    await expect(loadIndex('/es/docs/search.json')).resolves.toEqual(pages);
    expect(request).toHaveBeenCalledTimes(4);
    expect(request).toHaveBeenCalledWith('/es/docs/search.json');
  } finally {
    vi.unstubAllGlobals();
  }
});

it('does not cache malformed entries or return a previous locale’s index', async () => {
  const pageFr = page('Introduction', { path: '/fr/docs/' });
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json([null]))
    .mockResolvedValueOnce(Response.json([{ ...pageFr, terms: [null] }]))
    .mockResolvedValueOnce(Response.json([{ ...pageFr, path: 'not-a-doc' }]))
    .mockResolvedValueOnce(Response.json([pageFr]))
    .mockResolvedValueOnce(Response.json(pages));
  vi.stubGlobal('fetch', request);
  try {
    await expect(loadIndex('/fr/docs/search.json')).resolves.toBeUndefined();
    await expect(loadIndex('/fr/docs/search.json')).resolves.toBeUndefined();
    await expect(loadIndex('/fr/docs/search.json')).resolves.toBeUndefined();
    await expect(loadIndex('/fr/docs/search.json')).resolves.toEqual([pageFr]);
    await expect(loadIndex()).resolves.toEqual(pages);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('finds guides by heading or keyword and actions by localized name or tool ID', async () => {
  const response = await searchIndex({ props: { locale: 'es' } } as Parameters<
    typeof searchIndex
  >[0]);
  const entries = await response.json<SearchEntry[]>();
  for (const query of ['Meta Muse', 'instalar Claude']) {
    expect(searchDocs(entries, query)[0]?.path).toBe('/es/docs/install/');
  }
  expect(entries.find((entry) => entry.title === 'swiss_departures')?.label).toBe(
    'Próximas salidas por parada',
  );
  for (const query of ['Próximas salidas por parada', 'swiss_departures']) {
    expect(searchDocs(entries, query)[0]?.path).toBe('/es/docs/actions/swiss_departures/');
  }
});
