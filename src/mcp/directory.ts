import { listedActions, type Action } from '@/mcp/sources';
import type { Operation } from '@/mcp/sources/operation';
import { directoryPointLayerOperation } from '@/mcp/sources/point-layer';
import { directoryTransport } from '@/mcp/directory-transport';
import { directoryZurichWaste } from '@/mcp/directory-zurich-waste';

type DirectoryPlatform = 'plugin' | 'claude';
export type DirectoryProfile = DirectoryPlatform | `${DirectoryPlatform}-preview`;

export function isDirectoryProfile(profile: string): profile is DirectoryProfile {
  return (
    profile === 'plugin' ||
    profile === 'claude' ||
    profile === 'plugin-preview' ||
    profile === 'claude-preview'
  );
}

/** Only an explicitly opted-in, separate Worker may select a candidate. */
export function directoryProfileForRequest(
  platform: DirectoryPlatform,
  url: string,
  env: unknown,
): DirectoryProfile {
  if (!env || typeof env !== 'object' || !('MCP_DIRECTORY_PREVIEW' in env)) return platform;
  const enabled = env.MCP_DIRECTORY_PREVIEW;
  if (enabled !== platform && enabled !== 'both') return platform;
  const { protocol, hostname } = new URL(url);
  if (
    protocol !== 'https:' ||
    !/^swiss-open-data-preview\.[a-z0-9-]+\.workers\.dev$/.test(hostname)
  )
    return platform;
  return `${platform}-preview`;
}

type Entry = Pick<Action, 'attribution' | 'citation'> & { title: string; variant?: Operation };

const openAiEntries = new Map<string, Entry>([
  ['swiss_geo_search', { title: 'Find Swiss localities and addresses' }],
  ['swiss_elevation', { title: 'Look up ground elevation' }],
  ['swiss_place_names', { title: 'Search the Swiss place name gazetteer' }],
  ['swiss_weather_stations_nearby', { title: 'Find nearby MeteoSwiss stations' }],
  ['swiss_weather_now', { title: 'Get the latest MeteoSwiss observations' }],
]);

const fedlexCredit = {
  citation: 'https://fedlex.data.admin.ch/assets/home/en-CH/01.html',
  attribution:
    'Swiss Federal Chancellery, Fedlex legislative metadata. Not a determination of current law.',
};

// An operation enters this list only after review of its actual API, rights, credit and behavior.
const auditedEntries = new Map<string, Entry>([
  ...openAiEntries,
  [
    'swiss_weather_forecast',
    {
      title: 'Get an hourly forecast for a Swiss municipality',
      attribution:
        'Norwegian Meteorological Institute (MET Norway), Locationforecast 2.0 (CC BY 4.0: https://creativecommons.org/licenses/by/4.0/); municipality coordinates from the Federal Office of Topography swisstopo (https://docs.geo.admin.ch/access-data/search.html).',
    },
  ],
  [
    'swiss_postal_codes',
    {
      title: 'Look up Swiss postcodes and their localities',
      citation: 'https://www.openplzapi.org/en/switzerland/',
      attribution:
        'OpenPLZ API, Swiss postal-code and locality directory (ODbL 1.0: https://opendatacommons.org/licenses/odbl/1-0/). Input datasets: https://www.openplzapi.org/en/sources/.',
    },
  ],
  [
    'swiss_company_lookup',
    {
      title: 'Find an active Swiss legal entity',
      attribution: 'Federal Commercial Registry Office, Zefix (public LINDAS extract).',
    },
  ],
  [
    'swiss_shared_mobility_nearby',
    {
      title: 'Find nearby shared vehicles and stations',
      citation:
        'https://opendata.swiss/en/dataset/standorte-und-verfugbarkeit-von-shared-mobility-angeboten',
      attribution:
        'Swiss Federal Office of Energy, Locations and availability of shared mobility services in real time. Filtered to reported available entries; participating providers only.',
    },
  ],
  [
    'swiss_zurich_toilets',
    { title: 'Find public toilets in Zürich', attribution: 'City of Zürich, ZüriWC (CC0).' },
  ],
  [
    'swiss_sun_times',
    {
      title: 'Get sunrise and sunset times',
      citation: 'https://sunrise-sunset.org/',
      attribution:
        'Sun data by Sunrise-Sunset.org (https://sunrise-sunset.org/). Calculated times, not observations.',
    },
  ],
  ['swiss_federal_act_lookup', { title: 'Find a federal act in Fedlex', ...fedlexCredit }],
  [
    'swiss_federal_act_versions',
    { title: 'Find dated versions of a federal act', ...fedlexCredit },
  ],
  [
    'swiss_household_electricity_tariff',
    {
      title: 'Look up published household electricity tariffs',
      citation: 'https://energy.ld.admin.ch/elcom/electricityprice',
      attribution:
        'Federal Electricity Commission ElCom, Electricity tariff per provider. Published standard household tariffs, not a bill estimate.',
    },
  ],
  [
    'swiss_avalanche_bulletin',
    {
      title: 'Find the official regional SLF avalanche bulletin',
      citation: 'https://www.slf.ch/en/services-and-products/slf-data-service/',
      attribution:
        'WSL Institute for Snow and Avalanche Research SLF, regional summary of the avalanche bulletin (CC BY 4.0: https://creativecommons.org/licenses/by/4.0/). Not an assessment of route safety.',
    },
  ],
  ['swiss_basel_toilets', { title: 'Find public toilets in Basel-Stadt' }],
  ['swiss_trail_closures', { title: 'Find reported trail closures and detours' }],
]);

// Expansion reviewed 2026-12-16: the seven preview candidates plus the public-stop
// transport variants and the City of Zürich waste calendar. Tools without confirmed
// proxy rights or reliable provider behaviour stay out; see docs/directory-preview.md.
const expandedEntries = new Map<string, Entry>([
  ...auditedEntries,
  [
    'swiss_basel_dog_areas',
    {
      title: 'Find signed dog areas in Basel-Stadt',
      citation: 'https://data.bs.ch/explore/dataset/100023/',
      attribution:
        'Kanton Basel-Stadt, Kantonales Veterinäramt, Hundezonen (CC BY 4.0: https://creativecommons.org/licenses/by/4.0/). Published signage only; no promise a dog is always allowed.',
    },
  ],
  [
    'swiss_health_financing',
    {
      title: 'Look up published Swiss health funding totals',
      citation: 'https://opendata.swiss/en/dataset/finanzierung-des-gesundheitswesens1',
      attribution:
        'Swiss Federal Statistical Office (FSO), health-care financing series. Published national aggregates only.',
    },
  ],
  [
    'swiss_municipality_lookup',
    {
      title: 'Look up the Swiss municipality register',
      citation: 'https://opendata.swiss/en/dataset/historisiertes-gemeindeverzeichnis-der-schweiz',
      attribution: 'Swiss Federal Statistical Office (FSO), historic municipality registry.',
    },
  ],
  [
    'swiss_parliament_search',
    {
      title: 'Find Swiss Parliament business',
      citation:
        'https://www.parlament.ch/de/%C3%BCber-das-parlament/fakten-und-zahlen/open-data-web-services',
      attribution:
        'Swiss Parliament open data web service. Independent extract; not a determination of law.',
    },
  ],
  [
    'swiss_food_product',
    {
      title: 'Look up published food product nutrition',
      citation: 'https://world.openfoodfacts.org/',
      attribution:
        'Open Food Facts and contributors (ODbL/DbCL: https://openfoodfacts.github.io/openfoodfacts-server/api/tutorials/license-be-on-the-legal-side/). Check the packaging for allergens; missing labels prove nothing.',
    },
  ],
  [
    'swiss_alemannic_wikipedia',
    {
      title: 'Find Alemannic Wikipedia articles',
      citation: 'https://als.wikipedia.org/',
      attribution:
        'Alemannic Wikipedia contributors (CC BY-SA). Public titles and links only, not official geographic records.',
    },
  ],
  [
    directoryPointLayerOperation.tool,
    { title: 'Look up solar roofs or Swiss building zones', variant: directoryPointLayerOperation },
  ],
  ...[...directoryTransport].map(([tool, { title, action }]): [string, Entry] => [
    tool,
    { title, variant: action },
  ]),
  [
    directoryZurichWaste.action.tool,
    { title: directoryZurichWaste.title, variant: directoryZurichWaste.action },
  ],
]);

// A separate preview must not run a second, independent MET Norway request budget.
const candidateEntries = new Map<string, Entry>(
  [...expandedEntries].filter(([tool]) => tool !== 'swiss_weather_forecast'),
);

function reviewedActions(entries: ReadonlyMap<string, Entry>) {
  const tools = new Map<string, { title: string; action: Action }>();
  for (const action of listedActions.full) {
    const entry = entries.get(action.tool);
    if (!entry || tools.has(action.tool)) continue;
    const { title, variant, ...provenance } = entry;
    tools.set(action.tool, { title, action: { ...action, ...variant, ...provenance } });
  }
  return tools;
}

/** Directory clients only see explicitly reviewed Full actions; never the gateway or feedback. */
const candidateTools = reviewedActions(candidateEntries);
// Zürich toilets timed out again in production on 2026-12-16; keep the existing
// Claude scope with its labelled stale fallback, but do not add it to OpenAI
// until representative live calls succeed consistently.
const pluginEntries = new Map(
  [...expandedEntries].filter(([tool]) => tool !== 'swiss_zurich_toilets'),
);

export const directoryTools = {
  plugin: reviewedActions(pluginEntries),
  claude: reviewedActions(expandedEntries),
  'plugin-preview': candidateTools,
  'claude-preview': candidateTools,
};
