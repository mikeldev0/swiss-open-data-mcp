import Prism from 'prismjs/components/prism-core.js';
// oxlint-disable-next-line import/no-unassigned-import -- Prism registers the JSON grammar by import.
import 'prismjs/components/prism-json.js';

// Only the live result uses Prism; leave the build-time Shiki blocks alone.
Prism.manual = true;

export function highlightJson(plain: Text): void {
  const grammar = Prism.languages['json'];
  if (!grammar) return;
  const fragment = document.createDocumentFragment();
  for (const token of Prism.tokenize(plain.data, grammar)) {
    if (typeof token === 'string') {
      fragment.append(token);
      continue;
    }
    // JSON's grammar is flat. Keep the original result if a future grammar is not.
    if (typeof token.content !== 'string') return;
    if (token.type === 'punctuation' || token.type === 'operator') {
      fragment.append(token.content);
      continue;
    }
    const span = document.createElement('span');
    span.className = 'json-' + token.type;
    span.textContent = token.content;
    fragment.append(span);
  }
  plain.replaceWith(fragment);
}
