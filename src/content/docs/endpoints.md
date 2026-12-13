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

## Lite

Lite lists the core tools ({coreTools}) and the gateway: `swiss_find_actions`, `swiss_find_sources`, `swiss_describe_source` and `swiss_query_source`. Your agent's context stays small; it loads a schema only for the action it needs. See [The gateway](/docs/gateway/).

## Full

Full lists every action as its own tool with its own schema. Use it only when your client defers tool definitions until they are needed; otherwise every schema lands in your agent's context.

The install prompt checks this for your client and chooses for you.
