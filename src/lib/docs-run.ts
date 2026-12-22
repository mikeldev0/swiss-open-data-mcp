import { isJsonArray, isJsonObject, type JsonObject, type JsonValue } from '@/lib/json';
import { exampleById, exampleId } from '@/lib/docs-examples';
import { DemoRateLimitError, ExampleToolError, invalid, readExample } from '@/lib/mcp-example';
import { findActionsTool } from '@/mcp/names';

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

/** Never parse the rendered snippet, query string or visitor input as a request. */
export async function runExample(id: string, fetcher: typeof fetch = fetch) {
  const example = exampleById(id);
  if (!example) throw new Error('Unknown example');
  const result = await readExample(example, fetcher);
  const status = statusFor(result, id === findActionsTool);
  const observation = id === 'swiss_weather_now' || id === 'lite:swiss_weather_now';
  return {
    status: observation && status === 'live' ? 'observation' : status,
    json: JSON.stringify(result, null, 2),
  };
}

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

export function attachExample(block: HTMLElement, code: Element) {
  const id = exampleId(code.textContent);
  const template = document.querySelector<HTMLTemplateElement>('#code-run');
  if (!id || !template) return;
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
    if (run.hasAttribute('aria-disabled') || exampleId(code.textContent) !== id) return;
    run.setAttribute('aria-disabled', 'true');
    output.hidden = true;
    output.textContent = '';
    status.textContent = text['loading'] ?? '';
    try {
      const result = await runExample(id);
      status.textContent = [text[result.status], text['checked'] + ' ' + checkedAt()]
        .filter(Boolean)
        .join(' · ');
      output.textContent = result.json;
      output.hidden = false;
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
