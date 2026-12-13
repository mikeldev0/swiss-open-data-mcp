---
title: Lite and full endpoints
description: Two addresses, one catalogue. Lite keeps the tool list short; full lists every action as its own tool.
section: Get started
order: 3
---

Both endpoints speak Streamable HTTP (`POST`, JSON responses) and serve the same {actions} actions. They differ only in what `tools/list` returns.

| Endpoint    | Tools       | Best for                                                                 |
| ----------- | ----------- | ------------------------------------------------------------------------ |
| `{liteUrl}` | {tools}     | Every client. Core tools plus a gateway that reaches every other action. |
| `{fullUrl}` | {fullTools} | Clients that load MCP tools on demand, such as tool search.              |

The table counts read-only tools. With `swiss_send_feedback` enabled, `tools/list` returns {toolsWithFeedback} tools on Lite and {fullToolsWithFeedback} on Full.

You can query {live} of the {sources} indexed sources. The rest are listed for reference.

## Lite

Lite keeps your agent's context small: it loads a schema only for the action it needs. It lists two kinds of tool.

The core tools answer the most common questions directly:

{coreTools}

The gateway reaches every other action. [The gateway](/docs/gateway/) shows a full round trip.

| Tool                    | Does                                               |
| ----------------------- | -------------------------------------------------- |
| `swiss_find_actions`    | Finds the actions that answer a question.          |
| `swiss_find_sources`    | Ranks the sources that match a topic.              |
| `swiss_describe_source` | Shows a source's terms, operations and parameters. |
| `swiss_query_source`    | Runs one operation of a live source.               |

## Full

Full lists every action as its own tool with its own schema. Use it only when your client defers tool definitions until they are needed; otherwise every schema lands in your agent's context.

The install prompt checks this for your client and chooses for you.
