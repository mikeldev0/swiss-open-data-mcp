---
title: Limits and errors
description: Bounds that keep the server fast and fair, and what an agent sees when a call fails.
section: Concepts
order: 6
---

## Limits

| Limit                | Value                                                     |
| -------------------- | --------------------------------------------------------- |
| Requests per IP      | {rateLimit} per minute, then `429` with `Retry-After: 60` |
| Request body         | {requestKiB} KiB, then `413`                              |
| Provider answer time | {providerSeconds} s                                       |
| Provider response    | {providerMB} MB                                           |
| Result size          | {resultChars} characters                                  |

Results also cap how many items they return; each action's `limit` parameter shows its range.

## HTTP errors

| Status | When                                                  |
| ------ | ----------------------------------------------------- |
| `403`  | The request has an `Origin` header from another site. |
| `405`  | The method is not `POST`.                             |
| `413`  | The body is larger than the limit.                    |
| `429`  | Too many requests from your IP. Wait a minute.        |

## Tool errors

A failed call returns a tool result with `isError: true` and one of these messages:

- The validation message, when the arguments do not match the action's schema. Fix the arguments and call again.
- `Provider HTTP <status>`, when the provider answers with an error.
- `Result too large; lower the limit`, when the answer exceeds the result size.
- `The upstream data could not be retrieved. Retry later or visit the source directly.` for anything else, such as a timeout.

The server never replaces a failed answer with made-up data.
