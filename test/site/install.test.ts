import { describe, expect, it } from 'vitest';
import { agents, installPrompt } from '../../src/lib/agents';

const origin = 'https://swissdatamcp.ch';

describe.each(agents)('install prompt for $name', (agent) => {
  const prompt = installPrompt(agent, origin);

  it('detects the client, adds one connection and proves it with a read-only call', () => {
    for (const command of agent.inspect) expect(prompt).toContain(command);
    expect(prompt).toContain(`${origin}/mcp`);
    expect(prompt).toMatch(/Never add a second connection/);
    expect(prompt).toMatch(/leave every other server untouched/);
    expect(prompt).toContain('swiss_departures');
    expect(prompt).not.toMatch(/\bcat\s+[^\n`]*mcp\.json/);
    expect(prompt).toContain('Never print full settings');
    expect(prompt).toContain('exactly matches');
    expect(prompt).toContain('stop and report a name collision without printing that URL');
    expect(prompt).toMatch(/Do not use web search/);
    expect(prompt).toContain('Discover swiss_find_actions');
    expect(prompt).toContain('{"query":"swiss_departures"}');
    expect(prompt).toContain('A provider outage does not invalidate the connection');
    expect(prompt).toContain('Never send feedback during setup');
    expect(prompt).toMatch(/do not install software, change permissions or ask me for credentials/);
  });

  it('never asks the person to choose between endpoints', () => {
    expect(prompt).not.toMatch(/\b(lite|Lite)\b/);
  });
});

const check = (id: string) => agents.find((a) => a.id === id)?.full ?? '';

describe('endpoint choice', () => {
  it('allows /mcp/full only behind a verified, client-specific check, with /mcp as fallback', () => {
    for (const agent of agents.filter((a) => a.full)) {
      const prompt = installPrompt(agent, origin);
      expect(prompt).toContain(`${origin}/mcp/full only if`);
      expect(prompt).toContain('it answers an MCP initialize request');
      expect(prompt).toMatch(/Otherwise use https:\/\/swissdatamcp\.ch\/mcp\./);
      expect(prompt).toMatch(/Do not change any setting/);
    }
  });

  it('never recommends /mcp/full to a client without verified on-demand loading', () => {
    const hermes = agents.find((a) => a.id === 'hermes');
    expect(hermes?.full).toBeUndefined();
    const prompt = installPrompt(hermes!, origin);
    expect(prompt).toContain('do not use https://swissdatamcp.ch/mcp/full');
    expect(prompt).not.toContain('/mcp/full only if');
  });

  it('keeps each client to its own feature check', () => {
    expect(check('claude-code')).toMatch(/ENABLE_TOOL_SEARCH/);
    expect(check('opencode')).toMatch(/codemode/);
    expect(check('codex')).toMatch(/codex features list/);
    expect(check('antigravity')).toMatch(/eager/);
    expect(check('opencode')).not.toMatch(/ENABLE_TOOL_SEARCH/);
  });
});

describe('evidence for installer choices', () => {
  it('only offers a prompt for an identified client with official setup documentation', () => {
    const ids = agents.map((agent) => agent.id);
    for (const unverified of ['instinct', 'muse', 'dots', 'claude-duet'])
      expect(ids).not.toContain(unverified);
    for (const a of agents) expect(a.docs).toMatch(/^https:\/\//);
    expect(
      agents
        .filter((a) => a.tested)
        .map((a) => a.id)
        .toSorted(),
    ).toEqual(['antigravity', 'claude-code', 'codex', 'hermes', 'opencode']);
    expect(agents.find((a) => a.id === 'grok-bot')).toMatchObject({
      tested: false,
      docs: 'https://docs.grok.com/grok-bot/computer-and-apps',
    });
    expect(agents.find((a) => a.id === 'openclaw')?.add).toContain('otherwise stop');
  });
});
