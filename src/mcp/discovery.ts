import { sources, type Source } from './catalog';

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

function indexSource(source: Source) {
  const hints = (aliases[source.id] ?? '').split('|').filter(Boolean).map(normalize);
  const fields = [
    source.name,
    source.id,
    source.category,
    ...(source.tools ?? []),
    ...(source.operations ?? []),
  ];
  return {
    source,
    id: normalize(source.id),
    name: normalize(source.name),
    hints,
    tokens: words([...fields, ...hints].join(' ')),
  };
}

const index = sources.map(indexSource);
function relevance(entry: (typeof index)[number], query: string, tokens: Set<string>): number {
  if (entry.id === query) return 10000;
  if (entry.name === query) return 9000;
  let points = 0;
  for (const token of tokens) if (entry.tokens.has(token)) points++;
  if (!points) return 0;
  const padded = ' ' + query + ' ';
  const phrase = entry.hints.some((hint) => padded.includes(' ' + hint + ' '));
  return points + (phrase ? 3 : 0);
}

export interface DiscoveryFilters {
  query?: string | undefined;
  category?: string | undefined;
  live_only: boolean;
  browse: boolean;
}

/** Rank only matching sources, break ties in catalogue order and never scan URLs or notes. */
export function findSources({ query, category, live_only, browse }: DiscoveryFilters): Source[] {
  const phrase = normalize(query ?? '');
  const tokens = words(phrase);
  const candidates = index.filter(
    ({ source }) =>
      (!category || category === source.category) && (!live_only || source.status === 'live'),
  );
  const ranked = candidates
    .map((entry) => ({ source: entry.source, score: query ? relevance(entry, phrase, tokens) : 1 }))
    .filter(({ score }) => score > 0)
    .toSorted((a, b) => b.score - a.score);
  return (browse ? ranked : ranked.slice(0, 5)).map(({ source }) => source);
}
