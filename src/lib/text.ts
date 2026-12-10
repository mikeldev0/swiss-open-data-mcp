/** Removes inline HTML such as <b> or <code> from provider labels and translated copy. */
export const stripTags = (html: string) => html.replace(/<[^>]*>/g, '');
