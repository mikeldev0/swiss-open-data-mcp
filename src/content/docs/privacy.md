---
title: Privacy and terms of use
description: 'What the service processes, what private metrics contain, and how public data may be used.'
searchTerms: cookies telemetry analytics tracking
section: Concepts
order: 6.5
---

Swiss Open Data MCP is an independent service for querying public Swiss data, operated by Mikel Echeverria. It is not a government service and requires no account. Use public places and organisations for lookups, not private addresses, personal information or secrets.

## Requests and providers

Lookups are read-only. For example, a timetable lookup sends the requested station name to the transport provider; it does not change the timetable.

The service does not maintain a query history or log query contents. Cloudflare processes connection metadata, including the connecting IP for abuse prevention. Each provider receives only the data its operation needs. Your MCP client, Cloudflare and data providers may separately process or retain information under their own policies; the restrictions on our technical metrics do not change those practices.

For instance, [Opendata.ch](https://transport.opendata.ch/privacy.html) retains full request URLs and parameters for 30 days and publishes requested station boards and connections without linking them to callers for 35 days. Stick to public stops and avoid sensitive journeys.

## Private technical metrics

The four public MCP endpoints, Lite, Full, Claude and OpenAI, record the minimum technical events needed to diagnose failures, measure latency and calculate error rates. They do not record visits to the website or requests to the isolated Muse review Worker. A live example on the website, or a personal Muse connection, still counts as a call if it uses a public MCP endpoint.

A metric may contain only:

- The registered tool name and the server-defined catalogue source identifier, when a registered source action is resolved.
- The MCP profile, event kind (tool or HTTP rejection), outcome and fixed error category.
- The elapsed time in milliseconds, endpoint HTTP status and upstream HTTP status when applicable.

Cloudflare adds a timestamp. These metrics do **not** contain request arguments, search text, coordinates, URLs, result contents, IP addresses, headers, caller or request identifiers, intent labels, error messages or stack traces.

Only viewers with authorised analytics access to the Cloudflare account can read the dataset; it is not publicly available. [Cloudflare Workers Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/) retains these events for three months and may sample them. The dataset is used to diagnose and improve service reliability, not to reconstruct individual users' activities.

## Optional feedback

When available on Lite or Full, `swiss_send_feedback` writes a report to Braintrust. Your client must ask for your explicit approval before sending it and must not retry automatically: a second call can create a second report. Claude and OpenAI do not offer this tool. Ordinary hosted lookups do not send traces to Braintrust.

The report identifies the tool and a predefined issue category. It can include a predefined symptom or intent, but not free text, conversations or your email address. The server generates a report ID. If operator notifications are enabled, the maintainer can receive the labels, time and report ID by email.

## Website preferences

Your browser remembers the theme, language and which new tools you have seen on this device. These preferences are not visitor identifiers.

Cloudflare’s own network and zone statistics are separate from these application metrics. The website does not install an analytics script or use cookies to count visits. Depending on the plan, Cloudflare may show the operator aggregated traffic statistics; these are not counts of unique people.

## Terms of use

Respect the original sources' attribution and reuse terms. The [MIT software licence](https://github.com/mikeldev0/swiss-open-data-mcp/blob/main/LICENSE) does not license third-party data. The service is rate limited; results may be delayed, incomplete or unavailable. Check timestamps and consult original providers for authoritative information and official warnings. See [freshness and citations](/docs/freshness/) and [limits and errors](/docs/limits/).

Existing connector documents describe their specific scope:

- [Claude privacy policy](/claude-privacy.txt)
- [OpenAI privacy policy](/plugin-privacy.txt) and [terms of use](/plugin-terms.txt)
- [Isolated Muse review privacy policy](/muse-privacy.txt) and [terms of use](/muse-terms.txt)

For a general question, use the [public issue tracker](https://github.com/mikeldev0/swiss-open-data-mcp/issues) without posting private details. For a security problem, use **Report a vulnerability** under [Security → Advisories](https://github.com/mikeldev0/swiss-open-data-mcp/security/advisories) instead.
