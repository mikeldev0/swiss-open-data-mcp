import { endpointPath } from '../mcp/names';

/**
 * Agent clients the site writes an install prompt for. Every command and setting here comes from
 * the client's own documentation or CLI help (see README, "Verified clients"). The prompt never
 * enables a feature: it only reads whether the client already loads MCP tools on demand.
 */
export interface Agent {
  id: string;
  name: string;
  /** Official mark in public/agents/ (Simple Icons, CC0, or the vendor's own favicon). */
  logo: string;
  /** The client's own MCP documentation; omitted when only third-party guides exist. */
  docs?: string;
  /** Commands that print the version and the configured MCP servers. */
  inspect: string[];
  /** For chat apps without a shell: how the agent finds its connectors instead of `inspect`. */
  check?: string;
  /** How to add the server; {url} is replaced with the chosen endpoint. */
  add: string;
  /** When the full endpoint is allowed; omitted when the client has no verified on-demand loading. */
  full?: string;
  /** What to do so the new server is loaded. */
  reload: string;
}

export const agents: Agent[] = [
  {
    id: 'claude-code',
    logo: '/agents/claude-code.svg',
    name: 'Claude Code',
    docs: 'https://code.claude.com/docs/en/mcp',
    inspect: ['claude --version', 'claude mcp list'],
    add: 'run `claude mcp add --transport http --scope user swiss-open-data {url}`',
    full: 'Tool Search is on: it is on by default and off only when ENABLE_TOOL_SEARCH is "false" in your environment or in the "env" block of your Claude Code settings. Check both; if either says false, or you cannot tell, Tool Search is off.',
    reload: 'Tell me to start a new Claude Code session (or run /mcp) so the server is loaded.',
  },
  {
    id: 'opencode',
    logo: '/agents/opencode.svg',
    name: 'OpenCode',
    docs: 'https://opencode.ai/docs/mcp-servers/',
    inspect: ['opencode --version', 'opencode mcp list'],
    // `opencode mcp add` 2.4.5 writes mcp.servers, which its own `mcp list` ignores; the
    // documented shape below connects.
    add: 'in your global opencode.json (usually ~/.config/opencode/opencode.json), add "swiss-open-data": { "type": "remote", "url": "{url}" } inside the top-level "mcp" object, keeping valid JSON; then check that `opencode mcp list` shows it connected',
    full: 'Code Mode is on: the "codemode" setting in your global or project opencode.json is absent or true (it defaults to true). If it is false, or your version has no Code Mode, it is off.',
    reload: 'Tell me to restart OpenCode so the server is loaded.',
  },
  {
    id: 'codex',
    logo: '/agents/codex.svg',
    name: 'Codex',
    docs: 'https://learn.chatgpt.com/docs/extend/mcp?surface=cli',
    inspect: ['codex --version', 'codex mcp list', 'codex features list'],
    add: 'run `codex mcp add swiss-open-data --url {url}`',
    full: '`codex features list` shows MCP tool search enabled for this version (for example tool_search_always_defer_mcp_tools set to true), and the Codex documentation for your version lists your current model as supporting tool search. If either is missing, or you cannot confirm the model, it is off.',
    reload: 'Tell me to start a new Codex session so the server is loaded.',
  },
  {
    id: 'antigravity',
    logo: '/agents/antigravity.svg',
    name: 'Google Antigravity',
    docs: 'https://antigravity.google/docs/mcp',
    inspect: ['agy --version', 'agy mcp list'],
    add: 'run `agy mcp add --type http swiss-open-data {url}`',
    full: 'MCP tools load lazily: that is the default, so it holds unless ~/.gemini/config/mcp_config.json or the workspace .agents/mcp_config.json sets "eager": true for tools of this server, or you are running a mode that the Antigravity docs say loads every tool up front.',
    reload: 'Tell me to reload Antigravity (or open a new conversation) so the server is loaded.',
  },
  {
    id: 'hermes',
    logo: '/agents/hermes.png',
    name: 'Hermes Agent',
    docs: 'https://hermesagent.com/docs/user-guide/features/mcp',
    inspect: ['hermes --version', 'hermes mcp list'],
    // `hermes mcp add` asks for confirmation on the terminal, which an agent cannot answer.
    add: 'in ~/.hermes/config.yaml, add swiss-open-data with url: {url} under the top-level mcp_servers key, keeping valid YAML',
    reload: 'Run `hermes mcp test swiss-open-data`, then tell me to run /reload mcp in my session.',
  },
  // Documented only (not installed here): no verified on-demand loading, so /mcp only.
  {
    id: 'vscode',
    logo: '/agents/vscode.png',
    name: 'VS Code (Copilot)',
    docs: 'https://code.visualstudio.com/docs/copilot/customization/mcp-servers',
    inspect: ['code --version'],
    add: 'run the command palette action "MCP: Open User Configuration" (or edit the user-profile mcp.json) and add "swiss-open-data": { "type": "http", "url": "{url}" } inside the top-level "servers" object, keeping valid JSON; then check it with "MCP: List Servers"',
    reload:
      'Tell me to start the server from "MCP: List Servers" (or reload the window) and open a new chat in agent mode.',
  },
  {
    id: 'grok-build',
    logo: '/agents/grok-build.svg',
    name: 'Grok Build (Cursor)',
    docs: 'https://docs.grok.com/build/agents-window/mcp',
    inspect: [],
    add: 'in ~/.cursor/mcp.json add "swiss-open-data": { "url": "{url}" } inside the top-level "mcpServers" object, creating the file if it is missing and keeping valid JSON; then check the server under Customize in the Agents Window',
    reload:
      'Tell me to reload the editor or restart the Grok Build session; if the server fails, read the MCP Logs in the Output panel.',
  },
  {
    id: 'openclaw',
    logo: '/agents/openclaw.svg',
    name: 'OpenClaw',
    docs: 'https://docs.openclaw.ai/tools/mcp',
    inspect: ['openclaw --version', 'openclaw mcp status --verbose'],
    add: 'run `openclaw mcp add swiss-open-data --url {url} --transport streamable-http` (if your OpenClaw has no `mcp` command, stop and tell me to update OpenClaw), then `openclaw mcp doctor swiss-open-data --probe`',
    reload: 'Tell me to start a new OpenClaw session so the server is loaded.',
  },
  // Chat apps that add remote MCP servers as custom connectors. Steps come from third-party
  // guides (README, "Client support"); none is verified here, so they use /mcp only.
  {
    id: 'dots',
    logo: '/agents/dots.svg',
    name: 'OpenAI Dots',
    inspect: [],
    check:
      'Check whether a ChatGPT connector or plugin named Swiss Open Data already exists: dots use the connectors installed in ChatGPT.',
    add: 'if you can add a custom connector yourself, add one named Swiss Open Data with the URL {url}; otherwise tell me to add it in ChatGPT under Settings, then Apps or Plugins, with Developer mode on, as a custom MCP connector with that URL and no authentication, and wait until I confirm',
    reload: 'Tell me to start a new dot task so the connector is loaded.',
  },
  {
    id: 'muse',
    logo: '/agents/muse.svg',
    name: 'Meta Muse',
    inspect: [],
    check: 'Check whether a connector named Swiss Open Data already exists in your connectors.',
    add: 'create a custom connector named Swiss Open Data with the server URL {url} (no sign-in needed); if you cannot do that from this chat, tell me to add it under Settings, then Connectors, then Add custom connector, and wait until I confirm',
    reload: 'Tell me to start a new chat so the connector is loaded.',
  },
  {
    id: 'grok-bot',
    logo: '/agents/grok-bot.svg',
    name: 'Grok Bot',
    inspect: [],
    check:
      'Check whether a connector named Swiss Open Data already exists among your connected apps.',
    add: 'add a custom connector named Swiss Open Data with the server URL {url} and no headers or OAuth; if you cannot do that from this chat, tell me to add it under Connect apps, then Add a custom connector, and wait until I confirm',
    reload: 'Tell me to start a new conversation so the connector is loaded.',
  },
  {
    id: 'claude-duet',
    logo: '/agents/claude-duet.svg',
    name: 'Claude Duet',
    inspect: [],
    check:
      'Check whether a connector named Swiss Open Data already exists in your Claude connectors.',
    add: 'tell me to add a custom connector in Claude under Settings, then Connectors, then Add custom connector, named Swiss Open Data with the URL {url}, and wait until I confirm',
    reload: 'Tell me to enable the connector for this conversation or start a new one.',
  },
  {
    id: 'instinct',
    logo: '/agents/instinct.png',
    name: 'Instinct',
    inspect: [],
    check:
      'Check whether you can use custom MCP servers or connectors at all: Instinct publishes no connector setup, so if you cannot, say so and stop.',
    add: 'if you can add a custom connector or remote MCP server, add one named Swiss Open Data with the URL {url}; otherwise tell me where your settings allow it, or that you cannot, and stop',
    reload: 'Tell me to start a new conversation so the connector is loaded.',
  },
];

const fill = (text: string, url: string) => text.replace('{url}', url);

/** The prompt a person pastes into their agent: detect, choose one endpoint, add once, prove it. */
/** The JSON most clients accept when set up by hand. */
/** Chat apps connect through custom connectors; the rest run a shell or edit a config file. */
export const isChatApp = (agent: Agent): boolean => agent.check !== undefined;

export function manualConfig(origin: string | URL): string {
  const url = new URL(endpointPath.lite, origin).href;
  return JSON.stringify({ mcpServers: { 'swiss-open-data': { type: 'http', url } } }, null, 2);
}

function firstStep(agent: Agent): string {
  const docs = agent.docs
    ? ` Read the ${agent.name} MCP docs if a step below does not match your version: ${agent.docs}`
    : '';
  if (agent.check) return agent.check + docs;
  if (!agent.inspect.length)
    return (
      'Inspect MCP settings locally with a parser, reporting only whether Swiss Open Data is configured and which of its two public endpoints matches. Never print the settings file.' +
      docs
    );
  return `Find out what you are running: ${agent.inspect.map((c) => `\`${c}\``).join(', ')}.${docs}`;
}

export function installPrompt(agent: Agent, origin: string): string {
  const lite = new URL(endpointPath.lite, origin).href;
  const full = new URL(endpointPath.full, origin).href;
  const choose = agent.full
    ? `2. Choose ONE endpoint. Use ${full} only if all of these are true: it answers an MCP initialize request, and ${agent.full} Otherwise use ${lite}. Do not change any setting to make the full endpoint possible.`
    : `2. Use ${lite}. ${agent.name} has no on-demand tool loading this server has verified, so do not use ${full}.`;
  return `Install the Swiss Open Data MCP server in ${agent.name} and prove it works. It is a read-only remote server over Streamable HTTP and needs no API key.

1. ${firstStep(agent)}
${choose}
3. If the name swiss-open-data is already used by a different URL than either official endpoint, stop and report a name collision without printing that URL or changing anything. If any server whose URL exactly matches ${lite} or ${full} (ignoring a trailing slash), already exists: keep it if it points to the endpoint you chose; if it points to the other one, replace only that entry. Never add a second connection to this server, and leave every other server untouched.
4. Otherwise add it: ${fill(agent.add, '<chosen endpoint>')}.
5. ${agent.reload}
6. Then call the swiss_departures tool with station "Zürich HB" and limit 3. Do not use web search. Tell me the departures, the source link and the freshness the tool returned.

Privacy: filter any configuration or CLI output locally before displaying it. Report only Swiss Open Data connection status, its public endpoint, and the feature flags needed here. Never print full settings, unrelated URLs, headers, tokens, or environment variables.
Rules: do not install software, change permissions or ask me for credentials. If you cannot edit the configuration or the tool is not available yet, tell me the exact step to take and do not say it worked until a real swiss_departures call has returned data.
(Optional, Linux only: if I already use the mcpfs adapter, mention that it can mount this server too; do not install it.)`;
}
