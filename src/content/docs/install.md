---
title: Install in your agent
description: Paste the install prompt from the home page, or add the endpoint yourself with your agent's own MCP command.
section: Get started
order: 2
---

## The quick way

Open the [home page](/), pick your agent and copy the prompt. Your agent checks its version, adds the server with its own command and tells you how to reload it. You never edit JSON yourself.

## By hand

Add `{liteUrl}` as a remote (Streamable HTTP) MCP server. It needs no headers and no credentials.

{agents}

Connect one endpoint, never both. Use `{fullUrl}` only when your client loads MCP tools on demand; see [Endpoints](/docs/endpoints/).

## Check it works

Ask your agent which tools it has from `swiss-open-data`, then ask a question it can only answer with them, such as the next departures from your station.
