---
title: 'MCP endpoints'
description: 'Compare Lite, Full and the read-only profiles for Claude and ChatGPT.'
section: Get started
order: 3
searchTerms: initialize notifications/initialized tools/list {mcpProtocolHeader}
---

Lite and Full use Streamable HTTP (`POST`, JSON responses). They support the same {actions} actions, but `tools/list` returns different tools for each endpoint.

| Endpoint    | Read-only tools | Best for                                                                 |
| ----------- | --------------- | ------------------------------------------------------------------------ |
| `{liteUrl}` | {tools}         | Every client. Core tools plus a gateway that reaches every other action. |
| `{fullUrl}` | {fullTools}     | Clients that load MCP tools on demand, such as tool search.              |

- **Full**: {actions} catalogue actions + {fullUtilities} utilities = **{fullTools} read-only tools**.
- **Lite** includes the same utilities but lists only core actions as individual tools. Use the [gateway]({docs}/gateway/) for the rest.

Both include `{findActionsTool}` to find an action, `{catalogSearchTool}` to search for datasets and `{datasetRecordsTool}` to read records from supported portals.

**Optional feedback.** Both endpoints also offer `{feedbackTool}`, which sends a report and is not read-only. The table counts read-only tools only: with feedback enabled, `tools/list` returns {fullToolsWithFeedback} tools on Full ({fullTools} read-only plus the feedback tool) and {toolsWithFeedback} on Lite ({tools} read-only plus the feedback tool).

**Sources.** You can query {live} of the {sources} indexed sources. The rest are listed for reference.

## Lite

Lite keeps your agent's context small: it loads a schema only for the action it needs.

The core tools answer the most common questions directly:

{coreTools}

The gateway reaches every other action. [The gateway]({docs}/gateway/) shows a full round trip.

| Tool             | Does                                               |
| ---------------- | -------------------------------------------------- |
| `{findTool}`     | Ranks the sources that match a topic.              |
| `{describeTool}` | Shows a source's terms, operations and parameters. |
| `{queryTool}`    | Runs one operation of a live source.               |

## Full

Full lists every action as its own tool with its own schema. Use it only when your client defers tool definitions until they are needed; otherwise every schema lands in your agent's context.

The install prompt checks this for your client and chooses for you.

## Connector and plugin profiles

`tools/list` describes the server, not the version approved in a directory. [Choose a setup]({docs}/install/) and check which tools your app enables.

- **Claude**: `{claudeUrl}` offers {claudeTools} read-only tools. Only on Claude: {claudeOnly}.
- **ChatGPT**: `{chatgptUrl}` offers {chatgptTools} read-only tools. Only on ChatGPT: {chatgptOnly}.

Neither profile includes the gateway, `{findActionsTool}` or feedback. For departures, use a published stop ID (`station_id`: `8503000` for Zürich HB), not a name. Test-only tools are excluded.

**Meta Muse**: the tested [Custom Connector]({docs}/install/#meta-muse) uses Lite in read-only mode. Leave feedback disabled.

## For HTTP clients

If you use Claude or another MCP client, it starts the connection for you. You can ask your question without sending the messages below. Opening the endpoint in a browser is not a connection test: the browser sends a `GET`, so a **405** is expected.

<details class="doc-disclosure">
<summary>

### Advanced HTTP integration

</summary>

To check the connection yourself, send the three JSON messages below in order. Send each as a **separate POST** to `{liteUrl}`, with `Content-Type: application/json` and `Accept: {acceptedMcpMedia}`. The server returns JSON for requests and keeps no persistent session or `GET` event stream.

1. **Agree on a protocol version.** `initialize` returns `result.protocolVersion`. Supported revisions: {supportedProtocols}. If the revision you requested is not supported, the server proposes `{preferredProtocol}`. Continue only if your client supports the reply.

   {initializeRequest}

2. **Confirm the client is ready.** From the second POST on, set `{mcpProtocolHeader}` to that returned revision. `notifications/initialized` has no `id`; expect HTTP 202 and an empty body.

   {initializedNotification}

3. **List the tools.** `tools/list` returns the tools for the endpoint you chose in `result.tools`; it does not call any of them.

   {listToolsRequest}

</details>
