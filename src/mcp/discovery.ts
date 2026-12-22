import { actionPurposes } from '@/i18n/reference';
import { sources, type Source } from '@/mcp/catalog';
import { actions, type Action } from '@/mcp/sources';

// Short intent phrases, not translations of entire source records. New sources are searchable
// by id/name/category/tool/operation without adding an alias. Romansh uses the site's copy.
// Single-word departure terms are specific enough to match without the station name.
const departureTerms =
  'departure|departures|abfahrt|abfahrten|départ|départs|partenza|partenze|partenzas|próxima salida|próximas salidas';
const aliases: Readonly<Record<string, string>> = {
  transport: `train timetable|train departures|next train|bus schedule|zugabfahrten|fahrplan|horaire train|orario treni|partenze treno|salidas de tren|horario autobús|traffic public|tren|${departureTerms}`,
  slf: 'snow conditions|snowpack|schneelage|enneigement|avalanche|avalanches|avalanche danger|lawinenbulletin|lawinengefahr|danger d’avalanche|pericolo valanghe|valanghe|lavinas|privel da lavinas|aludes|avalanchas|alud',
  rivers:
    'river flow|river level|water temperature|abfluss|pegel|wassertemperatur|débit rivière|niveau rivière|portata fiume|livello fiume|caudal río|nivel río|Aare|Rhône|Rhine|Rhein',
  meteoswiss:
    'current weather|air temperature|wetter|lufttemperatur|météo|temperatura aria|meteo attuale|tiempo actual|temperatura aire',
  'met-norway':
    'weather forecast|hourly forecast|wettervorhersage|wetter morgen|prévisions météo|météo demain|previsioni meteo|tempo farà|pronóstico|qué tiempo hará|tiempo mañana|previsiun',
  'open-meteo': 'weather forecast|wettervorhersage|prévisions météo|previsioni meteo|pronóstico',
  openplz:
    'postcode|postal code|postleitzahl|code postal|codice postale|código postal|numers postals',
  'geo-admin':
    'altitude|height|höhe|adresse|indirizzo|altitudine|dirección|altitud|adressas|autezza',
  'geo-layers': 'radon|solar roof|solardach|toit solaire|tetto solare|tejado solar',
  'energy-charts':
    'spot price|electricity price|strompreis|prix électricité|prezzo elettricità|precio electricidad|precio de la electricidad',
  zefix:
    'zefix|company|companies|commercial register|legal name|uid|handelsregister|firmenregister|firmenname|firma|unternehmen|registre du commerce|raison sociale|entreprise|registro di commercio|ragione sociale|azienda|register da commerzi|interpresa|registro mercantil|razón social|empresa',
  parliament: 'parliamentary motion|parlament|parlement|parlamento|moción',
  'shared-mobility':
    'bike sharing|shared bikes|leihvelo|vélo partagé|bici condivisa|bicicleta compartida',
  sun: 'sunrise|sunset|sonnenaufgang|lever du soleil|tramonto|amanecer|uras dal sulegl',
  openfoodfacts:
    'barcode|nutrition label|strichcode|code barres|codice barre|código barras|products alimentars',
  gbif: 'species observations|arten|espèces|specie|especies|observaziuns da spezias',
  openerz:
    'waste collection|abfallkalender|collecte déchets|raccolta rifiuti|recogida basura|recogida de basura',
  'opendata-swiss':
    'national datasets|datenkatalog|catalogue national|catalogo nazionale|catálogo nacional|catalogs da datas avertas',
};

// A question must name an action's domain, not merely a city, provider, or word
// from its description. Keep phrases intact: e.g. "change" is not "taux de change".
const toiletTerms =
  'toilet|toilets|wc|toilette|toilettes|rollstuhlgängig|bagno|bagni|servizi igienici|baño|baños|aseo';
const parkingTerms =
  'parking|free parking|car park|car parks|parking garage|parking spaces|parkhaus|parkhäuser|parkplatz|parkplätze|freie parkplätze|stationnement|places de parc|parking libre|parcheggio|parcheggi|posti liberi|aparcamiento|aparcamientos|aparcar|plazas libres';
const actionAliases: Readonly<Record<string, string>> = {
  swiss_trail_closures:
    'trail closure|hiking trail closed|hiking detour|wegsperrung|wanderweg gesperrt|fermeture sentier|chiusura sentiero|cierre senderos|cierre de senderos|desvío sendero',
  swiss_weather_stations_nearby:
    'nearest weather station|weather stations nearby|nächste wetterstation|station météo proche|stazione meteo vicina|estación meteorológica cercana',
  swiss_municipality_lookup:
    'municipality code|municipality codes|municipal register|gemeindeverzeichnis|bfs nummer|registre des communes|numéro ofs|codice comune|código municipal|registro de municipios',
  swiss_seismic_events:
    'earthquake|earthquakes|seismic events|erdbeben|séisme|séismes|terremoto|terremotos|terratrembel',
  swiss_federal_act_lookup:
    'law|laws|gesetz|gesetze|loi|lois|legge|leggi|ley|leyes|federal legislation|federal constitution|sr number|lei federale|ley federal|bundesgesetz|loi fédérale|lescha federala',
  swiss_federal_act_versions:
    'law versions|consolidated law|version de la ley|fassung des gesetzes|version consolidée|versione consolidata',
  swiss_household_electricity_tariff:
    'strom|household electricity tariff|domestic electricity tariff|tarifa eléctrica doméstica|tarif électrique résidentiel|haushaltsstromtarif|tariffa elettrica domestica',
  swiss_health_financing:
    'public health financing|health expenditure by government|financiación sanitaria pública|financement public de la santé|öffentliche gesundheitsfinanzierung|finanziamento sanitario pubblico',
  swiss_fso_find_table:
    'population|inhabitants|resident population|statistics table|official statistics|stat-tab|how many people live|einwohner|einwohnerzahl|bevölkerung|bevölkerungszahl|wohnbevölkerung|statistiktabelle|habitants|population résidante|tableau statistique|popolazione|abitanti|tabella statistica|población|habitantes|tabla estadística|populaziun|abitants',
  swiss_crypto_quote: 'cryptocurrency quote|precio criptomoneda|kriptokurs|cours cryptomonnaie',
  swiss_transport_fare:
    'train fare|train ticket price|how much is the train|prix du billet|prix du train|fahrpreis|ticketpreis|biglietto del treno|prezzo del biglietto|precio del tren|cuánto cuesta el tren|cuánto cuesta el billete',
  swiss_station_events:
    'arrival board|station arrivals|arrivals|ankunft|ankünfte|arrivées|arrivi|llegadas',
  swiss_transport_locations:
    'station id|stop id|nearby stops|nearest station|nearest stop|gare la plus proche|nächste haltestelle|parada más cercana|stazione più vicina',
  swiss_departures: `train|trains|tram|trams|bus|buses|timetable|bus schedule|zugabfahrten|fahrplan|nächster zug|wann fährt|abfahrtstafel|horaire train|orario treni|partenze treno|prossime partenze|salidas de tren|horario autobús|próximo tren|trenes salen|tren|${departureTerms}`,
  swiss_transport_connections:
    'connection|connections|train journey|route from|train from|train to|how do i get from|comment aller de|comment se rendre de|come arrivo da|wie komme ich von|verbindung|itinéraire|correspondance|collegamento|itinerario|conexión|cómo llego de|cómo voy de|come vado da|co vegn jau da|traffic public',
  swiss_basel_toilets: toiletTerms,
  swiss_zurich_toilets: toiletTerms,
  swiss_basel_dog_areas:
    'dog park|dog zone|dog area|dog areas|off leash|leash zone|hundezone|freilauf|leinenpflicht|zone canine|area cani|zona canina|pipican',
  swiss_basel_rhine_level:
    'rhine level|rhine water level|rhine flow|rhine discharge|level of the rhine|rhein pegel|rheinpegel|rhein wasserstand|rhein abfluss|niveau du rhin|débit du rhin|livello del reno|portata del reno|nivel del rin|caudal del rin',
  swiss_basel_parking: parkingTerms,
  swiss_exchange_rates:
    'exchange rate|exchange rates|currency conversion|how many francs|wie viele franken|combien de francs|quanti franchi|quants francs|cuántos francos|eur chf|eur to chf|usd to chf|euro to franc|wechselkurs|devisenkurs|taux de change|tasso di cambio|tipo de cambio|cambio euro franco',
  swiss_consumer_prices:
    'inflation|consumer prices|cpi|teuerung|landesindex|konsumentenpreise|prix à la consommation|inflazione|prezzi al consumo|inflación|ipc|precios al consumo',
  swiss_policy_rate:
    'interest rate|policy rate|saron|leitzins|taux directeur|tasso guida|tipo de interés|tipo oficial',
  swiss_weather_forecast:
    'forecast|will it rain|will it snow|weather tomorrow|previsión|va a llover|lloverá|temperatura hará|fera-t-il|wird es regnen|meteo domani',
  swiss_weather_now:
    'weather|temperature now|how warm|wie warm|il fait combien|quanto fa caldo|qué temperatura|qué tiempo hace',
  swiss_pollen:
    'pollen|hay fever|pollenflug|heuschnupfen|pollens|rhume des foins|pollini|febbre da fieno|polen|alergia al polen',
  swiss_river_stations: 'gauging station|gauging stations|river station|river stations',
  swiss_river_latest:
    'how warm is the aare|aare temperature|wie warm ist die aare|temperatura del río|water temperature|river temperature|river flow|river level|abfluss|pegel|wassertemperatur|débit rivière|niveau rivière|portata fiume|livello fiume|caudal río|caudal del río|nivel río|nivel del río',
  swiss_postal_codes: 'postcode|postcodes|postal code|zip code|plz|npa|cap',
  swiss_geo_search: 'geocode|geocoding|address lookup|find address|find an address|street address',
  swiss_elevation:
    'elevation|altitude|height above sea level|höhe über meer|altitud|altitudine|autezza',
  swiss_elevation_profile:
    'elevation gain|elevation profile|ascent|descent|höhenprofil|höhenmeter|aufstieg|dénivelé|profil altimétrique|dislivello|profilo altimetrico|desnivel|perfil de elevación',
  swiss_place_names: 'place name|place names|gazetteer|ortsnamen',
  swiss_map_layer_at_point: 'map layer|building zone',
  swiss_shared_mobility_nearby:
    'bike|bikes|velo|velos|bici|bicicleta|shared scooters|shared cars|shared mobility',
  swiss_parliament_search: 'parliament|parliamentary motions',
  swiss_federal_vote_results:
    'votes|popular vote|federal vote|referendum|vote result|vote results|votes in canton|votes in the canton|abstimmung|abstimmungen|volksabstimmung|votation|votations|votazione|votazioni|votación|votaciones|referéndum|referendum federal|votaziun',
  swiss_zurich_waste_calendar:
    'waste calendar|waste|rubbish|trash|garbage|abfall|poubelles|spazzatura|basura|garbage collection|rubbish collection|rubbish collected|trash pickup|abfall abgeholt|déchets|rifiuti|rument|recogen la basura',
  swiss_bitcoin_chf: 'bitcoin|btc',
  swiss_food_product: 'nutri score|allergens',
  swiss_alemannic_wikipedia: 'alemannic wikipedia|alemannische wikipedia',
  swiss_species_count: 'species count|species occurrences',
  swiss_zurich_parking: parkingTerms,
  swiss_zurich_lake_weather:
    'lake zurich|how warm is lake zurich|wie warm ist der zürichsee|lake temperature|lake water temperature|zürichsee|seetemperatur|wassertemperatur see|wind on the lake|lac de zurich|température du lac|lago di zurigo|temperatura del lago|lago de zúrich',
};

// Source intents are only inherited when they describe this particular operation.
// For example, "altitude" must not also match the address search at the same provider.
const aliasSourceByAction: Readonly<Record<string, string>> = {
  swiss_avalanche_bulletin: 'slf',
  swiss_postal_codes: 'openplz',
  swiss_map_layer_at_point: 'geo-layers',
  swiss_shared_mobility_nearby: 'shared-mobility',
  swiss_weather_now: 'meteoswiss',
  swiss_weather_forecast: 'met-norway',
  swiss_electricity_spot_price: 'energy-charts',
  swiss_parliament_search: 'parliament',
  swiss_company_lookup: 'zefix',
  swiss_zurich_waste_calendar: 'openerz',
  swiss_food_product: 'openfoodfacts',
  swiss_species_count: 'gbif',
  swiss_sun_times: 'sun',
};
// Recognize common out-of-scope cities for local-only amenities, not a general gazetteer.
const localPlaces: Readonly<Record<string, string>> = {
  basel: 'basel|basle|bâle|basilea|riehen|bettingen',
  zurich: 'zürich|züri|zuerich|zurigo|turitg',
  bern: 'bern|berne|berna',
  geneva: 'geneva|genève|genf|ginebra|ginevra',
  lausanne: 'lausanne|lausana|losanna',
};
const localScopeBySource: Readonly<Record<string, string>> = {
  basel: 'basel',
  zurich: 'zurich',
  'zurich-parking': 'zurich',
  'zurich-lake-weather': 'zurich',
};

const stopwords = new Set(
  'a an and are as at by for from how i in is it of on or the to what when where which with das der die ein eine im ist und von wo de des du en et le la les ou quel quelle un une al da del della di il per che el las los que hay como cual se su swiss switzerland suisse schweiz suiza svizzera svizra'.split(
    ' ',
  ),
);

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replaceAll('ß', 'ss')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function words(phrase: string): Set<string> {
  return new Set(
    normalize(phrase)
      .split(' ')
      .filter((word) => word && !stopwords.has(word)),
  );
}

interface Entry<T> {
  item: T;
  id: string;
  name: string;
  hints: string[];
  tokens: Set<string>;
}

interface EntryInput<T> {
  item: T;
  id: string;
  name: string;
  fields: string[];
  hintText?: string | undefined;
}

function entry<T>({ item, id, name, fields, hintText = '' }: EntryInput<T>): Entry<T> {
  const hints = hintText.split('|').filter(Boolean).map(normalize);
  return {
    item,
    id: normalize(id),
    name: normalize(name),
    hints,
    tokens: words([...fields, ...hints].join(' ')),
  };
}

const hasPhrase = (padded: string, phrase: string) => padded.includes(' ' + phrase + ' ');

function relevance<T>(e: Entry<T>, query: string, tokens: Set<string>): number {
  if (e.id === query) return 10000;
  if (e.name === query) return 9000;
  let points = 0;
  for (const token of tokens) if (e.tokens.has(token)) points++;
  if (!points) return 0;
  const padded = ' ' + query + ' ';
  const phrase = e.hints.some((hint) => hasPhrase(padded, hint));
  return points + (phrase ? 3 : 0);
}

/** Matching entries, best first; ties keep catalogue order. Without a query, all in order. */
function rank<T>(entries: Entry<T>[], query: string | undefined): T[] {
  const phrase = normalize(query ?? '');
  const tokens = words(phrase);
  return entries
    .map((e) => ({ item: e.item, score: query ? relevance(e, phrase, tokens) : 1 }))
    .filter(({ score }) => score > 0)
    .toSorted((a, b) => b.score - a.score)
    .map(({ item }) => item);
}

const sourceIndex = sources.map((source) =>
  entry({
    item: source,
    id: source.id,
    name: source.name,
    fields: [
      source.name,
      source.id,
      source.category,
      ...(source.tools ?? []),
      ...(source.operations ?? []),
    ],
    hintText: aliases[source.id],
  }),
);

/** Everyday phrases for an action in several languages, separated by "|". The docs search reads them too. */
export function actionPhrases(tool: string): string {
  const source = aliasSourceByAction[tool];
  return [actionAliases[tool], source && aliases[source]].filter(Boolean).join('|');
}

const actionIndex = actions.map((action) => {
  // Even without curated synonyms, new actions are discoverable by their human-readable name.
  const name = action.tool.replace(/^swiss_/, '').replaceAll('_', ' ');
  const hints = [name, actionPhrases(action.tool)].filter(Boolean).join('|');
  const indexed = entry({
    item: action,
    id: action.tool,
    name: action.tool,
    fields: [action.tool, action.description],
    hintText: hints,
  });
  // A copied docs heading selects its own action, even if its words also match another tool.
  const labels = Object.values(actionPurposes[action.tool] ?? {}).map(normalize);
  return { ...indexed, headings: labels.flatMap((label) => [label, label + ' ' + indexed.id]) };
});

const placeHints = Object.entries(localPlaces).map(
  ([place, hints]) => [place, hints.split('|').map(normalize)] as const,
);

export interface DiscoveryFilters {
  query?: string | undefined;
  category?: string | undefined;
  live_only: boolean;
  browse: boolean;
}

/** Rank only matching sources, break ties in catalogue order and never scan URLs or notes. */
export function findSources({ query, category, live_only, browse }: DiscoveryFilters): Source[] {
  const candidates = sourceIndex.filter(
    ({ item }) =>
      (!category || category === item.category) && (!live_only || item.status === 'live'),
  );
  const ranked = rank(candidates, query);
  return browse ? ranked : ranked.slice(0, 5);
}

/** The best actions for a question; every action is backed by a live operation. */
export function findActions(query: string, limit: number): Action[] {
  const phrase = normalize(query);
  const padded = ' ' + phrase + ' ';
  const tokens = words(phrase);
  const places = placeHints
    .filter(([, hints]) => hints.some((hint) => hasPhrase(padded, hint)))
    .map(([place]) => place);

  return actionIndex
    .map((candidate) => {
      if (candidate.id === phrase || candidate.headings.includes(phrase))
        return { candidate, score: 10000 };
      const scope = localScopeBySource[candidate.item.source];
      if (scope && places.length && !places.includes(scope)) return { candidate, score: 0 };
      if (!candidate.hints.some((hint) => hasPhrase(padded, hint))) return { candidate, score: 0 };
      return { candidate, score: relevance(candidate, phrase, tokens) };
    })
    .filter(({ score }) => score > 0)
    .toSorted((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ candidate }) => candidate.item);
}
