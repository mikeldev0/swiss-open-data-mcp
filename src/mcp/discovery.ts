import { sources, type Source } from './catalog';
import { actions, type Action } from './sources';

// Short intent phrases, not translations of entire source records. New sources are searchable
// by id/name/category/tool/operation without adding an alias. Romansh uses the site's copy.
const aliases: Readonly<Record<string, string>> = {
  transport:
    'train timetable|train departures|next train|bus schedule|zugabfahrten|fahrplan|horaire train|départs|orario treni|partenze treno|salidas de tren|horario autobús|traffic public|tren',
  rivers:
    'river flow|river level|water temperature|abfluss|pegel|wassertemperatur|débit rivière|niveau rivière|portata fiume|livello fiume|caudal río|nivel río|Aare|Rhône|Rhine|Rhein',
  meteoswiss:
    'current weather|air temperature|wetter|lufttemperatur|météo|temperatura aria|meteo attuale|tiempo actual|temperatura aire',
  'open-meteo': 'weather forecast|wettervorhersage|prévisions météo|previsioni meteo|pronóstico',
  openplz:
    'postcode|postal code|postleitzahl|code postal|codice postale|código postal|numers postals',
  'geo-admin':
    'altitude|height|höhe|adresse|indirizzo|altitudine|dirección|altitud|adressas|autezza',
  'geo-layers': 'radon|solar roof|solardach|toit solaire|tetto solare|tejado solar',
  'energy-charts':
    'spot price|electricity price|strompreis|prix électricité|prezzo elettricità|precio electricidad',
  parliament: 'parliamentary motion|parlament|parlement|parlamento|moción',
  'shared-mobility':
    'bike sharing|shared bikes|leihvelo|vélo partagé|bici condivisa|bicicleta compartida',
  sun: 'sunrise|sunset|sonnenaufgang|lever du soleil|tramonto|amanecer|uras dal sulegl',
  openfoodfacts:
    'barcode|nutrition label|strichcode|code barres|codice barre|código barras|products alimentars',
  gbif: 'species observations|arten|espèces|specie|especies|observaziuns da spezias',
  openerz: 'waste collection|abfallkalender|collecte déchets|raccolta rifiuti|recogida basura',
  'opendata-swiss':
    'national datasets|datenkatalog|catalogue national|catalogo nazionale|catálogo nacional|catalogs da datas avertas',
};

// Per-action intents, so the finder can tell apart actions of one source (departures vs
// connections). Keyed by tool name; the source aliases above still apply to every action.
const actionAliases: Readonly<Record<string, string>> = {
  swiss_departures:
    'next train|next departures|departure board|abfahrten|nächster zug|wann fährt|abfahrtstafel|prochains départs|tableau des départs|prossime partenze|próximas salidas|próximo tren',
  swiss_transport_connections:
    'connection|journey|route from|how do i get|verbindung|von nach|itinéraire|correspondance|collegamento|itinerario|conexión|cómo llego',
  swiss_basel_toilets:
    'toilet|public toilet|accessible toilet|wheelchair toilet|wc|toilette|rollstuhlgängig|toilettes accessibles|bagno|servizi igienici|baño|baño accesible|aseo',
  swiss_zurich_toilets:
    'toilet zurich|toilet in zurich|zürich wc|züri wc|toilette zürich|toilettes zurich|bagno zurigo|baño zúrich|aseo zúrich',
  swiss_basel_dog_areas:
    'dog|dog park|off leash|dog zone|hund|hundezone|freilauf|leinenpflicht|chien|zone canine|cane|area cani|perro|zona canina|pipican',
  swiss_exchange_rates:
    'exchange rate|currency|euro to franc|wechselkurs|devisenkurs|taux de change|tasso di cambio|tipo de cambio|cambio euro franco',
  swiss_consumer_prices:
    'inflation|consumer prices|cpi|teuerung|landesindex|konsumentenpreise|prix à la consommation|inflazione|prezzi al consumo|inflación|ipc|precios al consumo',
  swiss_policy_rate:
    'interest rate|policy rate|saron|leitzins|taux directeur|tasso guida|tipo de interés|tipo oficial',
  swiss_weather_now:
    'temperature now|how warm|wie warm|il fait combien|quanto fa caldo|qué temperatura',
  swiss_river_latest:
    'how warm is the aare|aare temperature|wie warm ist die aare|temperatura del río',
  swiss_postal_codes: 'postcode|zip code|plz|npa|cap',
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

function relevance<T>(e: Entry<T>, query: string, tokens: Set<string>): number {
  if (e.id === query) return 10000;
  if (e.name === query) return 9000;
  let points = 0;
  for (const token of tokens) if (e.tokens.has(token)) points++;
  if (!points) return 0;
  const padded = ' ' + query + ' ';
  const phrase = e.hints.some((hint) => padded.includes(' ' + hint + ' '));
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

const sourceOf = (id: string) => sources.find((s) => s.id === id);
const actionIndex = actions.map((action) => {
  const source = sourceOf(action.source);
  return entry({
    item: action,
    id: action.tool,
    name: action.tool,
    fields: [
      action.tool,
      action.description,
      action.source,
      source?.name ?? '',
      source?.category ?? '',
    ],
    hintText: [actionAliases[action.tool], aliases[action.source]].filter(Boolean).join('|'),
  });
});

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
  return rank(actionIndex, query).slice(0, limit);
}
