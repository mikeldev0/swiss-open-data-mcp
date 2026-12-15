import { listedActions, type Action } from '@/mcp/sources';

export type DirectoryProfile = 'plugin' | 'claude';

export function isDirectoryProfile(profile: string): profile is DirectoryProfile {
  return profile === 'plugin' || profile === 'claude';
}

type Entry = Pick<Action, 'attribution' | 'citation'> & { title: string };

const geographyAndObservations = new Map<string, Entry>([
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
  ...geographyAndObservations,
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
  [
    'swiss_basel_toilets',
    {
      title: 'Find public toilets in Basel-Stadt',
      attribution:
        'Geodaten Kanton Basel-Stadt, Tiefbauamt, Sanitäre Anlagen (CC BY 4.0: https://creativecommons.org/licenses/by/4.0/). Filtered places and renamed fields.',
    },
  ],
  [
    'swiss_trail_closures',
    {
      title: 'Find reported trail closures and detours',
      attribution:
        'Federal Roads Office FEDRO and cantons, hiking trail closures and detours. Dataset maintained with swisstopo, the Swiss Hiking Federation and SwitzerlandMobility. Absence of a notice does not show that a trail is safe.',
    },
  ],
]);

function reviewedActions(entries: ReadonlyMap<string, Entry>) {
  const tools = new Map<string, { title: string; action: Action }>();
  for (const action of listedActions.full) {
    const entry = entries.get(action.tool);
    if (!entry || tools.has(action.tool)) continue;
    const { title, ...provenance } = entry;
    tools.set(action.tool, { title, action: { ...action, ...provenance } });
  }
  return tools;
}

/** Directory clients only see explicitly reviewed Full actions; never the gateway or feedback. */
const auditedTools = reviewedActions(auditedEntries);
export const directoryTools = { plugin: auditedTools, claude: auditedTools };
