import { docsExamplesPath } from '@/constants/docs';
import {
  isJsonArray,
  isJsonObject,
  parseJson,
  readJsonAttribute,
  type JsonObject,
  type JsonValue,
} from '@/lib/json';
import {
  DemoRateLimitError,
  ExampleToolError,
  invalid,
  object,
  readExample,
  type RequestExample,
} from '@/lib/mcp-example';
import { feedbackTool, findActionsTool, queryTool } from '@/mcp/names';

function empty(data: JsonValue) {
  return isJsonArray(data)
    ? data.length === 0
    : isJsonObject(data) && (data['returned'] === 0 || data['status'] === 'no_exact_forecast');
}

function statusFor(result: JsonObject, catalogue: boolean) {
  const { source, data, freshness, stale_reason } = result;
  if (typeof source !== 'string' || !source.trim() || data == null) invalid();
  if (catalogue) return 'catalogue';
  if (freshness !== 'live' && freshness !== 'published' && freshness !== 'estimated') invalid();
  if (stale_reason) return 'stale';
  return empty(data) ? 'empty' : freshness;
}

/** Execute only a vetted request from the generated catalogue. */
export async function executeExample(
  id: string,
  example: RequestExample | undefined,
  fetcher: typeof fetch = fetch,
) {
  if (!example) throw new Error('Unknown example');
  const result = await readExample(example, fetcher);
  const status = statusFor(result, id === findActionsTool);
  const observation = id === 'swiss_weather_now' || id === 'lite:swiss_weather_now';
  return {
    status: observation && status === 'live' ? 'observation' : status,
    json: JSON.stringify(result, null, 2),
  };
}

function manifestExample(id: string, value: JsonValue | undefined): RequestExample {
  const entry = object(value);
  const wrapped = id.startsWith('lite:');
  const profile = wrapped || id === findActionsTool ? 'lite' : 'full';
  const params = object(entry.params);
  const name = wrapped ? queryTool : id;
  if (entry.profile !== profile || params.name !== name || name === feedbackTool) invalid();
  return { profile, params: { name, arguments: object(params.arguments) } };
}

async function fetchManifest(fetcher: typeof fetch) {
  const response = await fetcher(docsExamplesPath, {
    mode: 'same-origin',
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-cache',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) invalid();
  return object(parseJson(await response.text()));
}

/** The fixed, prerendered manifest is fetched once on first use; a failed fetch can be retried. */
export function createExampleLoader(fetcher: typeof fetch = fetch) {
  let manifest: Promise<JsonObject> | undefined;
  return async (id: string, code: string): Promise<RequestExample> => {
    const pending = (manifest ??= fetchManifest(fetcher));
    try {
      const approved = await pending;
      if (!Object.hasOwn(approved, id)) invalid();
      const example = manifestExample(id, approved[id]);
      // Even an old page can execute only the identical approved input.
      if (JSON.stringify(example.params, null, 2) !== code.trim()) invalid();
      return example;
    } catch (error) {
      // A stale successful response can be replaced on retry, just like a network failure.
      if (manifest === pending) manifest = undefined;
      throw error;
    }
  };
}

const loadExample = createExampleLoader();

function failure(error: unknown) {
  if (error instanceof DemoRateLimitError) return 'limited';
  if (error instanceof ExampleToolError) return 'upstream';
  return 'request';
}

function checkedAt() {
  return (
    new Intl.DateTimeFormat(document.documentElement.lang, {
      dateStyle: 'medium',
      timeStyle: 'medium',
      timeZone: 'UTC',
    }).format(new Date()) + ' UTC'
  );
}

// Larger results remain fully readable without building thousands of inline elements.
const maxHighlightChars = 16_384;

async function showJson(output: HTMLPreElement, json: string) {
  const plain = document.createTextNode(json);
  output.replaceChildren(plain);
  output.hidden = false;
  if (json.length > maxHighlightChars) return;
  try {
    const { highlightJson } = await import('@/lib/docs-json');
    // A second run may have cleared or replaced this particular result while loading.
    if (plain.parentNode === output) highlightJson(plain);
  } catch {
    // Highlighting is optional; the original, selectable result is already visible.
  }
}

export function attachExample(block: HTMLElement, code: Element) {
  const template = document.querySelector<HTMLTemplateElement>('#code-run');
  const hints = readJsonAttribute(template?.dataset['examples']);
  const snippet = code.textContent.trim();
  const id = isJsonObject(hints) ? hints[snippet] : undefined;
  if (!template || typeof id !== 'string') return;
  const view = document.importNode(template.content, true);
  const run = view.querySelector('button');
  const status = view.querySelector<HTMLElement>('[role="status"]');
  const output = view.querySelector('pre');
  if (!run || !status || !output) return;
  const text = status.dataset;
  output.id = code.id + '-result';
  run.setAttribute('aria-controls', output.id);
  run.setAttribute('aria-describedby', code.id);
  const execute = async () => {
    if (run.hasAttribute('aria-disabled') || code.textContent.trim() !== snippet) return;
    run.setAttribute('aria-disabled', 'true');
    output.hidden = true;
    output.textContent = '';
    status.textContent = text['loading'] ?? '';
    try {
      const example = await loadExample(id, snippet);
      if (code.textContent.trim() !== snippet) invalid();
      const result = await executeExample(id, example);
      status.textContent = [text[result.status], text['checked'] + ' ' + checkedAt()]
        .filter(Boolean)
        .join(' · ');
      void showJson(output, result.json);
    } catch (error) {
      status.textContent = text[failure(error)] ?? '';
      if (error instanceof ExampleToolError && error.toolText) {
        output.textContent = error.toolText;
        output.hidden = false;
      }
    } finally {
      run.removeAttribute('aria-disabled');
    }
  };
  run.addEventListener('click', () => void execute());
  block.appendChild(view);
}
