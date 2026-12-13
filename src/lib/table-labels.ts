// On phones a docs table reads as one card per row, so each cell carries its column's name.

const escapeAttribute = (text: string) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
const plainText = (html: string) => html.replace(/<[^>]+>/g, '').trim();

/** Adds data-label="<column heading>" to every <td> of every table in rendered HTML. */
export function labelTableCells(html: string): string {
  if (!html.includes('<table')) return html;
  return html.replace(/<table>[\s\S]*?<\/table>/g, (table) => {
    const headings = [...table.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) =>
      plainText(m[1] ?? ''),
    );
    return table.replace(/<tr>([\s\S]*?)<\/tr>/g, (_row, cells: string) => {
      let column = 0;
      const labelled = cells.replace(/<td(?=[\s>])/g, () => {
        const label = headings[column++] ?? '';
        return `<td data-label="${escapeAttribute(label)}"`;
      });
      return `<tr>${labelled}</tr>`;
    });
  });
}
