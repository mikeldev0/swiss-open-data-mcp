---
title: Limits and errors
description: Bounds that keep the server fast and fair, and what an agent sees when a call fails.
searchTerms: HTTP 200 400 403 405 413 429 503 Retry-After
section: Concepts
order: 6
---

## Limits

| Limit                        | Value                                                               |
| ---------------------------- | ------------------------------------------------------------------- |
| Configured requests per IP   | {rateLimit} per minute                                              |
| Request body                 | {requestKiB} KiB, then `413`                                        |
| Provider answer time         | {providerSeconds} s (STAT-TAB table queries: {tableQuerySeconds} s) |
| Provider response            | {providerMB} MB (federal vote files: {voteFileMB} MB)               |
| Serialized structured result | {resultChars} UTF-16 code units                                     |

The four public MCP profiles share this allowance. If several clients connect from the same IP address, their requests count together. [Cloudflare](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) applies the limit approximately at each location, not as an exact worldwide quota per person. On HTTP 429, wait for the time in the returned `Retry-After` header (currently {retryAfterSeconds} seconds).

The timeout applies to each provider request, not the whole tool call. Journey searches may retry transient failures; the fare quote itself is never retried.

The result limit counts the length of `JSON.stringify(structuredContent)` in JavaScript, not bytes transferred over HTTP. The JSON-RPC envelope and the text copy also take up space.

## Pagination

Check the selected action’s input schema. Some actions accept neither `limit` nor `offset`; others accept only `limit`, and the allowed ranges vary. A `null` value for `total_matching_records` or `total_count` means the source gives no reliable total.

For example, [`swiss_alemannic_wikipedia`](/docs/actions/swiss_alemannic_wikipedia/) accepts `limit` from 1 to 10 and `offset` from 0 to 1000. With `limit: 10`, request offsets 0, 10, 20 and so on. Stop if a page has fewer than 10 items, or after offset 1000. If that last page is full and the total is unknown, more matches may exist: do not request offset 1010 or report the result as complete.

## HTTP errors

| Status | When                                                       |
| ------ | ---------------------------------------------------------- |
| `400`  | Invalid request, e.g. a batch of JSON-RPC messages.        |
| `403`  | The request has an `Origin` header from another site.      |
| `405`  | The method is not `POST`.                                  |
| `413`  | The body is larger than the limit.                         |
| `429`  | Too many requests from your IP. Wait a minute.             |
| `503`  | The MCP rate limiter is unavailable; the tool did not run. |

## Tool errors

HTTP 200 means the MCP server answered the request, not that the tool found the data. An HTTP rejection, such as 429 for too many requests, prevents the tool from running.

In the JSON-RPC response, a top-level `error` reports a protocol error. If there is a `result` instead, `result.isError: true` means the tool failed. For example, if the data provider returns HTTP 503, the MCP server can still send HTTP 200 with a tool error. The 503 belongs to the provider, not the MCP endpoint.

Examples of tool errors:

- The validation message, when the arguments do not match the action's schema. Fix the arguments and call again.
- `Provider HTTP <status>`, when the provider answers with an error.
- `Result too large; lower the limit`, when the answer exceeds the result size.
- `The upstream data could not be retrieved. Retry later or visit the source directly.` for anything else, such as a timeout.

The server never replaces a failed answer with made-up data.
