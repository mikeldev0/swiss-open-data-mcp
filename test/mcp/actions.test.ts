import { z } from 'zod';
import { beforeEach, describe, expect, it } from 'vitest';
import { discoveryLimits } from '@/constants/discovery';
import { locales } from '@/i18n/locales';
import { actionTitle } from '@/i18n/reference';
import { findActions } from '@/mcp/discovery';
import { actions } from '@/mcp/sources';
import { messages } from '@/i18n/messages';
import { monthsAgo } from '@/mcp/sources/economy';
import { call, connect, connectHttp, noUpstream } from '@test/helpers';

const actionCards = z.array(
  z.object({
    action: z.string(),
    purpose: z.string(),
    coverage: z.string(),
    freshness: z.string(),
    source: z.string(),
    call: z.object({
      tool: z.string(),
      source: z.string().optional(),
      operation: z.string().optional(),
      schema: z.string().optional(),
    }),
  }),
);

describe('action finder', () => {
  let client: Awaited<ReturnType<typeof connect>>;
  beforeEach(async () => {
    client = await connect(noUpstream);
  });
  const find = async (query: string, limit?: number) =>
    actionCards.parse(
      (await call(client, 'swiss_find_actions', { query, limit })).structuredContent?.data,
    );

  it.each([
    ['How much is the train from Bern to Basel?', 'swiss_transport_fare'],
    ['llegadas en Bern', 'swiss_station_events'],
    ['¿Qué trenes salen de Berna?', 'swiss_departures'],
    ['¿Cuándo sale el próximo tren a Zúrich?', 'swiss_departures'],
    ['nearest stop in Genève', 'swiss_transport_locations'],
    ['next trains from Zürich HB', 'swiss_departures'],
    ['Wann fährt der nächste Zug ab Bern?', 'swiss_departures'],
    ['How do I get from Bern to Lausanne?', 'swiss_transport_connections'],
    ['Verbindung von Basel nach Chur', 'swiss_transport_connections'],
    ['Comment aller de Berne à Lausanne ?', 'swiss_transport_connections'],
    ['¿Cómo llego de Berna a Lausana?', 'swiss_transport_connections'],
    ['wheelchair accessible toilet near Basel SBB', 'swiss_basel_toilets'],
    ['baño accesible en Basilea', 'swiss_basel_toilets'],
    ['Züri WC', 'swiss_zurich_toilets'],
    ['Abfallkalender Zürich', 'swiss_zurich_waste_calendar'],
    ['¿Cuándo es la recogida de basura en Zúrich?', 'swiss_zurich_waste_calendar'],
    ['¿Cuál es el precio de la electricidad?', 'swiss_electricity_spot_price'],
    ['swiss_exchange_rates', 'swiss_exchange_rates'],
    ['where can my dog run off leash in Basel', 'swiss_basel_dog_areas'],
    ['Hundezone Freilauf', 'swiss_basel_dog_areas'],
    ['euro to franc exchange rate', 'swiss_exchange_rates'],
    ['taux de change', 'swiss_exchange_rates'],
    ['inflation in Switzerland', 'swiss_consumer_prices'],
    ['Teuerung Landesindex', 'swiss_consumer_prices'],
    ['SNB Leitzins', 'swiss_policy_rate'],
    ['river temperature', 'swiss_river_latest'],
    ['¿A qué altitud está Berna?', 'swiss_elevation'],
    ['elevation gain from Grindelwald to Kleine Scheidegg', 'swiss_elevation_profile'],
    ['Höhenmeter Wanderung Grindelwald', 'swiss_elevation_profile'],
    ['desnivel de la ruta', 'swiss_elevation_profile'],
    ['¿Qué tiempo hace en Zúrich?', 'swiss_weather_now'],
    ['¿Hay mucho polen de abedul en Zúrich?', 'swiss_pollen'],
    ['Pollenflug heute in Basel', 'swiss_pollen'],
    ['how warm is the Aare', 'swiss_river_latest'],
    ['¿Cuál es el caudal del río Rin?', 'swiss_river_latest'],
    ['radon at my house', 'swiss_map_layer_at_point'],
    ['código postal de Bellinzona', 'swiss_postal_codes'],
    ['Population of Lausanne in 2024', 'swiss_fso_find_table'],
    ['Wohnbevölkerung der Gemeinde Lausanne', 'swiss_fso_find_table'],
    ['Einwohnerzahl Lausanne', 'swiss_fso_find_table'],
    ['Will it snow tomorrow in Davos?', 'swiss_weather_forecast'],
    ['When is the trash collected in Zürich 8004?', 'swiss_zurich_waste_calendar'],
    ['Next tram from Bellevue', 'swiss_departures'],
    ['How many people live in Lausanne?', 'swiss_fso_find_table'],
  ])('routes %s to %s', async (query, expected) => {
    expect((await find(query))[0]?.action).toBe(expected);
  });

  it('recognizes localized action labels and complete headings pasted from the docs', () => {
    for (const { tool } of actions) {
      for (const locale of locales) {
        const heading = actionTitle(tool, locale);
        const label = heading.split(' · ')[0]!;
        expect(findActions(label, 1)[0]?.tool, label).toBe(tool);
        expect(findActions(heading, 1)[0]?.tool, heading).toBe(tool);
      }
    }
  });

  it.each(Object.entries(messages))(
    'routes all three landing-page demos in %s',
    async (_locale, copy) => {
      expect((await find(copy.qCommute))[0]?.action).toBe('swiss_transport_connections');
      expect((await find(copy.qWaste))[0]?.action).toBe('swiss_zurich_waste_calendar');
      expect((await find(copy.qMoney))[0]?.action).toBe('swiss_exchange_rates');
    },
  );

  it('limits the default response to the first ranked cards, without schemas', async () => {
    const query = 'train fare, arrivals, departures and connections';
    const cards = await find(query);
    const available = await find(query, discoveryLimits.maxActionMatches);
    expect(cards).toEqual(available.slice(0, discoveryLimits.defaultActionMatches));
    expect(JSON.stringify(cards)).not.toContain('"properties"');
    expect((await find('train'))[0]).toMatchObject({ coverage: 'Switzerland', freshness: 'live' });
    expect(await find(query, 1)).toEqual(cards.slice(0, 1));
    expect(await find('qzxvbnm')).toEqual([]);
  });

  it.each([
    'How do I register my residence in Zürich?',
    'Wie melde ich meinen Wohnsitz in Zürich an?',
    'How do I get a passport in Zürich?',
    'How do I change my name in Basel?',
    'How do I open an account at the SNB?',
    'Züri',
    'Basel SBB',
    'what is it in Switzerland?',
    '¿Cuál es el precio de la vivienda en Berna?',
    'toilets in Geneva',
    'baños públicos en Berna',
  ])('does not suggest unrelated actions for %s', async (query) => {
    expect(await find(query)).toEqual([]);
  });

  it('does not suggest the other city for a local amenity', async () => {
    const cards = await find('public toilets near Zürich HB');
    expect(cards.map(({ action }) => action)).toEqual(['swiss_zurich_toilets']);
  });

  it('tells the lite client how to reach a non-core action', async () => {
    const [card] = await find('accessible toilet Basel');
    expect(card?.call).toMatchObject({
      tool: 'swiss_query_source',
      source: 'basel',
      operation: 'toilets_nearby',
    });
    expect(card?.coverage).toMatch(/Basel-Stadt only/);
    const [core] = await find('next departures');
    expect(core?.call).toEqual({ tool: 'swiss_departures' });
  });

  it('describes only the chosen operation', async () => {
    const res = await call(client, 'swiss_describe_source', {
      source: 'basel',
      operation: 'dog_areas',
    });
    const text = JSON.stringify(res.structuredContent);
    expect(text).toContain('"off_leash"');
    expect(text).not.toContain('toilets_nearby');
    const unknown = await call(client, 'swiss_describe_source', {
      source: 'basel',
      operation: 'x',
    });
    expect(unknown.isError).toBe(true);
  });

  it('calls actions directly on the full profile', async () => {
    const full = await connect(noUpstream, 'full');
    const res = await call(full, 'swiss_find_actions', { query: 'accessible toilet Basel' });
    const card = actionCards.parse(res.structuredContent?.data)[0];
    expect(card?.call).toEqual({ tool: 'swiss_basel_toilets' });
  });
});

const sign = (lat: number) => ({ geo_point_2d: { lat, lon: 7.5845 }, distance_m: 987 });
const page = (rows: number) => Array.from({ length: rows }, (_, i) => sign(47.5 + i / 1000));

describe('Basel nearby actions', () => {
  it('filter by distance with validated numbers and report an empty result as such', async () => {
    const urls: URL[] = [];
    const client = await connect(async (input) => {
      urls.push(new URL(String(input)));
      return Response.json({ results: [], total_count: 0 });
    }, 'full');
    const point = { latitude: 47.5476, longitude: 7.5896 };
    const res = await call(client, 'swiss_basel_toilets', point);
    expect(res.isError).not.toBe(true);
    expect(res.structuredContent).toMatchObject({
      data: { total_matching_records: 0, returned: 0, toilets: [] },
      source: 'https://data.bs.ch/explore/dataset/100031/',
      coverage: expect.stringMatching(/Basel-Stadt/),
      freshness: 'published',
      attribution: expect.stringMatching(/Geodaten Kanton Basel-Stadt, Tiefbauamt.*CC BY 4\.0/),
    });
    const claude = await connectHttp(new URL('https://test.example/mcp/claude'), {
      profile: 'claude',
      fetcher: async () => Response.json({ results: [], total_count: 0 }),
    });
    expect(await call(claude, 'swiss_basel_toilets', point)).toEqual(res);
    expect(urls[0]?.hostname).toBe('data.bs.ch');
    expect(urls[0]?.searchParams.get('where')).toBe(
      "within_distance(geo_point_2d, geom'POINT(7.5896 47.5476)', 1000m) and typ = 'rollstuhlgängig'",
    );
    const injected = await call(client, 'swiss_basel_dog_areas', {
      latitude: 47.55,
      longitude: 7.59,
      rule: "off_leash' or '1'='1",
    });
    expect(injected.isError).toBe(true);
    expect(urls).toHaveLength(1);
  });

  it.each([
    { label: 'an un-full page without a provider count', body: { results: page(1) }, total: 1 },
    { label: 'a full page without a provider count', body: { results: page(100) }, total: null },
    {
      label: 'more matches than one page holds',
      body: { total_count: 101, results: page(100) },
      total: null,
    },
  ])('counts Basel places honestly for $label', async ({ body, total }) => {
    let url: URL | undefined;
    const client = await connect(async (input) => {
      url = new URL(String(input));
      return Response.json(body);
    }, 'full');
    const res = await call(client, 'swiss_basel_toilets', {
      latitude: 47.55,
      longitude: 7.59,
      limit: 1,
    });
    expect(res.structuredContent?.data).toMatchObject({
      total_matching_records: total,
      returned: 1,
    });
    expect(url?.searchParams.get('limit')).toBe('100');
  });

  it('counts unique dog areas and maps the nearest limited result', async () => {
    const firstSign = {
      geo_point_2d: { lat: 47.5556, lon: 7.5845 },
      distance_m: 987.46,
      hs_beschreibung: 'eingezäuntes Freilauf-Hundeareal',
      hs_beschraenkung: 'ganzjährig',
      hs_bemerkung: null,
    };
    const client = await connect(
      async () =>
        Response.json({
          total_count: 3,
          results: [
            firstSign,
            firstSign,
            { ...firstSign, geo_point_2d: { lat: 47.556, lon: 7.585 }, distance_m: 1040 },
          ],
        }),
      'full',
    );
    const res = await call(client, 'swiss_basel_dog_areas', {
      latitude: 47.55,
      longitude: 7.59,
      limit: 1,
    });
    expect(res.structuredContent).toMatchObject({
      source: 'https://data.bs.ch/explore/dataset/100023/',
      freshness: 'published',
      attribution: expect.stringContaining('Geodaten Kanton Basel-Stadt, Kantonales Veterinäramt'),
    });
    expect(res.structuredContent?.data).toEqual({
      total_matching_records: 2,
      returned: 1,
      dog_areas: [
        {
          rule: 'eingezäuntes Freilauf-Hundeareal',
          period: 'ganzjährig',
          note: null,
          latitude: 47.5556,
          longitude: 7.5845,
          distance_m: 987,
        },
      ],
    });
  });
});

const toilet = (name: string, lon: number, lat: number, kategorie: string) => ({
  geometry: { coordinates: [lon, lat] },
  properties: { name, adresse: null, kategorie, gebuehren: 'Gebührenfrei', oeffnungsz: null },
});

describe('Zürich toilets', () => {
  it('asks only the accessible layers and returns the nearest within the radius', async () => {
    const urls: URL[] = [];
    const client = await connect(async (input) => {
      urls.push(new URL(String(input)));
      return Response.json({
        features: [
          toilet('Far', 8.6, 47.4, 'WC (rollstuhlgängig)'),
          toilet('Near', 8.5407, 47.3667, 'WC (rollstuhlgängig)'),
          toilet('Nearer', 8.5401, 47.3664, 'Mobile Toiletten (rollstuhlgängig)'),
        ],
      });
    }, 'full');
    const res = await call(client, 'swiss_zurich_toilets', {
      latitude: 47.3664,
      longitude: 8.54,
    });
    const data = (
      res.structuredContent!.data as { toilets: { name: string; distance_m: number }[] }
    ).toilets;
    expect(data.map((t) => t.name)).toEqual(['Nearer', 'Near']);
    expect(data[0]?.distance_m).toBeLessThan(data[1]?.distance_m ?? 0);
    expect(urls[0]?.hostname).toBe('www.ogd.stadt-zuerich.ch');
    expect(urls[0]?.searchParams.get('TYPENAME')).not.toContain('poi_zueriwc_view,');
    expect(res.structuredContent?.coverage).toBe('City of Zürich only');
  });

  it('reports an empty list when nothing is within the radius', async () => {
    const client = await connect(async () => Response.json({ features: [] }), 'full');
    const res = await call(client, 'swiss_zurich_toilets', { latitude: 47.37, longitude: 8.54 });
    expect(res.structuredContent?.data).toEqual({
      total_matching_records: 0,
      returned: 0,
      toilets: [],
    });
  });
});

const series = (key: string, values: [string, number][]) => ({
  metadata: { key: `EPB@SNB.${key}` },
  values: values.map(([date, value]) => ({ date, value })),
});

describe('SNB actions', () => {
  it('read exchange rates per unit, reject unknown currencies and surface provider failures', async () => {
    let failing = false;
    const client = await connect(async () =>
      failing
        ? new Response('', { status: 503 })
        : Response.json({
            timeseries: [
              series('devkum{M0,EUR1}', [['2026-11', 0.91978]]),
              series('devkum{M0,JPY100}', [['2026-11', 0.53]]),
            ],
          }),
    );
    const rate = (currency: string) =>
      call(client, 'swiss_query_source', {
        source: 'snb',
        operation: 'exchange_rates',
        params: { currency, months: 1 },
      });
    expect((await rate('eur')).structuredContent?.data).toEqual([
      { month: '2026-11', chf: 0.91978, per: 1 },
    ]);
    expect((await rate('JPY')).structuredContent?.data).toEqual([
      { month: '2026-11', chf: 0.53, per: 100 },
    ]);
    const unknown = await rate('XYZ');
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toMatch(/does not publish/);
    failing = true;
    expect((await rate('EUR')).content[0]?.text).toBe(
      'Provider HTTP 503. Source: https://data.snb.ch/en/topics/ziredev/cube/devkum',
    );
  });

  it.each([
    {
      case: 'the published base',
      header: [{ dim: 'Overview', dimItem: 'National index – December 2025 = 100' }],
      base: 'December 2025 = 100',
    },
    {
      case: 'a revised base with the same series key',
      header: [{ dim: 'Overview', dimItem: 'National index – December 2030 = 100' }],
      base: 'December 2030 = 100',
    },
    { case: 'no base metadata', header: undefined, base: null },
    {
      case: 'an unrecognized base label',
      header: [{ dim: 'Overview', dimItem: 'National index' }],
      base: null,
    },
  ])(
    'keeps index and annual variation together with $case in Full and Lite',
    async ({ header, base }) => {
      const fetcher = async (_url: string | URL | Request) =>
        Response.json({
          timeseries: [
            { ...series('plkopr{LD2010100}', [['2026-10', 101.6823]]), header },
            series('plkopr{VVP}', [['2026-10', 1.4560530018059716]]),
          ],
        });
      const direct = await connectHttp(new URL('https://swiss-mcp.test/mcp/full'), {
        profile: 'full',
        fetcher,
      });
      const gateway = await connectHttp(new URL('https://swiss-mcp.test/mcp'), {
        profile: 'lite',
        fetcher,
      });
      const params = { from_month: '2026-10', to_month: '2026-10' };
      const [full, lite] = await Promise.all([
        call(direct, 'swiss_consumer_prices', params),
        call(gateway, 'swiss_query_source', {
          source: 'snb',
          operation: 'consumer_prices',
          params,
        }),
      ]);
      const source = 'https://data.snb.ch/en/topics/uvo/cube/plkopr';
      expect(full.structuredContent).toEqual({
        source,
        coverage: 'Switzerland',
        freshness: 'published',
        data: [
          {
            month: '2026-10',
            index: 101.6823,
            index_unit: 'index points',
            index_base: base === null ? null : { label: base, source },
            inflation_percent: 1.4560530018059716,
          },
        ],
      });
      expect(lite).toEqual(full);
    },
  );

  it('computes the first month of the window', () => {
    expect(monthsAgo(3, new Date('2026-12-10'))).toBe('2026-10');
    expect(monthsAgo(1, new Date('2026-01-31'))).toBe('2026-01');
    expect(monthsAgo(2, new Date('2026-01-15'))).toBe('2025-12');
  });
});
