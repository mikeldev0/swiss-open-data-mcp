import { alemannicWikipediaUrl } from '@/constants/providers';
import { listedActions, type Action } from '@/mcp/sources';
import type { Operation } from '@/mcp/sources/operation';
import { directoryPointLayerOperation } from '@/mcp/sources/point-layer';
import { directoryEmsc } from '@/mcp/sources/emsc';
import { directoryElevation } from '@/mcp/sources/elevation';
import { directoryRiverStations } from '@/mcp/directory-river-stations';
import { directorySpotPrice } from '@/mcp/directory-spot-price';
import { directoryStationEvents, directoryTransport } from '@/mcp/directory-transport';
import { directoryZurichWaste } from '@/mcp/directory-zurich-waste';

type DirectoryPlatform = 'plugin' | 'claude';
type DirectoryBindings = Cloudflare.Env | { readonly MCP_DIRECTORY_PREVIEW?: string };
export type DirectoryProfile = keyof typeof directoryTools;

export function isDirectoryProfile(profile: string): profile is DirectoryProfile {
  return Object.hasOwn(directoryTools, profile);
}

/** Only an explicitly opted-in, separate Worker may select a candidate. */
export function directoryProfileForRequest(
  platform: DirectoryPlatform,
  url: string,
  env: DirectoryBindings,
): DirectoryProfile {
  if (!('MCP_DIRECTORY_PREVIEW' in env)) return platform;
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

type Entry = Pick<Action, 'attribution' | 'citation'> & {
  title: string;
  variant?: Operation;
  notice?: string;
};

const openAiEntries = new Map<string, Entry>([
  ['swiss_geo_search', { title: 'Find Swiss localities and addresses' }],
  // Directories keep the reviewed LV95-only schema; WGS84 input is Lite and Full only.
  ['swiss_elevation', { title: 'Look up ground elevation', variant: directoryElevation }],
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

// Reviewed directory tools. Tools without confirmed proxy rights or reliable
// provider behaviour stay out; see docs/directories.md.
const expandedEntries = new Map<string, Entry>([
  ...auditedEntries,
  ['swiss_basel_rhine_level', { title: 'Get observed Rhine levels at Basel-Rheinhalle' }],
  ['swiss_zurich_lake_weather', { title: 'Get station observations on Lake Zürich' }],
  [
    'swiss_basel_dog_areas',
    {
      title: 'Find signed dog areas in Basel-Stadt',
      notice: 'Published signage only; no promise a dog is always allowed.',
    },
  ],
  [
    'swiss_health_financing',
    {
      title: 'Look up published Swiss health funding totals',
      notice: 'Published national aggregates only.',
    },
  ],
  ['swiss_municipality_lookup', { title: 'Look up the Swiss municipality register' }],
  [
    'swiss_parliament_search',
    {
      title: 'Find Swiss Parliament business',
      notice: 'This is not a determination of law.',
    },
  ],
  [
    'swiss_food_product',
    {
      title: 'Look up published food product nutrition',
      notice: 'Check the packaging for allergens; missing labels prove nothing.',
    },
  ],
  [
    'swiss_alemannic_wikipedia',
    {
      title: 'Find Alemannic Wikipedia articles',
      citation: alemannicWikipediaUrl,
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
    directoryStationEvents.action.tool,
    { title: directoryStationEvents.title, variant: directoryStationEvents.action },
  ],
  [
    directoryZurichWaste.action.tool,
    { title: directoryZurichWaste.title, variant: directoryZurichWaste.action },
  ],
]);

// A separate preview must not run a second, independent MET Norway request budget.
const candidateEntries = new Map<string, Entry>(
  [...expandedEntries].filter(([tool]) => tool !== 'swiss_weather_forecast'),
);

candidateEntries.set(directorySpotPrice.tool, {
  title: "Get today's Swiss day-ahead electricity prices",
  variant: directorySpotPrice,
});

function reviewedActions(entries: ReadonlyMap<string, Entry>) {
  const tools = new Map<string, { title: string; action: Action; openWorldHint?: boolean }>();
  for (const action of listedActions.full) {
    const entry = entries.get(action.tool);
    if (!entry || tools.has(action.tool)) continue;
    const { title, variant, notice, ...provenance } = entry;
    const reviewed = { ...action, ...variant, ...provenance };
    if (notice) reviewed.attribution = [reviewed.attribution, notice].filter(Boolean).join(' ');
    tools.set(action.tool, { title, action: reviewed });
  }
  return tools;
}

const candidateTools = reviewedActions(candidateEntries);

// These sources must not inherit Full's SED or Existenz metadata.
function addDirectoryOnlyTools(tools: ReturnType<typeof reviewedActions>) {
  tools.set(directoryEmsc.action.tool, directoryEmsc);
  tools.set(directoryRiverStations.tool, {
    title: 'Search published Swiss gauging stations',
    action: { ...directoryRiverStations, source: 'foen', operation: 'stations' },
    openWorldHint: false,
  });
  return tools;
}

const claudeTools = addDirectoryOnlyTools(reviewedActions(expandedEntries));
addDirectoryOnlyTools(candidateTools);

// Zürich toilets timed out again in production on 2026-12-16; keep the existing
// Claude scope with its labelled stale fallback, but do not add it to OpenAI
// until representative live calls succeed consistently.
const pluginTools = new Map(claudeTools);
pluginTools.delete('swiss_zurich_toilets');

// The isolated Muse review does not have a shared MET budget. No new operation
// becomes eligible just because it entered another client's directory.
const museReview = new Set([
  'swiss_alemannic_wikipedia',
  'swiss_avalanche_bulletin',
  'swiss_basel_dog_areas',
  'swiss_basel_toilets',
  'swiss_company_lookup',
  'swiss_departures',
  'swiss_elevation',
  'swiss_federal_act_lookup',
  'swiss_federal_act_versions',
  'swiss_food_product',
  'swiss_geo_search',
  'swiss_health_financing',
  'swiss_household_electricity_tariff',
  'swiss_map_layer_at_point',
  'swiss_municipality_lookup',
  'swiss_parliament_search',
  'swiss_place_names',
  'swiss_postal_codes',
  'swiss_shared_mobility_nearby',
  'swiss_sun_times',
  'swiss_trail_closures',
  'swiss_transport_connections',
  'swiss_weather_now',
  'swiss_weather_stations_nearby',
  'swiss_zurich_waste_calendar',
]);

export const directoryTools = {
  'muse-preview': reviewedActions(
    new Map([...expandedEntries].filter(([id]) => museReview.has(id))),
  ),
  plugin: pluginTools,
  claude: claudeTools,
  'plugin-preview': candidateTools,
  'claude-preview': candidateTools,
};
