// Markdown tables normally reflow to labelled rows on phones. Recorded results are data grids:
// keep their column headers visible and scroll just the table if the data needs more space.
const escapeAttribute = (text: string) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
const plainText = (html: string) => html.replace(/<[^>]+>/g, '').trim();

function reflowTable(table: string): string {
  const headings = [...table.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map((m) =>
    plainText(m[1] ?? ''),
  );
  const labelled = table.replace(/<tr>([\s\S]*?)<\/tr>/g, (_row, cells: string) => {
    let column = 0;
    return `<tr>${cells.replace(/<td(?=[\s>])/g, () => {
      const label = headings[column++] ?? '';
      return `<td data-label="${escapeAttribute(label)}"`;
    })}</tr>`;
  });
  return `<div class="table-frame">${labelled}</div>`;
}

/** Preserve native table navigation in the generated recording section of guides and action pages. */
export function labelTableCells(html: string, recordingTitle?: string): string {
  if (!html.includes('<table')) return html;
  let section = '';
  return html.replace(/<h2\b[^>]*>[\s\S]*?<\/h2>|<table>[\s\S]*?<\/table>/g, (element) => {
    if (element.startsWith('<h2')) {
      section = plainText(element);
      return element;
    }
    if (section !== recordingTitle) return reflowTable(element);
    const table = element.replace(/<th(?=[\s>])/g, '<th scope="col"');
    return `<div class="table-frame recorded-grid" role="region" aria-label="${escapeAttribute(section)}" tabindex="0">${table}</div>`;
  });
}
