import { z } from 'zod';
import { beforeEach, describe, expect, it } from 'vitest';
import { discoveryLimits } from '@/constants/discovery';
import { locales } from '@/i18n/locales';
import { actionTitle } from '@/i18n/reference';
import { findActions } from '@/mcp/discovery';
import { actions } from '@/mcp/sources';
import { messages } from '@/i18n/messages';
import { monthsAgo } from '@/mcp/sources/economy';
import { call, connect } from '@test/helpers';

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
    client = await connect();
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
    const full = await connect('full');
    const res = await call(full, 'swiss_find_actions', { query: 'accessible toilet Basel' });
    const card = actionCards.parse(res.structuredContent?.data)[0];
    expect(card?.call).toEqual({ tool: 'swiss_basel_toilets' });
  });
});

it('computes the first month of the window', () => {
  expect(monthsAgo(3, new Date('2026-12-10'))).toBe('2026-10');
  expect(monthsAgo(1, new Date('2026-01-31'))).toBe('2026-01');
  expect(monthsAgo(2, new Date('2026-01-15'))).toBe('2025-12');
});
