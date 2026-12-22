import { parseJson } from '@/lib/json';
import { CallToolRequestParamsSchema } from '@modelcontextprotocol/sdk/types.js';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  actionBody,
  actionDocs,
  actionFacts,
  actionGroups,
  actionPath,
  actionsIndexBody,
  categoryLabels,
  docsPath,
  markdownPage,
  markdownPath,
  params,
} from '@/lib/docs';
import { agents } from '@/lib/agents';
import { installStep } from '@/i18n/install';
import { docsText } from '@/i18n/docs';
import { defaultLocale, locales } from '@/i18n/locales';
import { actionFallback, actionGuidance, actionSummary, actionTitle } from '@/i18n/reference';
import { recordings } from '@/lib/recordings';
import { coreTools } from '@/mcp/names';
import { actions } from '@/mcp/sources';
import { call, connectHttp } from '@test/helpers';

const doc = (tool: string) => {
  const found = actionDocs.find((d) => d.tool === tool);
  if (!found) throw new Error(`no docs for ${tool}`);
  return found;
};

/** Pages of one locale that still show some English, as "locale tool". */
const fallbackPages = (locale: (typeof locales)[number]) =>
  actionDocs.filter((page) => actionFallback(page, locale)).map((page) => `${locale} ${page.tool}`);

describe('action docs', () => {
  it('translate every action into every locale without falling back to English', () => {
    const fallbacks = locales.flatMap(fallbackPages);
    expect(fallbacks).toEqual([]);
  });

  it('uses the exact ID when a new action has no short title yet', () => {
    expect(actionTitle('swiss_future', 'de')).toBe('swiss_future');
  });

  it('give every action one page under a labelled group', () => {
    const tools = actions.map((action) => action.tool).toSorted();
    expect(actionDocs.map((page) => page.tool).toSorted()).toEqual(tools);
    expect(actionDocs.every((d) => d.category in categoryLabels)).toBe(true);
    const grouped = actionGroups.flatMap((group) => group.actions).map((action) => action.tool);
    expect(grouped.toSorted()).toEqual(tools);
  });

  it('list parameters from the input schema, with required ones and limits', () => {
    const departures = params(doc('swiss_departures'));
    expect(departures.map((p) => p.name)).toEqual(Object.keys(doc('swiss_departures').input.shape));
    expect(departures.find((p) => p.name === 'station')).toMatchObject({
      type: 'string',
      required: true,
      details: 'length 1–100',
    });
    expect(departures.find((p) => p.name === 'limit')).toMatchObject({
      type: 'integer',
      required: false,
      details: '1–10. default `5`',
    });
    expect(departures.find((p) => p.name === 'transportations')?.type).toBe('enum[]');
  });

  it.each([
    [
      'swiss_geo_search',
      'bbox_lv95',
      'LV95',
      '[2385000–2935000, 974000–1404000, 2385000–2935000, 974000–1404000]',
    ],
    ['swiss_trail_closures', 'bbox', 'WGS84', '[5.85–10.55, 45.7–47.95, 5.85–10.55, 45.7–47.95]'],
    ['swiss_seismic_events', 'bounds', 'WGS84', '[4–12, 44–50, 4–12, 44–50]'],
  ])('documents the ordered numeric bounds of %s', (tool, name, grid, ranges) => {
    const box = params(doc(tool), 'es').find((param) => param.name === name);
    expect(box?.type).toBe('[number, number, number, number]');
    expect(box?.details).toContain('Oeste, sur, este, norte');
    expect(box?.details).toContain(grid);
    expect(box?.details).toContain(ranges);
  });

  it('show the direct call, and the gateway call for actions outside the core', () => {
    for (const d of actionDocs) {
      const body = actionBody(d);
      expect(body).toContain(`"name": "${d.tool}"`);
      expect(body.includes('"name": "swiss_query_source"')).toBe(!coreTools.includes(d.tool));
      for (const p of d.params) expect(body).toContain(`\`${p.name}\``);
      expect(`${body}${actionFacts(d)}`).not.toMatch(/undefined|\[object/);
    }
  });

  it('cite the source and say how fresh the data is', () => {
    const facts = actionFacts(doc('swiss_departures'));
    expect(facts).toContain('- Freshness: live');
    expect(facts).toContain('(https://transport.opendata.ch/)');
  });

  it('show recorded answers only for recordings whose arguments the action accepts', () => {
    for (const r of recordings) {
      const action = doc(r.tool);
      expect(action.input.safeParse(r.input).success).toBe(true);
      expect(r.rows.every((row) => row.length === r.columns.length)).toBe(true);
      expect(actionBody(action)).toContain(`Recorded on ${r.recordedAt}`);
    }
    expect(actionBody(doc('swiss_basel_toilets'))).not.toContain('Recorded on');
  });

  it('end page addresses in a slash and put the Markdown twin beside them', () => {
    expect(docsPath()).toBe('/docs/');
    expect(actionPath('swiss_departures')).toBe('/docs/actions/swiss_departures/');
    expect(markdownPath(docsPath())).toBe('/docs.md');
    expect(markdownPath(actionPath('swiss_departures'))).toBe('/docs/actions/swiss_departures.md');
  });

  it('write each page as one Markdown document under its title', () => {
    expect(markdownPage('Title', 'Lead.', '', 'Body')).toBe('# Title\n\nLead.\n\nBody\n');
  });
});

const blocks = (text: string) => text.match(/```\w+\n[\s\S]*?\n```/g);

const exampleParams = CallToolRequestParamsSchema.extend({
  arguments: z.record(z.string(), z.json()),
});
const readCall = (block: string) => exampleParams.parse(parseJson(block.slice(8, -4)));

it.each([
  ['swiss_postal_codes', 'https://openplzapi.org/ch/Localities', Response.json([])],
  [
    'swiss_transport_locations',
    'https://transport.opendata.ch/v1/locations',
    Response.json({ stations: [] }),
  ],
  [
    'swiss_municipality_lookup',
    'https://www.agvchapp.bfs.admin.ch/api/communes/snapshot',
    new Response('HistoricalCode,BfsCode,ValidFrom,ValidTo,Level,Parent,Name,ShortName'),
  ],
  [
    'swiss_parliament_search',
    'https://ws.parlament.ch/odata.svc/Business',
    Response.json({ d: [] }),
  ],
] as const)(
  'runs the documented request for %s through its MCP endpoint',
  async (tool, provider, upstream) => {
    const page = doc(tool);
    const isCore = coreTools.includes(tool);
    const requests = blocks(actionBody(page, 'es'))!;
    const request = requests[isCore ? 0 : 1]!;
    const { name, arguments: args } = readCall(request);
    const endpoints: string[] = [];
    const client = await connectHttp(new URL('https://swissdatamcp.ch/mcp'), {
      profile: 'lite',
      fetcher: async (url) => {
        const { origin, pathname } = new URL(String(url));
        endpoints.push(origin + pathname);
        return upstream;
      },
    });
    const result = await call(client, name, args);
    expect(result.isError).toBeUndefined();
    expect(endpoints).toEqual([provider]);
  },
);

const trailSources = {
  en: 'Hiking trail and SwitzerlandMobility route closures and detours',
  de: 'Sperrungen / Umleitungen Wanderwege und Wanderland',
  fr: 'Fermetures et déviations des chemins de randonnée et des itinéraires SuisseMobile',
  it: 'Chiusure e deviazioni di sentieri escursionistici e percorsi SvizzeraMobile',
  rm: 'Serradas e sviaments da sendas e da rutas SvizraMobila',
  es: 'Cierres y desvíos de senderos y rutas de SwitzerlandMobility',
};
const mobilitySources = {
  en: 'Shared mobility services',
  de: 'Sharing-Mobilitätsangebote',
  fr: 'Services de mobilité partagée',
  it: 'Servizi di mobilità condivisa',
  rm: 'Servetschs da mobilitad cuminaivla',
  es: 'Servicios de movilidad compartida',
};

describe.each(locales)('docs in %s', (locale) => {
  const prefix = locale === defaultLocale ? '' : `/${locale}`;

  it('uses the specific citation label without changing the source link or unrelated layers', () => {
    const trails = doc('swiss_trail_closures');
    expect(actionFacts(trails, locale)).toContain(
      `[${trailSources[locale]}](https://opendata.swiss/de/dataset/sperrungen-umleitungen-wanderwege-und-wanderland)`,
    );
    expect(actionFacts(doc('swiss_map_layer_at_point'), locale)).toContain(
      'Federal geodata layers: buildings, solar, zoning and radon',
    );
    expect(actionFacts(doc('swiss_shared_mobility_nearby'), locale)).toContain(
      `[${mobilitySources[locale]}](https://api.sharedmobility.ch/)`,
    );
  });

  it('distinguishes a weather observation from retrieval and explains the fixed examples', () => {
    const observation = doc('swiss_weather_now');
    expect(actionFacts(observation, locale)).toContain(docsText[locale].latestObservation);
    expect(actionBody(observation, locale)).toContain('`time_utc`');
    expect(actionBody(observation, locale)).toContain('`stale_reason`');
    expect(actionBody(doc('swiss_geo_search'), locale)).toContain('Berne');
    expect(actionBody(doc('swiss_place_names'), locale)).toContain('Matterhorn');
    expect(actionBody(doc('swiss_food_product'), locale)).toContain('`*_100g`');
    expect(actionSummary(doc('swiss_parliament_search'), locale)).toContain('19.050');
  });

  it('keeps each client’s setup blocks copyable and identical across translations', () => {
    const url = 'https://example.org/mcp';
    for (const agent of agents) {
      const step = installStep(agent.id, locale, url);
      const code = blocks(step);
      expect(code?.join('\n')).toContain(url);
      if (locale !== defaultLocale)
        expect(code).toEqual(blocks(installStep(agent.id, defaultLocale, url)));
      expect(step).not.toMatch(/\{\w+\}/);
    }
  });

  it('guides Muse users through the tested setup and conditional fallback in their language', () => {
    const agent = agents.find((candidate) => candidate.id === 'meta-muse')!;
    const url = 'https://swissdatamcp.ch/mcp';
    const guide = installStep(agent.id, locale, url);
    expect(agent.tested).toBe(true);
    expect(guide).toContain('2026');
    expect(guide).toContain(`(${prefix}/#http-access)`);
    if (locale !== defaultLocale) expect(guide).not.toBe(installStep(agent.id, defaultLocale, url));
  });

  it('shows a localized, undated forecast example', () => {
    const action = doc('swiss_weather_forecast');
    const { input, note } = actionGuidance[action.tool]!;
    expect(action.input.safeParse(input).success).toBe(true);
    expect(actionFallback(action, locale)).toBeUndefined();
    const body = actionBody(action, locale);
    expect(body).toContain(note[locale]);
    expect(body).toContain('"end_hour": 18');
    expect(body).toContain('missing_hours');
    expect(body).not.toContain('2026-12-14');
    if (locale !== defaultLocale) expect(note[locale]).not.toBe(note.en);
  });

  it('uses a runnable SLF example without publishing stale danger levels', () => {
    const action = doc('swiss_avalanche_bulletin');
    expect(actionFallback(action, locale)).toBeUndefined();
    const { input, note } = actionGuidance[action.tool]!;
    expect(action.input.safeParse(input).success).toBe(true);
    const body = actionBody(action, locale);
    expect(body).toContain(note[locale]);
    expect(body).toContain('46.802');
    expect(body).not.toContain('dangerRatings');
    if (locale !== defaultLocale) expect(note[locale]).not.toBe(note.en);
  });

  it('explains how old a Coinbase reference price can be', () => {
    for (const tool of ['swiss_crypto_quote', 'swiss_bitcoin_chf']) {
      const action = doc(tool);
      const { note } = actionGuidance[action.tool]!;
      expect(actionBody(action, locale)).toContain(note[locale]);
      expect(note[locale]).toContain('Coinbase');
      expect(note[locale]).toContain('`updated`');
      if (locale !== defaultLocale) expect(note[locale]).not.toBe(note.en);
    }
  });

  it('leads with a localized purpose and keeps the complete tool ID before the brand', () => {
    for (const { tool } of actionDocs) {
      const title = actionTitle(tool, locale);
      expect(title.split(' · ')).toEqual([expect.stringMatching(/^\S.*\S$/), tool]);
      expect(`${title} · Swiss Open Data MCP`.length).toBeLessThanOrEqual(80);
      if (locale !== defaultLocale) expect(title).not.toBe(actionTitle(tool, defaultLocale));
    }
  });

  it('shows schema formats, keeping month alternatives within one Markdown cell', () => {
    const food = actionBody(doc('swiss_food_product'), locale);
    const rates = actionBody(doc('swiss_exchange_rates'), locale);
    expect(food).toContain(docsText[locale].format + ' `^\\d{8,14}$`');
    expect(rates).toContain('`^\\d{4}-(0[1-9]\\|1[0-2])$`');
    expect(actionBody(doc('swiss_transport_connections'), locale)).toContain(
      docsText[locale].format + ' date',
    );
  });

  it('labels placeholder requests and validates unmarked examples against the tool schema', () => {
    for (const action of actionDocs) {
      const body = actionBody(action, locale);
      const request = blocks(body)?.[0];
      expect(request).toBeDefined();
      const { name, arguments: args } = readCall(request!);
      expect(name).toBe(action.tool);
      const template = Object.values(args).some(
        (value) => typeof value === 'string' && /^<[^>]+>$/.test(value),
      );
      expect(body.includes(docsText[locale].callTemplate)).toBe(template);
      if (!template) expect(action.input.safeParse(args).success).toBe(true);
    }
  });

  it('keeps canonical slugs, nonempty summaries and the same calls', () => {
    const overview = actionsIndexBody(locale);
    if (locale === defaultLocale) expect(actionsIndexBody()).toBe(overview);
    expect(markdownPath(docsPath('index', locale))).toBe(`${prefix}/docs.md`);
    for (const action of actionDocs) {
      const summary = actionSummary(action, locale);
      expect(summary.trim()).not.toBe('');
      expect(overview).toContain(summary);
      expect(overview).toContain(`(${prefix}/docs/actions/${action.tool}/)`);
      expect(blocks(actionBody(action, locale))).toEqual(blocks(actionBody(action)));
    }
  });
});

describe('action translation notice', () => {
  const departures = doc('swiss_departures');
  const newAction = { ...departures, tool: 'swiss_new_action' };

  it('uses the English summary only when a translation is missing', () => {
    expect(actionSummary(newAction, 'es')).toBe(newAction.description);
    expect(actionFallback(newAction, 'es')).toBe('summary');
    expect(actionFallback(newAction, 'en')).toBeUndefined();
  });

  it('distinguishes English details from an untranslated summary', () => {
    const input = departures.input.extend({ platform: z.string().describe('Platform at arrival') });
    const mixed = { ...departures, input, params: params({ ...departures, input }) };
    expect(actionFallback(mixed, 'es')).toBe('details');
    expect(actionBody(mixed, 'es')).toContain('Platform at arrival');
    expect(actionFallback({ ...departures, coverage: 'New coverage' }, 'es')).toBe('details');
  });

  it('ignores technical identifiers and explicit identical translations such as French Train', () => {
    for (const locale of locales) {
      expect(actionFallback(departures, locale)).toBeUndefined();
      expect(actionFallback(doc('swiss_exchange_rates'), locale)).toBeUndefined();
    }
  });
});
