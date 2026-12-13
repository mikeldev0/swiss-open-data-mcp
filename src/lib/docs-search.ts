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

const fieldWeights = [
  ['title', 10],
  ['terms', 4],
  ['description', 2],
  ['section', 1],
] as const;

/** How well one query word fits a page; 0 when the page does not contain it. */
function wordScore(entry: SearchEntry, word: string): number {
  let score = 0;
  for (const [field, weight] of fieldWeights) {
    const text = (field === 'terms' ? entry.terms.join(' ') : entry[field]).toLowerCase();
    if (text.includes(word)) score += weight;
  }
  // A title that starts with the word, ignoring the swiss_ prefix, ranks first.
  if (
    entry.title
      .toLowerCase()
      .replace(/^swiss_/, '')
      .startsWith(word)
  )
    score += 5;
  return score;
}

/** Pages containing every word of the query, best first; reading order breaks ties. */
export function searchDocs(entries: SearchEntry[], query: string, limit = 8): SearchEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return entries.slice(0, limit);
  return entries
    .map((entry, order) => {
      const scores = words.map((word) => wordScore(entry, word));
      return { entry, order, score: scores.includes(0) ? 0 : scores.reduce((a, b) => a + b, 0) };
    })
    .filter((hit) => hit.score > 0)
    .toSorted((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .map((hit) => hit.entry);
}
