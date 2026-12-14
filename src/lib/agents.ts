import { endpointPath } from '@/mcp/names';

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
  /** The client's official MCP documentation. */
  docs: string;
  /** Whether this repo tested setup in a real client, not every tool or account. */
  tested: boolean;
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

// Shared verbatim by the install prompt and every translation of the setup guide.
export const setup = {
  antigravity: 'agy mcp add --type http swiss-open-data {url}',
  opencodeList: 'opencode mcp list',
  remote: '"swiss-open-data": { "type": "remote", "url": "{url}" }',
  http: '"swiss-open-data": { "type": "http", "url": "{url}" }',
  cursor: '"swiss-open-data": { "url": "{url}" }',
  claw: 'openclaw mcp add swiss-open-data --url {url} --transport streamable-http',
  probe: 'openclaw mcp doctor swiss-open-data --probe',
  connector: 'Connect apps → Add a custom connector → Remote HTTPS',
  codex: 'codex mcp add swiss-open-data --url {url}',
  claude: 'claude mcp add --transport http --scope user swiss-open-data {url}',
};

export const agents: Agent[] = [
  {
    id: 'claude-code',
    tested: true,
    logo: '/agents/claude-code.svg',
    name: 'Claude Code',
    docs: 'https://code.claude.com/docs/en/mcp',
    inspect: ['claude --version', 'claude mcp list'],
    add: `run \`${setup.claude}\``,
    full: 'Tool Search is on: it is on by default and off only when ENABLE_TOOL_SEARCH is "false" in your environment or in the "env" block of your Claude Code settings. Check both; if either says false, or you cannot tell, Tool Search is off.',
    reload: 'Tell me to start a new Claude Code session (or run /mcp) so the server is loaded.',
  },
  {
    id: 'opencode',
    tested: true,
    logo: '/agents/opencode.svg',
    name: 'OpenCode',
    docs: 'https://opencode.ai/docs/mcp-servers/',
    inspect: ['opencode --version', setup.opencodeList],
    // `opencode mcp add` 2.4.5 writes mcp.servers, which its own `mcp list` ignores; the
    // documented shape below connects.
    add: `in your global opencode.json (usually ~/.config/opencode/opencode.json), add ${setup.remote} inside the top-level "mcp" object, keeping valid JSON; then check that \`${setup.opencodeList}\` shows it connected`,
    full: 'Code Mode is on: the "codemode" setting in your global or project opencode.json is absent or true (it defaults to true). If it is false, or your version has no Code Mode, it is off.',
    reload: 'Tell me to restart OpenCode so the server is loaded.',
  },
  {
    id: 'codex',
    tested: true,
    logo: '/agents/codex.svg',
    name: 'Codex',
    docs: 'https://learn.chatgpt.com/docs/extend/mcp?surface=cli',
    inspect: ['codex --version', 'codex mcp list', 'codex features list'],
    add: `run \`${setup.codex}\``,
    full: '`codex features list` shows MCP tool search enabled for this version (for example tool_search_always_defer_mcp_tools set to true), and the Codex documentation for your version lists your current model as supporting tool search. If either is missing, or you cannot confirm the model, it is off.',
    reload: 'Tell me to start a new Codex session so the server is loaded.',
  },
  {
    id: 'antigravity',
    tested: true,
    logo: '/agents/antigravity.svg',
    name: 'Google Antigravity',
    docs: 'https://antigravity.google/docs/mcp',
    inspect: ['agy --version', 'agy mcp list'],
    add: `run \`${setup.antigravity}\``,
    full: 'MCP tools load lazily: that is the default, so it holds unless ~/.gemini/config/mcp_config.json or the workspace .agents/mcp_config.json sets "eager": true for tools of this server, or you are running a mode that the Antigravity docs say loads every tool up front.',
    reload: 'Tell me to reload Antigravity (or open a new conversation) so the server is loaded.',
  },
  {
    id: 'hermes',
    tested: true,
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
    tested: false,
    logo: '/agents/vscode.png',
    name: 'VS Code (Copilot)',
    docs: 'https://code.visualstudio.com/docs/copilot/customization/mcp-servers',
    inspect: ['code --version'],
    add: `run the command palette action "MCP: Open User Configuration" (or edit the user-profile mcp.json) and add ${setup.http} inside the top-level "servers" object, keeping valid JSON; then check it with "MCP: List Servers"`,
    reload:
      'Tell me to start the server from "MCP: List Servers" (or reload the window) and open a new chat in agent mode.',
  },
  {
    id: 'grok-build',
    tested: false,
    logo: '/agents/grok-build.svg',
    name: 'Grok Build (Cursor)',
    docs: 'https://docs.grok.com/build/agents-window/mcp',
    inspect: [],
    add: `in ~/.cursor/mcp.json add ${setup.cursor} inside the top-level "mcpServers" object, creating the file if it is missing and keeping valid JSON; then check the server under Customize in the Agents Window`,
    reload:
      'Tell me to reload the editor or restart the Grok Build session; if the server fails, read the MCP Logs in the Output panel.',
  },
  {
    id: 'openclaw',
    tested: false,
    logo: '/agents/openclaw.svg',
    name: 'OpenClaw',
    docs: 'https://docs.openclaw.ai/tools/mcp',
    inspect: ['openclaw --version', 'openclaw mcp --help'],
    add: `only if this version provides the mcp command and remote HTTP transport, run \`${setup.claw}\`; otherwise stop and tell me this version lacks the documented command. After adding, \`${setup.probe}\``,
    reload: 'Tell me to start a new OpenClaw session so the server is loaded.',
  },
  // The vendor documents remote HTTPS and a manual desktop fallback. Not tested end-to-end.
  {
    id: 'grok-bot',
    tested: false,
    logo: '/agents/grok-bot.svg',
    name: 'Grok Bot',
    docs: 'https://docs.grok.com/grok-bot/computer-and-apps',
    inspect: [],
    check:
      'Check whether Swiss Open Data is already connected. A team admin may block external servers; if so, stop without trying to bypass the policy.',
    add: `add Swiss Open Data by its remote HTTPS MCP URL {url}, without credentials. If manual setup is required, ask me to use the desktop app: ${setup.connector}, enter the URL and choose Add plugin`,
    reload:
      'Use or attach the connector in the next message. If it is not available, stop and say so.',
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
  return `Install the Swiss Open Data MCP server in ${agent.name} and prove it works. Use Streamable HTTP and only read-only tools. No API key is needed. Never send feedback during setup.

1. ${firstStep(agent)}
${choose}
3. If the name swiss-open-data is already used by a different URL than either official endpoint, stop and report a name collision without printing that URL or changing anything. If any server whose URL exactly matches ${lite} or ${full} (ignoring a trailing slash), already exists: keep it if it points to the endpoint you chose; if it points to the other one, replace only that entry. Never add a second connection to this server, and leave every other server untouched.
4. Otherwise add it: ${fill(agent.add, '<chosen endpoint>')}.
5. ${agent.reload}
6. Discover swiss_find_actions on that connection and call it with {"query":"swiss_departures"}. Confirm the connection only if the built-in catalogue returns the swiss_departures action. Do not use web search.
7. Separately, call swiss_departures with station "Zürich HB" and limit 3. Report departures, source link and freshness, or the live check failure. A provider outage does not invalidate the connection. Do not reconfigure or retry on failure.

Privacy: filter any configuration or CLI output locally before displaying it. Report only Swiss Open Data connection status, its public endpoint, and the feature flags needed here. Never print full settings, unrelated URLs, headers, tokens, or environment variables.
Rules: do not install software, change permissions or ask me for credentials. If you cannot edit the configuration or cannot verify the connection, stop and tell me the exact step to take.
(Optional, Linux only: if I already use the mcpfs adapter, mention that it can mount this server too; do not install it.)`;
}
