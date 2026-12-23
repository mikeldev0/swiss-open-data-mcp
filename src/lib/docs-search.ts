// Docs search: a small index built with the site and ranked in the browser, no service needed.

/** One docs page as the search sees it. */
export interface SearchEntry {
  title: string;
  /** Optional localized action name; title remains the exact, searchable tool identifier. */
  label?: string;
  section: string;
  description: string;
  path: string;
  /** Guide keywords, section headings and action parameter names. */
  terms: string[];
  /** For actions, everyday phrases that lead to them, in any language. */
  phrases?: string;
}

// Let "Zürich" and "Zurich" match, including keyboards without accents.
const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replaceAll('ß', 'ss')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const tokens = (value: string) => value.split(' ').filter(Boolean);

/** A page's searchable text, lowercased once, with the weight of each field. */
function haystack(entry: SearchEntry): { bareTitle: string; fields: [string[], number][] } {
  const title = normalize(entry.title);
  return {
    bareTitle: title.replace(/^swiss /, ''),
    fields: [
      [tokens(title), 10],
      [tokens(normalize(entry.terms.join(' '))), 4],
      [tokens(normalize(entry.description)), 2],
      [tokens(normalize(entry.section)), 1],
      [tokens(normalize(entry.phrases ?? '')), 1],
    ],
  };
}

const haystacks = new WeakMap<SearchEntry, ReturnType<typeof haystack>>();

function matchWord(field: string[], word: string, weight: number): number {
  if (field.includes(word)) return 2 * weight;
  if (field.some((token) => token.startsWith(word))) return weight;
  // "tariffs" also finds "tariff"; a prefix already covers the opposite.
  return word.length > 4 && word.endsWith('s') && field.includes(word.slice(0, -1)) ? weight : 0;
}

/** The sum of field weights for every word, or 0 when one word is missing from the page. */
function pageScore(entry: SearchEntry, words: string[]): number {
  let text = haystacks.get(entry);
  if (!text) haystacks.set(entry, (text = haystack(entry)));
  let total = 0;
  for (const word of words) {
    const score = text.fields.reduce(
      (sum, [field, weight]) => sum + matchWord(field, word, weight),
      0,
    );
    if (score === 0) return 0;
    // A title that starts with the word, ignoring the swiss_ prefix, ranks first.
    total += score + (text.bareTitle.startsWith(word) ? 5 : 0);
  }
  return total;
}

/** Pages containing every word of the query, best first; reading order breaks ties. */
export function searchDocs(entries: SearchEntry[], query: string, limit = 8): SearchEntry[] {
  const words = tokens(normalize(query));
  if (words.length === 0) return entries.slice(0, limit);
  return entries
    .map((entry, order) => ({ entry, order, score: pageScore(entry, words) }))
    .filter((hit) => hit.score > 0)
    .toSorted((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .map((hit) => hit.entry);
}
