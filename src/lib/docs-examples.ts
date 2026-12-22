import { executeExample } from '@/lib/docs-run';
import type { RequestExample } from '@/lib/mcp-example';
import { coreTools, feedbackTool, findActionsTool, queryTool } from '@/mcp/names';
import { actions } from '@/mcp/sources';

export const findCompany = {
  name: findActionsTool,
  arguments: { query: 'swiss_company_lookup', limit: 3 },
};

const examples = new Map<string, RequestExample>();

// Operation metadata opts into public execution. The gateway route is derived from the same
// catalogue used by the server, not a second registry of source and operation names.
for (const action of actions) {
  const { tool, example, source, operation } = action;
  if (example === undefined || tool === feedbackTool) continue;
  if (!action.input.safeParse(example).success) throw new Error('Invalid public example: ' + tool);
  examples.set(tool, { profile: 'full', params: { name: tool, arguments: example } });
  if (!coreTools.includes(tool))
    examples.set('lite:' + tool, {
      profile: 'lite',
      params: { name: queryTool, arguments: { source, operation, params: example } },
    });
}
examples.set(findActionsTool, { profile: 'lite', params: findCompany });

export const queryCompany = examples.get('lite:swiss_company_lookup')!.params;
export const exampleById = (id: string) => examples.get(id);
export const exampleIds = () => [...examples.keys()];
export const exampleManifest = () => Object.fromEntries(examples);
export const runExample = (id: string, fetcher: typeof fetch = fetch) =>
  executeExample(id, exampleById(id), fetcher);

const ids = new Map(
  Array.from(examples, ([id, { params }]) => [JSON.stringify(params, null, 2), id]),
);
export const exampleId = (code: string) => ids.get(code.trim());

/** Presentation hints for this page only. The client never executes a request from these hints. */
export function exampleHints(markdown: string | undefined) {
  const hints: Record<string, string> = {};
  for (const [, code] of (markdown ?? '').matchAll(/```json\n([\s\S]*?)\n```/g)) {
    if (!code) continue;
    const id = exampleId(code);
    if (id) hints[code.trim()] = id;
  }
  return JSON.stringify(hints);
}
