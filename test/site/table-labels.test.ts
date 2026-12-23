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

  it('wraps each table in a frame so it fills the bordered width', () => {
    const out = labelTableCells('<p>a</p><table><tr><td>x</td></tr></table>');
    expect(out).toBe(
      '<p>a</p><div class="table-frame"><table><tr><td data-label="">x</td></tr></table></div>',
    );
  });

  it('leaves text outside tables alone and escapes quotes in headings', () => {
    const html = '<p><td>not a cell</p><table><tr><th>A "b"</th></tr><tr><td>x</td></tr></table>';
    const out = labelTableCells(html);
    expect(out).toContain('<p><td>not a cell</p>');
    expect(out).toContain('<td data-label="A &quot;b&quot;">x</td>');
  });
});

it('keeps headers and data in their original grid only in the localized recording section', () => {
  const title = 'Respuesta registrada';
  const table =
    '<table><thead><tr><th>Tren</th><th>Vía</th></tr></thead><tbody><tr><td>IC 1</td><td>7</td></tr></tbody></table>';
  const before = '<h2 id="consulta">Consulta</h2>';
  const recording = `<h2 id="grabacion">${title}</h2><p>Fuente: SBB</p>`;
  const after = '<h2 id="parametros">Parámetros</h2>';
  const out = labelTableCells(before + table + recording + table + after + table, title);
  const grid = out.slice(out.indexOf(recording), out.indexOf(after));
  expect(grid).toContain(`aria-label="${title}" tabindex="0"`);
  expect(grid).toContain('<th scope="col">Tren</th><th scope="col">Vía</th>');
  expect(grid).toContain('<td>IC 1</td><td>7</td>');
  expect(out.slice(0, out.indexOf(recording))).toContain('data-label="Vía"');
  expect(out.slice(out.indexOf(after))).toContain('data-label="Vía"');
});
