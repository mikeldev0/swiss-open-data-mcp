// Docs search: a small index built with the site and ranked in the browser, no service needed.

/** One docs page as the search sees it. */
export interface SearchEntry {
  title: string;
  section: string;
  description: string;
  path: string;
  /** Section headings, and for actions their parameter names. */
  terms: string[];
}

// Let "Zürich" and "Zurich" match, including keyboards without accents.
const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

/** A page's searchable text, lowercased once, with the weight of each field. */
function haystack(entry: SearchEntry): { bareTitle: string; fields: [string, number][] } {
  const title = normalize(entry.title);
  return {
    bareTitle: title.replace(/^swiss_/, ''),
    fields: [
      [title, 10],
      [normalize(entry.terms.join(' ')), 4],
      [normalize(entry.description), 2],
      [normalize(entry.section), 1],
    ],
  };
}

const haystacks = new WeakMap<SearchEntry, ReturnType<typeof haystack>>();

/** The sum of field weights for every word, or 0 when one word is missing from the page. */
function pageScore(entry: SearchEntry, words: string[]): number {
  let text = haystacks.get(entry);
  if (!text) haystacks.set(entry, (text = haystack(entry)));
  let total = 0;
  for (const word of words) {
    const score = text.fields.reduce(
      (sum, [field, weight]) => (field.includes(word) ? sum + weight : sum),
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
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return entries.slice(0, limit);
  return entries
    .map((entry, order) => ({ entry, order, score: pageScore(entry, words) }))
    .filter((hit) => hit.score > 0)
    .toSorted((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .map((hit) => hit.entry);
}
