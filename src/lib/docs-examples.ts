import { swissTimeZone } from '@/constants/swiss';
import { commute, waste } from '@/lib/demo';
import type { RequestExample } from '@/lib/mcp-example';
import { findActionsTool, queryTool } from '@/mcp/names';

type Input = RequestExample['params']['arguments'];

// A public example is an opt-in, not every operation that happens to be registered.
export const company = { query: 'Swisscom AG', limit: 1 };
export const departures = { station: 'Zürich HB', limit: 3 };
export const forecast = { locality: 'Zürich', hour: 15, end_hour: 18 };
export const bulletin = { latitude: 46.802, longitude: 9.835, language: 'en' };
export const findCompany = {
  name: findActionsTool,
  arguments: { query: 'swiss_company_lookup', limit: 3 },
};

const bern = { latitude: 46.94655, longitude: 7.4442 };
const basel = { latitude: 47.5547, longitude: 7.5903 };
const examples = new Map<string, RequestExample>();

// Pin the exact gateway route too. Tests check it against the catalogue; the browser
// need not import any provider adapters, or trust the contents of a code block.
function example(name: string, args: Input, ...gateway: [] | [source: string, operation: string]) {
  examples.set(name, { profile: 'full', params: { name, arguments: args } });
  if (!gateway.length) return;
  const [source, operation] = gateway;
  examples.set('lite:' + name, {
    profile: 'lite',
    params: { name: queryTool, arguments: { source, operation, params: args } },
  });
}

example('swiss_postal_codes', { postcode: '8001' });
example('swiss_geo_search', { query: 'Bern', kind: 'localities', limit: 2 });
example('swiss_elevation', { easting: 2600000, northing: 1200000 });
example(
  'swiss_elevation_profile',
  {
    points: [
      { latitude: 46.62476, longitude: 8.02884 },
      { latitude: 46.58469, longitude: 7.96068 },
    ],
    samples: 5,
  },
  'geo-admin',
  'elevation_profile',
);
example('swiss_departures', departures);
example(commute.tool, commute.input);
example('swiss_company_lookup', company, 'zefix', 'search');
example('swiss_federal_act_lookup', { identifier: '101', language: 'de' }, 'fedlex', 'act');
example(
  'swiss_federal_act_versions',
  { eli: 'eli/cc/1999/404', through: '2024-03-03', limit: 2 },
  'fedlex',
  'versions',
);
example(
  'swiss_health_financing',
  { year: 2022, funding_source: 'cantons' },
  'bfs',
  'health_financing',
);
example(
  'swiss_fso_find_table',
  { query: 'population commune', language: 'en', limit: 3 },
  'bfs',
  'find_table',
);
example(
  'swiss_fso_read_table',
  {
    table: 'px-x-0102020000_201',
    language: 'en',
    selection: {
      Jahr: ['2024'],
      'Kanton (-) / Bezirk (>>) / Gemeinde (......)': ['0'],
      'Demografische Komponente': ['16'],
    },
  },
  'bfs',
  'read_table',
);
example(
  'swiss_household_electricity_tariff',
  { municipality_id: 261, year: 2025, category: 'H4' },
  'elcom',
  'household',
);
example('swiss_alemannic_wikipedia', { query: 'Zürich', limit: 2 }, 'als-wikipedia', 'search');
example(
  'swiss_food_product',
  { barcode: '7613035974685', include_allergens: true },
  'openfoodfacts',
  'product',
);
example(
  'swiss_parliament_search',
  { business_number: '19.050', language: 'DE', limit: 1 },
  'parliament',
  'search_business',
);
example(
  'swiss_federal_vote_results',
  { date: '2024-06-09', canton: 'BE', language: 'en' },
  'votes',
  'federal_results',
);
example('swiss_municipality_lookup', { bfs_code: '261' }, 'municipalities', 'search');
example('swiss_sun_times', { ...bern, timezone: swissTimeZone }, 'sun', 'times');
example('swiss_place_names', { query: 'Matterhorn', limit: 2 }, 'ortsnamen', 'search');
example(
  'swiss_weather_stations_nearby',
  { ...bern, canton: 'BE', limit: 2 },
  'meteoswiss',
  'nearest_stations',
);
example(
  'swiss_basel_dog_areas',
  { ...basel, radius_m: 3000, rule: 'off_leash', limit: 2 },
  'basel',
  'dog_areas',
);
example(
  'swiss_weather_now',
  { station: 'SMA', variables: ['temperature_c', 'humidity_percent'] },
  'meteoswiss',
  'current',
);
example('swiss_weather_forecast', forecast, 'met-norway', 'hourly_forecast');
example('swiss_pollen', { station: 'Zürich' }, 'meteoswiss', 'pollen');
example(
  'swiss_trail_closures',
  { bbox: [7.6, 46.4, 8.05, 46.76], language: 'en', limit: 2 },
  'geo-layers',
  'trail_closures',
);
example(
  'swiss_shared_mobility_nearby',
  { latitude: 47.378177, longitude: 8.540192, radius_m: 550, limit: 2 },
  'shared-mobility',
  'nearby',
);
example('swiss_map_layer_at_point', { layer: 'solar_roof', ...bern }, 'geo-layers', 'at_point');
example('swiss_avalanche_bulletin', bulletin, 'slf', 'bulletin');
example('swiss_basel_toilets', { ...basel, radius_m: 1500, limit: 2 }, 'basel', 'toilets_nearby');
example('swiss_basel_rhine_level', { hours: 3 }, 'basel', 'rhine_level');
example('swiss_basel_parking', { ...basel, limit: 3 }, 'basel', 'parking');
example(
  'swiss_station_events',
  { station: 'Bern', type: 'arrival', transportations: ['train'], limit: 2 },
  'transport',
  'station_events',
);
example(
  'swiss_transport_locations',
  { query: 'Lausanne', type: 'station', limit: 2 },
  'transport',
  'locations',
);
example(waste.tool, waste.input, 'openerz', 'waste_calendar');

example(
  'swiss_zurich_toilets',
  { latitude: 47.378177, longitude: 8.540192, radius_m: 1000, limit: 2 },
  'zurich',
  'toilets_nearby',
);
example('swiss_river_stations', { query: 'Aare', limit: 2 }, 'rivers', 'stations');
example('swiss_river_latest', { station: '2091' }, 'rivers', 'latest');
example(
  'swiss_zurich_parking',
  { latitude: 47.3779, longitude: 8.5403, only_open: true, limit: 3 },
  'zurich-parking',
  'free_spaces',
);
example('swiss_zurich_lake_weather', {}, 'zurich-lake-weather', 'latest');
example('swiss_species_count', { taxon_key: 212 }, 'gbif', 'species_count');
example('swiss_electricity_spot_price', {}, 'energy-charts', 'spot_price');
example('swiss_exchange_rates', { currency: 'EUR', months: 2 }, 'snb', 'exchange_rates');
example('swiss_consumer_prices', { months: 2 }, 'snb', 'consumer_prices');
example('swiss_policy_rate', {}, 'snb', 'policy_rate');
example('swiss_crypto_quote', { coin_id: 'btc-bitcoin' }, 'coinbase', 'ticker');
example('swiss_bitcoin_chf', {}, 'coinbase', 'bitcoin_chf');
example('swiss_seismic_events', { min_magnitude: 1, limit: 2 }, 'earthquakes', 'events');
example(
  'swiss_transport_fare',
  { from: 'Zürich HB', to: 'Winterthur' },
  'transport',
  'fare_for_itinerary',
);
examples.set(findActionsTool, { profile: 'lite', params: findCompany });

export const queryCompany = examples.get('lite:swiss_company_lookup')!.params;
export const exampleById = (id: string) => examples.get(id);
export const exampleIds = () => [...examples.keys()];

const ids = new Map(
  Array.from(examples, ([id, { params }]) => [JSON.stringify(params, null, 2), id]),
);
export const exampleId = (code: string) => ids.get(code.trim());
