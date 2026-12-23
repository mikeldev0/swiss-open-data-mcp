import type { JsonObject } from '@/lib/json';
import { beforeEach, describe, expect, it } from 'vitest';
import { discoveryLimits } from '@/constants/discovery';
import { sources } from '@/mcp/catalog';
import { call, connect, noUpstream } from '@test/helpers';

describe('source discovery through the registered MCP tool', () => {
  let client: Awaited<ReturnType<typeof connect>>;
  beforeEach(async () => {
    client = await connect(noUpstream);
  });
  async function find(args: JsonObject = {}) {
    const res = await call(client, 'swiss_find_sources', args);
    expect(res.isError).not.toBe(true);
    return res.structuredContent?.data as {
      id: string;
      status: string;
      tools?: string[];
      operations?: string[];
    }[];
  }
  it.each([
    ['When is the next train to Bern?', 'transport'],
    ['Zugabfahrten in Bern?', 'transport'],
    ['Horaire train pour Genève ?', 'transport'],
    ['Quali sono le partenze del treno?', 'transport'],
    ['¿Cuáles son las salidas de tren a Berna?', 'transport'],
    ['Traffic public da Turitg', 'transport'],
    ['Quel est le débit du Rhône ?', 'rivers'],
    ['Qual è il codice postale di Bellinzona?', 'openplz'],
    ['precio de la electricidad', 'energy-charts'],
    ['uras dal sulegl', 'sun'],
    ['Zürich', 'zurich'],
    ['Federal Parliament', 'parliament'],
    ['Où trouver un vélo partagé ?', 'shared-mobility'],
    ['Météo à Fribourg', 'meteoswiss'],
    ['Solardach in Bern', 'geo-layers'],
    ['recogida de basura en Zúrich', 'openerz'],
    ['code barres', 'openfoodfacts'],
    ['observaziuns da spezias', 'gbif'],
    ['National datasets', 'opendata-swiss'],
    ['geo-admin', 'geo-admin'],
  ])('routes %s to %s', async (query, expected) => {
    expect((await find({ query }))[0]?.id).toBe(expected);
  });

  it.each([
    'Next departure from Bern',
    'Nächste Abfahrt Bern',
    'prochain départ Genève',
    'Prossima partenza Bellinzona',
    'Proximas partenzas Turitg',
    'Próxima salida de Berna',
  ])('finds the departure board and its source for %s', async (query) => {
    expect((await find({ query }))[0]?.id).toBe('transport');
    const actions = await call(client, 'swiss_find_actions', { query, limit: 1 });
    expect(actions.structuredContent?.data).toMatchObject([{ action: 'swiss_departures' }]);
  });

  it.each([
    'Firmenregister',
    'Find a company by UID',
    'Firma im Handelsregister suchen',
    'Trouver une entreprise par sa raison sociale',
    'Cerca una azienda per ragione sociale',
    'Tschertgar ina interpresa',
    'Buscar empresa por razón social',
    'commercial register',
  ])('discovers the live Zefix source and action for %s', async (query) => {
    expect((await find({ query }))[0]).toMatchObject({ id: 'zefix', status: 'live' });
    const actions = await call(client, 'swiss_find_actions', { query });
    expect(actions.structuredContent?.data).toMatchObject([{ action: 'swiss_company_lookup' }]);
  });

  it.each([
    'Result of the 9 June 2024 votes in canton Bern',
    'Resultat der Volksabstimmung vom 9. Juni 2024 im Kanton Bern',
    'Résultats de la votation du 9 juin 2024 dans le canton de Berne',
    'Resultados de la votación del 9 de junio de 2024 en Berna',
  ])('discovers federal vote results for %s', async (query) => {
    const actions = await call(client, 'swiss_find_actions', { query });
    expect(actions.structuredContent?.data).toMatchObject([
      { action: 'swiss_federal_vote_results' },
    ]);
  });

  it.each([
    ['tiempo en Zúrich', 'swiss_weather_now'],
    ['¿Cuánto tiempo en tren de Ginebra a Zermatt?', 'swiss_departures'],
    ["prix de l'électricité Lausanne", 'swiss_electricity_spot_price'],
    ['wo kann ich parkieren in Basel', 'swiss_basel_parking'],
    ['Où se garer à Zurich ?', 'swiss_zurich_parking'],
  ])('puts the right action first for %s', async (query, action) => {
    const actions = await call(client, 'swiss_find_actions', { query });
    expect(actions.structuredContent).toHaveProperty(['data', 0, 'action'], action);
  });

  it('limits ranked results by default; browse lists all; filters stay active', async () => {
    const all = await find({ browse: true });
    const max = discoveryLimits.maxSourceMatches;
    expect(await find()).toEqual(all.slice(0, max));
    expect(await find({ live_only: true })).toEqual(
      all.filter(({ status }) => status === 'live').slice(0, max),
    );
    const matching = await find({ query: 'data', browse: true });
    expect(await find({ query: 'data' })).toEqual(matching.slice(0, max));
    expect(all).toMatchObject(sources.map(({ id, url }) => ({ id, url })));
    const group = await find({ category: 'nature', live_only: true, browse: true });
    expect(group.map((s) => s.id)).toEqual(
      sources.filter((s) => s.category === 'nature' && s.status === 'live').map((s) => s.id),
    );
    expect((await find({ query: 'lobbywatch' }))[0]?.status).toBe('catalogue_only');
    expect(await find({ query: 'lobbywatch', live_only: true })).toEqual([]);
    expect(await find({ query: 'qzxvbnm' })).toEqual([]);
  });

  it('returns the usable tool or operation without loading its schema', async () => {
    expect((await find({ query: 'horaire train' }))[0]?.tools).toContain('swiss_departures');
    expect((await find({ query: 'caudal del río' }))[0]?.operations).toContain('latest');
    expect(await find({ query: 'débit' })).toEqual(await find({ query: 'debit' }));
  });
});
