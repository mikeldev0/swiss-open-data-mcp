import { findTool, gatewayTools } from '../mcp/names';

/** Prompt that asks an agent to install this MCP server; shared by the page and its client script. */
export const agentPrompt = (
  endpoint: string,
) => `Install the "swiss-open-data" MCP server for me and check that it works.

Remote server, Streamable HTTP, read-only, no API key:
${endpoint}

Use the method that fits the client you are running in:
- Claude Code: claude mcp add --transport http swiss-open-data ${endpoint}
- Codex CLI: codex mcp add swiss-open-data --url ${endpoint}
- Gemini CLI: gemini mcp add --transport http swiss-open-data ${endpoint}
- Cursor, VS Code, Windsurf and others: add a remote MCP server with this URL to the MCP config.
- Claude.ai or ChatGPT: tell me to add it as a custom connector with this URL.

Then call ${findTool} with live_only true and summarise what I can ask.
How to use it: core tools for places, transport and open-data catalogues;
for anything else call ${gatewayTools.join(', then ')}.`;
