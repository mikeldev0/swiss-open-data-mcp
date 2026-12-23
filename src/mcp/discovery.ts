import { discoveryLimits } from '@/constants/discovery';
import { actionPurposes } from '@/i18n/reference';
import { sources, type Source } from '@/mcp/catalog';
import { actions, type Action } from '@/mcp/sources';
import { descriptors } from '@/mcp/sources/descriptors';

// Search hints belong to source descriptors and are not part of public catalogue cards.
const searchBySource = new Map(descriptors.map(({ id, search }) => [id, search]));

// Recognize common out-of-scope cities for local-only amenities, not a general gazetteer.
const localPlaces: Readonly<Record<string, string>> = {
  basel: 'basel|basle|bâle|basilea|riehen|bettingen',
  zurich: 'zürich|züri|zuerich|zurigo|turitg',
  bern: 'bern|berne|berna',
  geneva: 'geneva|genève|genf|ginebra|ginevra',
  lausanne: 'lausanne|lausana|losanna',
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
    hintText: searchBySource.get(source.id)?.aliases,
  }),
);

function phrasesFor(action: Action): string {
  const search = searchBySource.get(action.source);
  const own = search?.operations?.[action.operation];
  return [own?.aliases, own?.includeSourceAliases && search?.aliases].filter(Boolean).join('|');
}

const phrasesByTool = new Map(actions.map((action) => [action.tool, phrasesFor(action)]));

/** Everyday phrases for an action in several languages, separated by "|". The docs search reads them too. */
export function actionPhrases(tool: string): string {
  return phrasesByTool.get(tool) ?? '';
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
  return browse ? ranked : ranked.slice(0, discoveryLimits.maxSourceMatches);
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
      const scope = searchBySource.get(candidate.item.source)?.localScope;
      if (scope && places.length && !places.includes(scope)) return { candidate, score: 0 };
      if (!candidate.hints.some((hint) => hasPhrase(padded, hint))) return { candidate, score: 0 };
      return { candidate, score: relevance(candidate, phrase, tokens) };
    })
    .filter(({ score }) => score > 0)
    .toSorted((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ candidate }) => candidate.item);
}
