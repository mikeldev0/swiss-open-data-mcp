---
title: Limits and errors
description: Bounds that keep the server fast and fair, and what an agent sees when a call fails.
section: Concepts
order: 6
---

## Limits

| Limit                | Value                                                                      |
| -------------------- | -------------------------------------------------------------------------- |
| Requests per IP      | {rateLimit} per minute, then `429` with `Retry-After: {retryAfterSeconds}` |
| Request body         | {requestKiB} KiB, then `413`                                               |
| Provider answer time | {providerSeconds} s (STAT-TAB table queries: {tableQuerySeconds} s)        |
| Provider response    | {providerMB} MB (federal vote files: {voteFileMB} MB)                      |
| Result size          | {resultChars} characters                                                   |

The timeout applies to each provider request, not the whole tool call. Journey searches may retry transient failures; the fare quote itself is never retried.

Results also cap how many items they return; each action's `limit` parameter shows its range.

- A `total_matching_records` or `total_count` of `null` means the source gives no reliable total: where the action takes `offset`, page until fewer rows than `limit` come back.

## HTTP errors

| Status | When                                                  |
| ------ | ----------------------------------------------------- |
| `403`  | The request has an `Origin` header from another site. |
| `405`  | The method is not `POST`.                             |
| `413`  | The body is larger than the limit.                    |
| `429`  | Too many requests from your IP. Wait a minute.        |

## Tool errors

Even with HTTP 200, first check for a JSON-RPC `error`. If the response contains a `result`, check `result.isError`. Examples of tool errors:

- The validation message, when the arguments do not match the action's schema. Fix the arguments and call again.
- `Provider HTTP <status>`, when the provider answers with an error.
- `Result too large; lower the limit`, when the answer exceeds the result size.
- `The upstream data could not be retrieved. Retry later or visit the source directly.` for anything else, such as a timeout.

The server never replaces a failed answer with made-up data.
