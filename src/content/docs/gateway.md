---
title: 'The gateway: find, describe, query'
description: How an agent on the lite endpoint reaches any action without loading every schema.
section: Concepts
order: 4
---

If the tool is listed on `{liteUrl}` and you know its arguments, call it directly. If you already know the gateway operation, call `swiss_query_source` with its `source`, `operation` and `params`. No discovery call is required.

## Know the task, but not the action?

Search with `swiss_find_actions`. This example searches for the commercial register using the German word “Firmenregister”:

{findExample}

The finder returns up to three action cards by default (up to ten with `limit`). Check `call.tool` on your chosen card:

- **Direct tool** (for example, `swiss_departures`): look up that tool’s `inputSchema` in `tools/list` if you need its arguments, then call it directly.
- **Gateway** (`swiss_query_source`): reuse `call.source` and `call.operation`. If you need the parameter schema, pass those two values to `swiss_describe_source` first. Run the operation with the arguments in `params`.

The card describes how to run an action; it is not a company lookup result.

## Don’t know which sources exist?

1. Search by topic with `swiss_find_sources`. It returns up to five matches; `browse: true` returns all matches, without dropping your filters.
2. Check `status`. A `catalogue_only` entry such as Lobbywatch is a reference link, not something you can query here. Use `live_only: true` for sources with callable tools or operations; this says nothing about the age of their data.
3. If the entry lists `tools`, use the named tool. For `operations`, pass the entry’s `id` as `source` to `swiss_describe_source` to see the parameter schemas, then run the chosen operation with `swiss_query_source`:

{queryExample}

Lite and `{fullUrl}` use the same schema and limits for an action. Its [action page](/docs/actions/) shows how to call it; core tools use the same direct call on both endpoints.
