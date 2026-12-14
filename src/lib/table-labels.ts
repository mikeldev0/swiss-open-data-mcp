// Docs tables sit in a bordered frame that scrolls on overflow, so the table itself can fill
// the frame's width. On phones a table reads as one card per row, so each cell carries its
// column's name.

const escapeAttribute = (text: string) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
const plainText = (html: string) => html.replace(/<[^>]+>/g, '').trim();

/** Wraps every table of rendered HTML in a .table-frame and labels each <td> with its column heading. */
export function labelTableCells(html: string): string {
  if (!html.includes('<table')) return html;
  return html.replace(/<table>[\s\S]*?<\/table>/g, (table) => {
    const headings = [...table.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) =>
      plainText(m[1] ?? ''),
    );
    const labelledTable = table.replace(/<tr>([\s\S]*?)<\/tr>/g, (_row, cells: string) => {
      let column = 0;
      const labelled = cells.replace(/<td(?=[\s>])/g, () => {
        const label = headings[column++] ?? '';
        return `<td data-label="${escapeAttribute(label)}"`;
      });
      return `<tr>${labelled}</tr>`;
    });
    return `<div class="table-frame">${labelledTable}</div>`;
  });
}
