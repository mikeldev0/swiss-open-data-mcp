import { describe, expect, it } from 'vitest';
import { locales } from '@/i18n/locales';
import { actionBody, actionDocs, jsonBlock } from '@/lib/docs';
import {
  exampleById,
  exampleHints,
  exampleId,
  exampleManifest,
  findCompany,
  queryCompany,
  runExample,
} from '@/lib/docs-examples';
import { GET as getExamples } from '@/pages/docs/examples.json';
import { feedbackTool, findActionsTool, queryTool } from '@/mcp/names';
import { connect } from '@test/helpers';

const ids = (markdown: string) =>
  Array.from(markdown.matchAll(/```json\n([\s\S]*?)\n```/g), ([, code]) => exampleId(code ?? ''));

describe('docs examples', () => {
  it.each(locales)('matches only reviewed calls in the generated %s reference', (locale) => {
    for (const action of actionDocs) {
      const requests = ids(actionBody(action, locale));
      const expected = action.core ? [action.tool] : [action.tool, 'lite:' + action.tool];
      expect(requests, action.tool).toEqual(
        action.example === undefined ? expected.map(() => undefined) : expected,
      );
    }
    expect(ids(jsonBlock(findCompany))).toEqual([findActionsTool]);
    expect(ids(jsonBlock(queryCompany))).toEqual(['lite:swiss_company_lookup']);
  });

  it('uses registered read-only tools with the exact reviewed arguments in both profiles', async () => {
    const lite = await connect();
    const full = await connect('full');
    const readOnly = (await full.listTools()).tools
      .filter((t) => t.annotations?.readOnlyHint)
      .map((t) => t.name);
    const gateway = (await lite.listTools()).tools
      .filter((t) => t.annotations?.readOnlyHint)
      .map((t) => t.name);
    expect(gateway).toEqual(expect.arrayContaining([queryTool, findActionsTool]));
    for (const action of actionDocs) {
      const direct = exampleById(action.tool);
      if (action.example === undefined) {
        expect(direct).toBeUndefined();
        expect(exampleById('lite:' + action.tool)).toBeUndefined();
        continue;
      }
      expect(direct?.profile).toBe('full');
      expect(readOnly).toContain(direct?.params.name);
      const args = direct?.params.arguments;
      expect(args).toEqual(action.example);
      expect(action.input.safeParse(args).success, action.tool).toBe(true);
      if (!action.core)
        expect(exampleById('lite:' + action.tool)).toEqual({
          profile: 'lite',
          params: {
            name: queryTool,
            arguments: { source: action.source, operation: action.operation, params: args },
          },
        });
    }
  });

  it('publishes the reviewed manifest and matching hints', async () => {
    expect(await getExamples().json()).toEqual(exampleManifest());
    const snippet = JSON.stringify(queryCompany, null, 2);
    expect(JSON.parse(exampleHints(jsonBlock(queryCompany)))).toEqual({
      [snippet]: 'lite:swiss_company_lookup',
    });
  });
  it('never evaluates text, changed inputs, templates, or writes', async () => {
    const snippet = JSON.stringify(queryCompany, null, 2);
    // What a page shows when an action has no reviewed example: never a runnable call.
    const template = JSON.stringify(
      { name: 'swiss_crypto_quote', arguments: { coin_id: '<string>' } },
      null,
      2,
    );
    expect(exampleId(snippet)).toBe('lite:swiss_company_lookup');
    for (const code of [
      'npm install',
      feedbackTool,
      'swiss_query_source',
      template,
      snippet.replace('Swisscom AG', 'another name'),
    ]) {
      expect(exampleId(code)).toBeUndefined();
      await expect(runExample(code)).rejects.toThrow('Unknown example');
    }
  });
});
