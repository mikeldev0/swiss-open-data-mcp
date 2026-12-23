// The search dialog: loads /docs/search.json on first open and ranks it with searchDocs().
import { docsSearchPath } from '@/constants/docs';
import { isJsonArray, isJsonObject, parseJson, type JsonValue } from '@/lib/json';
import { searchDocs, type SearchEntry } from '@/lib/docs-search';

interface Parts {
  dialog: HTMLDialogElement;
  input: HTMLInputElement;
  list: HTMLUListElement;
  empty: HTMLElement;
}

let index: { url: string; pending: Promise<SearchEntry[] | undefined> } | undefined;

const isDocsPath = (path: JsonValue | undefined): path is string =>
  typeof path === 'string' && /^\/(?:[a-z]{2}\/)?docs\//.test(path);

function searchEntry(value: JsonValue): SearchEntry | undefined {
  if (!isJsonObject(value)) return;
  const { title, label, section, description, path, terms, phrases } = value;
  if (typeof title !== 'string' || typeof section !== 'string' || typeof description !== 'string')
    return;
  if (!isDocsPath(path)) return;
  if (!isJsonArray(terms) || !terms.every((term) => typeof term === 'string')) return;
  return {
    title,
    ...(typeof label === 'string' && { label }),
    section,
    description,
    path,
    terms: [...terms],
    ...(typeof phrases === 'string' && { phrases }),
  };
}

async function fetchIndex(url: string): Promise<SearchEntry[] | undefined> {
  const response = await fetch(url);
  if (!response.ok) return;
  const value = parseJson(await response.text());
  if (!isJsonArray(value) || !value.length) return;
  const entries = value.map(searchEntry);
  return entries.every((entry) => entry !== undefined) ? entries : undefined;
}

/** Share one index per page, never replacing a newer language’s request on failure. */
export async function loadIndex(url = docsSearchPath): Promise<SearchEntry[] | undefined> {
  if (index?.url !== url) index = { url, pending: fetchIndex(url).catch(() => undefined) };
  const request = index;
  const entries = await request.pending;
  if (!entries && index === request) index = undefined;
  return entries;
}

function result(entry: SearchEntry, id: string): HTMLLIElement {
  const item = document.createElement('li');
  item.id = id;
  item.setAttribute('role', 'option');
  const link = document.createElement('a');
  link.href = entry.path;
  link.tabIndex = -1;
  const title = document.createElement('strong');
  title.textContent = entry.label ?? entry.title;
  const meta = document.createElement('span');
  meta.textContent = [entry.label && entry.title, entry.section, entry.description]
    .filter(Boolean)
    .join(' · ');
  link.appendChild(title);
  link.appendChild(meta);
  item.appendChild(link);
  return item;
}

/** Marks one result as active, for the arrow keys and for screen readers. */
function activate(parts: Parts, position: number): void {
  const options = [...parts.list.children];
  const active =
    options.length > 0 ? options[(position + options.length) % options.length] : undefined;
  for (const option of options) option.setAttribute('aria-selected', String(option === active));
  if (active) {
    parts.input.setAttribute('aria-activedescendant', active.id);
    active.scrollIntoView({ block: 'nearest' });
  } else {
    parts.input.removeAttribute('aria-activedescendant');
  }
}

async function render(parts: Parts): Promise<void> {
  const query = parts.input.value.trim();
  const entries = await loadIndex(parts.dialog.dataset['index']);
  if (query !== parts.input.value.trim()) return;
  const hits = entries ? searchDocs(entries, query) : [];
  parts.list.replaceChildren(...hits.map((entry, i) => result(entry, `docs-search-${i}`)));
  parts.empty.hidden = hits.length > 0;
  parts.empty.textContent = entries
    ? (parts.empty.dataset['missing'] ?? '').replace('{query}', () => query)
    : (parts.empty.dataset['retry'] ?? '');
  activate(parts, 0);
}

function onKey(parts: Parts, event: KeyboardEvent): void {
  const options = [...parts.list.children];
  const current = options.findIndex((option) => option.getAttribute('aria-selected') === 'true');
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    activate(parts, current + (event.key === 'ArrowDown' ? 1 : -1));
  } else if (event.key === 'Escape') {
    // A search field spends the first Escape on clearing itself; here it always closes.
    event.preventDefault();
    parts.dialog.close();
  } else if (event.key === 'Enter') {
    event.preventDefault();
    options[current]?.querySelector('a')?.click();
  }
}

function open(parts: Parts): void {
  if (parts.dialog.open) return;
  parts.dialog.showModal();
  parts.input.select();
  void render(parts);
}

/** ⌘K or Ctrl K opens the search without taking over character keys. */
function isShortcut(event: KeyboardEvent): boolean {
  return event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey);
}

function dialogParts(): Parts | undefined {
  const dialog = document.querySelector<HTMLDialogElement>('.docs-search');
  const input = dialog?.querySelector('input');
  const list = dialog?.querySelector('ul');
  const empty = dialog?.querySelector<HTMLElement>('.docs-search-empty');
  return dialog && input && list && empty ? { dialog, input, list, empty } : undefined;
}

export function searchDialog(): void {
  const button = document.querySelector<HTMLButtonElement>('.docs-search-open');
  const parts = dialogParts();
  if (!button || !parts) return;
  const { dialog, input } = parts;
  button.addEventListener('click', () => open(parts));
  document.addEventListener('keydown', (event) => {
    if (!isShortcut(event)) return;
    event.preventDefault();
    open(parts);
  });
  input.addEventListener('input', () => void render(parts));
  input.addEventListener('keydown', (event) => onKey(parts, event));
  // A click on the backdrop, outside the panel, closes it.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
}
