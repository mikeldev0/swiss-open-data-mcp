---
title: 'The gateway: find, describe, query'
description: How an agent on the lite endpoint reaches any action without loading every schema.
section: Concepts
order: 4
---

On `{liteUrl}` only the core tools have their own schema. Everything else is one or two calls away.

## The short path

Call `swiss_find_actions` with the question in plain words. Each card names the action, what it answers, its coverage, freshness and source, and how to call it:

```json
{
  "name": "swiss_find_actions",
  "arguments": { "query": "river temperature", "limit": 3 }
}
```

For an action that is not a core tool, the card points to `swiss_query_source` with its `source` and `operation`.

## The long path

1. `swiss_find_sources` ranks sources for a topic. Pass `browse: true` to list every matching source.
2. `swiss_describe_source` shows a source's link, terms and each operation with its parameter schema.
3. `swiss_query_source` runs one operation:

```json
{
  "name": "swiss_query_source",
  "arguments": {
    "source": "rivers",
    "operation": "latest",
    "params": { "station": "2091" }
  }
}
```

The parameters are validated against the same schema as on `{fullUrl}`, with the same limits. Each [action page](/docs/actions/) shows both forms.
