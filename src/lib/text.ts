/** Removes inline HTML such as <b> or <code> from provider labels and translated copy. */
export const stripTags = (html: string) => html.replace(/<[^>]*>/g, '');

const entities: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};
/** Decodes the named entities providers leave in plain-text fields. */
export const decodeEntities = (text: string) =>
  text.replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, name: string) => entities[name] ?? '');
