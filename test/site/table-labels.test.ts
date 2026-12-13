import { describe, expect, it } from 'vitest';
import { labelTableCells } from '@/lib/table-labels';

describe('labelTableCells', () => {
  it('names each cell after its column heading', () => {
    const html =
      '<table><thead><tr><th>Name</th><th align="left">Type</th></tr></thead>' +
      '<tbody><tr><td><code>limit</code></td><td>integer</td></tr></tbody></table>';
    expect(labelTableCells(html)).toContain(
      '<td data-label="Name"><code>limit</code></td><td data-label="Type">integer</td>',
    );
  });

  it('leaves text outside tables alone and escapes quotes in headings', () => {
    const html = '<p><td>not a cell</p><table><tr><th>A "b"</th></tr><tr><td>x</td></tr></table>';
    const out = labelTableCells(html);
    expect(out).toContain('<p><td>not a cell</p>');
    expect(out).toContain('<td data-label="A &quot;b&quot;">x</td>');
  });
});
