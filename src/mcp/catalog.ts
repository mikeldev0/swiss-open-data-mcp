import { alemannicWikipediaUrl, energyChartsSource, openFoodFactsUrl } from '@/constants/providers';
import { geoSearchDocs } from '@/mcp/geo';
import { adapters } from '@/mcp/sources';

/** [id, name, citation URL, core tools (comma separated), note] */
type Row = [id: string, name: string, url: string, tools?: string, note?: string];

export interface Source {
  id: string;
  category: string;
  name: string;
  url: string;
  status: 'live' | 'catalogue_only';
  tools?: string[];
  operations?: string[];
  note?: string;
}

const groups: Record<string, Row[]> = {
  geography: [
    [
      'openplz',
      'OpenPLZ Switzerland',
      'https://openplzapi.org/en/switzerland',
      'swiss_postal_codes',
    ],
    [
      'geo-admin',
      'Federal geoportal search and elevation',
      'https://api3.geo.admin.ch/',
      'swiss_geo_search, swiss_elevation, swiss_elevation_profile',
    ],
    [
      'nominatim',
      'OpenStreetMap Nominatim',
      'https://operations.osmfoundation.org/policies/nominatim/',
      '',
      'Public instance restrictions; not proxied.',
    ],
    ['ortsnamen', 'Swiss place names', geoSearchDocs],
    ['municipalities', 'Official municipality directory', 'https://www.agvchapp.bfs.admin.ch/'],
    [
      'geo-layers',
      'Federal geodata layers: buildings, solar, zoning and radon',
      'https://docs.geo.admin.ch/',
    ],
    ['geodienste', 'Cantonal geodata including parcels', 'https://geodienste.ch/'],
  ],
  mobility: [
    [
      'transport',
      'Swiss public transport',
      'https://transport.opendata.ch/',
      'swiss_departures, swiss_transport_connections',
    ],
    [
      'sbb',
      'SBB open data',
      'https://data.sbb.ch/',
      'swiss_catalog_search, swiss_open_dataset_records',
    ],
    ['charging', 'Federal portal: charge points', 'https://data.geo.admin.ch/'],
    ['shared-mobility', 'Shared mobility services', 'https://api.sharedmobility.ch/'],
    ['zurich-parking', 'Zürich car park guidance', 'https://www.pls-zh.ch/'],
  ],
  nature: [
    [
      'met-norway',
      'MET Norway Locationforecast',
      'https://api.met.no/weatherapi/locationforecast/2.0/documentation',
    ],
    [
      'meteoswiss',
      'MeteoSwiss station measurements',
      'https://opendatadocs.meteoswiss.ch/a-data-groundbased/a1-automatic-weather-stations',
    ],
    [
      'open-meteo',
      'Forecast with MeteoSwiss models',
      'https://open-meteo.com/en/docs/meteoswiss-api',
      '',
      'Check non-commercial terms or configure a licensed endpoint; not proxied.',
    ],
    ['meteoalarm', 'Weather warnings', 'https://feeds.meteoalarm.org/'],
    ['slf', 'WSL Institute for Snow and Avalanche Research SLF', 'https://www.slf.ch/'],
    ['earthquakes', 'Swiss Seismological Service', 'https://www.seismo.ethz.ch/'],
    ['rivers', 'Hydrology and river temperatures', 'https://api.existenz.ch/'],
    ['lakes', 'Swiss lake temperatures', 'https://alplakes.eawag.ch/'],
    [
      'zurich-lake-weather',
      'Lake Zürich weather stations (Wasserschutzpolizei)',
      'https://data.stadt-zuerich.ch/dataset/sid_wapo_wetterstationen',
    ],
    ['glaciers', 'Swiss glacier monitoring', 'https://glamos.ch/'],
    [
      'gbif',
      'Biodiversity observations',
      'https://www.gbif.org/developer/summary',
      '',
      'Aggregates only; consult dataset licences and cite the original records.',
    ],
    ['sun', 'Sunrise and sunset', 'https://sunrise-sunset.org/api', '', 'Attribution required.'],
  ],
  energy: [
    ['energy-charts', 'Electricity mix and spot prices', energyChartsSource],
    ['energy-dashboard', 'Federal energy dashboard', 'https://energiedashboard.ch/'],
    ['elcom', 'Electricity tariffs by municipality', 'https://www.strompreis.elcom.admin.ch/'],
    [
      'vese-pvtarif',
      'Solar feed-in tariffs by municipality (VESE)',
      'https://www.vese.ch/pvtarif/',
      '',
      'API access is granted by email; not proxied.',
    ],
  ],
  government: [
    ['fedlex', 'Federal legislation', 'https://fedlex.data.admin.ch/'],
    ['parliament', 'Federal Parliament', 'https://www.parlament.ch/'],
    ['openparldata', 'Cantonal and local parliaments', 'https://openparldata.ch/'],
    ['swissvotes', 'Swiss votes since 1848', 'https://swissvotes.ch/'],
    [
      'votes',
      'Federal popular vote results (FSO)',
      'https://opendata.swiss/en/dataset/echtzeitdaten-am-abstimmungstag-zu-eidgenoessischen-abstimmungsvorlagen',
    ],
    ['lobbywatch', 'Lobbying transparency', 'https://lobbywatch.ch/'],
    ['entscheidsuche', 'Court decisions', 'https://entscheidsuche.ch/'],
    ['opencaselaw', 'Court decisions and legislation', 'https://opencaselaw.ch/'],
    ['official-gazette', 'Official gazettes', 'https://amtsblattportal.ch/'],
  ],
  economy: [
    ['uid', 'Business identifier directory', 'https://www.uid.admin.ch/'],
    ['simap', 'Public procurement', 'https://simap.ch/'],
    ['tax', 'Federal tax calculator', 'https://swisstaxcalculator.estv.admin.ch/'],
    [
      'zefix',
      'Zefix',
      'https://www.zefix.admin.ch/',
      '',
      'Active-entity extract from the Federal Commercial Registry Office via LINDAS; not a certified extract.',
    ],
    ['snb', 'National Bank statistics', 'https://data.snb.ch/'],
    ['coinbase', 'Cryptocurrency reference prices (Coinbase)', 'https://www.coinbase.com/'],
  ],
  everyday: [
    ['openerz', 'Municipal waste calendars (OpenERZ)', 'https://openerz.metaodi.ch/'],
    [
      'openfoodfacts',
      'Food product nutrition',
      openFoodFactsUrl,
      '',
      'Open Food Facts attribution and downstream licence conditions apply.',
    ],
    ['food-composition', 'Swiss food composition database', 'https://naehrwertdaten.ch/'],
    [
      'swissmedic',
      'Swissmedic open data',
      'https://ogd.swissmedic.cloud/',
      '',
      'Source catalogue only; no medical advice.',
    ],
    ['srg', 'Swiss radio and TV developer portal', 'https://developer.srgssr.ch/'],
  ],
  data: [
    ['bfs', 'Federal Statistical Office tables', 'https://www.pxweb.bfs.admin.ch/'],
    [
      'opendata-swiss',
      'Swiss public data catalogue',
      'https://opendata.swiss/',
      'swiss_catalog_search',
    ],
    [
      'basel-landschaft',
      'Basel-Landschaft data',
      'https://data.bl.ch/',
      'swiss_catalog_search, swiss_open_dataset_records',
    ],
    [
      'thurgau',
      'Thurgau data',
      'https://data.tg.ch/',
      'swiss_catalog_search, swiss_open_dataset_records',
    ],
    ['zug', 'Zug data', 'https://data.zg.ch/'],
  ],
  local: [
    [
      'zurich',
      'Zürich datasets: dogs, fountains, benches, trees, WCs and pools',
      'https://data.stadt-zuerich.ch/',
      'swiss_catalog_search, swiss_open_dataset_records',
    ],
    [
      'basel',
      'Basel datasets: dogs, WCs, Rhine level, car parks, roadworks and markets',
      'https://data.bs.ch/',
      'swiss_catalog_search, swiss_open_dataset_records',
    ],
    [
      'st-gallen',
      'St. Gallen datasets including dog waste bins',
      'https://daten.stadt.sg.ch/',
      'swiss_catalog_search, swiss_open_dataset_records',
    ],
    [
      'overpass',
      'OpenStreetMap POIs: fondue, raclette, fuel, post offices and more',
      'https://overpass-turbo.eu/',
      '',
      'Public shared endpoint not proxied.',
    ],
    ['als-wikipedia', 'Alemannic Wikipedia', alemannicWikipediaUrl],
    ['musicbrainz', 'MusicBrainz music catalogue', 'https://musicbrainz.org/'],
    [
      'commons',
      'Wikimedia Commons: Swiss cows',
      'https://commons.wikimedia.org/wiki/Category:Cows_in_Switzerland',
    ],
  ],
};
// Status is derived: a source is live when a core tool or an adapter serves it.
export const sources: Source[] = Object.entries(groups).flatMap(([category, rows]) =>
  rows.map(([id, name, url, tools, note]): Source => {
    const operations = Object.keys(adapters[id] ?? {});
    const coreTools = tools ? tools.split(', ') : [];
    return {
      id,
      category,
      name,
      url,
      status: coreTools.length > 0 || operations.length > 0 ? 'live' : 'catalogue_only',
      ...(coreTools.length > 0 && { tools: coreTools }),
      ...(operations.length > 0 && { operations }),
      ...(note && { note }),
    };
  }),
);
