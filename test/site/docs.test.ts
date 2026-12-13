import { describe, expect, it } from 'vitest';
import {
  actionBody,
  actionDocs,
  actionFacts,
  actionGroups,
  actionPath,
  actionsIndexBody,
  categoryLabels,
  docsPath,
  markdownPage,
  markdownPath,
  params,
} from '@/lib/docs';
import { recordings } from '@/lib/recordings';
import { coreTools } from '@/mcp/names';
import { actions } from '@/mcp/sources';

const doc = (tool: string) => {
  const found = actionDocs.find((d) => d.tool === tool);
  if (!found) throw new Error(`no docs for ${tool}`);
  return found;
};

describe('action docs', () => {
  it('give every action one page under a labelled group', () => {
    expect(actionDocs).toHaveLength(actions.length);
    expect(actionDocs.every((d) => d.category in categoryLabels)).toBe(true);
    expect(actionGroups.flatMap((g) => g.actions)).toHaveLength(actions.length);
  });

  it('list parameters from the input schema, with required ones and limits', () => {
    const departures = params(doc('swiss_departures'));
    expect(departures.map((p) => p.name)).toEqual(Object.keys(doc('swiss_departures').input.shape));
    expect(departures.find((p) => p.name === 'station')).toMatchObject({
      type: 'string',
      required: true,
      details: 'length 1–100',
    });
    expect(departures.find((p) => p.name === 'limit')).toMatchObject({
      type: 'integer',
      required: false,
      details: '1–10. default `5`',
    });
    expect(departures.find((p) => p.name === 'transportations')?.type).toBe('enum[]');
  });

  it('show the direct call, and the gateway call for actions outside the core', () => {
    for (const d of actionDocs) {
      const body = actionBody(d);
      expect(body).toContain(`"name": "${d.tool}"`);
      expect(body.includes('"name": "swiss_query_source"')).toBe(!coreTools.includes(d.tool));
      for (const p of d.params) expect(body).toContain(`\`${p.name}\``);
      expect(`${body}${actionFacts(d)}`).not.toMatch(/undefined|\[object/);
    }
  });

  it('cite the source and say how fresh the data is', () => {
    const facts = actionFacts(doc('swiss_departures'));
    expect(facts).toContain('- Freshness: live');
    expect(facts).toContain('(https://transport.opendata.ch/)');
  });

  it('show recorded answers only for recordings whose arguments the action accepts', () => {
    for (const r of recordings) {
      const action = doc(r.tool);
      expect(action.input.safeParse(r.input).success).toBe(true);
      expect(r.rows.every((row) => row.length === r.columns.length)).toBe(true);
      expect(actionBody(action)).toContain(`Recorded on ${r.recordedAt}`);
    }
    expect(actionBody(doc('swiss_basel_toilets'))).not.toContain('Recorded on');
  });

  it('link every action from the overview', () => {
    const overview = actionsIndexBody();
    for (const d of actionDocs) expect(overview).toContain(`(/docs/actions/${d.tool}/)`);
  });

  it('end page addresses in a slash and put the Markdown twin beside them', () => {
    expect(docsPath()).toBe('/docs/');
    expect(actionPath('swiss_departures')).toBe('/docs/actions/swiss_departures/');
    expect(markdownPath(docsPath())).toBe('/docs.md');
    expect(markdownPath(actionPath('swiss_departures'))).toBe('/docs/actions/swiss_departures.md');
  });

  it('write each page as one Markdown document under its title', () => {
    expect(markdownPage('Title', 'Lead.', '', 'Body')).toBe('# Title\n\nLead.\n\nBody\n');
  });
});
