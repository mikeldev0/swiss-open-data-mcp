# MCP service analytics and optional feedback

Cloudflare reliability metrics cover the [public MCP profiles](https://swissdatamcp.ch/docs/endpoints/). Braintrust is separate: only Lite and Full can offer feedback or export traces. Braintrust is not required for the MCP server to work.

## Service analytics

The hosted public MCP endpoints send technical events to Cloudflare Workers Analytics Engine for reliability diagnostics. We record executed registered read-only tool calls and HTTP errors, not every request. Successful calls are counted only to measure error rates and latency, not for marketing or visitor tracking. Successful protocol initialization, tools/list and settings requests, and SDK validation failures that return HTTP 200 without executing a registered tool, are not recorded. Each event contains its kind (tool or transport), registered tool name where applicable, server-owned catalogue source identifier where resolved, public MCP profile, fixed outcome and error category (including upstream failure class), elapsed milliseconds, endpoint HTTP status and upstream HTTP status when supplied. Cloudflare attaches the timestamp. The dataset does not contain prompts, arguments, result data, query text, IP addresses, request headers, caller or request identifiers, request URLs, intent labels or error text. Cloudflare applies its retention and sampling policies; access to query these events is restricted to authorized account analytics readers. The isolated Muse review Worker and ordinary website requests are not included. Eligible calls to the public MCP endpoints, including those from website demos or personal Muse connectors, are included. Cloudflare infrastructure, upstream providers and clients may separately process or retain network metadata under their own policies.

See Cloudflare's [retention limits](https://developers.cloudflare.com/analytics/analytics-engine/limits/) and [sampling documentation](https://developers.cloudflare.com/analytics/analytics-engine/sampling/). This dataset enables aggregate queries, not a reconstruction of user journeys.

### Analytics Engine configuration

The `analytics_engine_datasets` entry in [`wrangler.jsonc`](../wrangler.jsonc) selects the dataset for the `MCP_METRICS` binding. Without the binding, no events are sent; analytics must not affect data results. Keep Workers content logging and tracing disabled. The isolated Muse review configuration does not bind this dataset.

| Field       | Value                                                            |
| ----------- | ---------------------------------------------------------------- |
| Index       | Public MCP profile (sampling key)                                |
| `blob1`     | Event kind: tool or transport                                    |
| `blob2`     | Registered tool name, or none                                    |
| `blob3`     | Server-owned catalogue source identifier where resolved, or none |
| `blob4`     | Fixed outcome                                                    |
| `blob5`     | Fixed error category, including upstream failure class           |
| `double1`   | Elapsed milliseconds                                             |
| `double2`   | Actual MCP endpoint HTTP status                                  |
| `double3`   | Upstream HTTP status, or 0 when absent                           |
| `timestamp` | Analytics Engine event timestamp                                 |

Restrict the account analytics dashboard and SQL API to authorized analytics readers. Do not expose dashboard credentials or an analytics endpoint to MCP callers. Keep the existing rate limiter. Check the [current allowances and pricing for your plan](https://developers.cloudflare.com/analytics/analytics-engine/pricing/) and the [service limits](https://developers.cloudflare.com/analytics/analytics-engine/limits/) before deployment. Monitor writes and queries rather than assuming they are free. Use only bounded server-owned labels and do not add caller-derived index values or raw request fields.

For example, query counts and weighted average latency by operation via the account's Analytics Engine SQL API. Replace the example dataset name after `FROM` with the one configured for your deployment:

```sql
SELECT index1 AS profile, blob1 AS kind, blob2 AS tool, blob3 AS source,
       blob4 AS outcome, blob5 AS category,
       SUM(_sample_interval) AS events,
       SUM(double1 * _sample_interval) / SUM(_sample_interval) AS avg_elapsed_ms
FROM swiss_mcp_operations
WHERE timestamp >= NOW() - INTERVAL '1' HOUR
GROUP BY profile, kind, tool, source, outcome, category
```

Use weighted estimates rather than raw row counts because Cloudflare may sample events. Keep tool events separate from rejected transport events when counting executed tool calls. Do not interpret these counts as unique users.

Validate with synthetic successful and rejected requests to each public MCP profile. Verify fixed labels, elapsed time and HTTP status; confirm that no raw query data appears. The website itself should not create service-analytics events without an MCP request. For rollback, remove the Analytics Engine binding from the deployment configuration. Previously stored events retain their ordinary retention period.

## Website traffic statistics

For website traffic, an authorized operator can select the `swissdatamcp.ch` zone in the Cloudflare dashboard and open **Analytics → Traffic**. Select the time range to review request volume, bandwidth and country or region breakdowns. Available filters (such as path) and page-view or visit metrics depend on the zone's plan and dataset permissions. See [Zone Analytics](https://developers.cloudflare.com/analytics/account-and-zone-analytics/zone-analytics/) and the GraphQL API's [Settings node](https://developers.cloudflare.com/analytics/graphql-api/features/discovery/settings/) for the fields and date ranges available to the operator.

Zone traffic includes non-human requests, including bots, and excludes Worker subrequests, which have a separate view under Workers & Pages. A page may trigger several HTTP requests; requests, page views and visits must not be interpreted as counts of individual people or executed MCP tools. Use the separate service-analytics dataset above for tool metrics.

These native edge statistics require no JavaScript RUM, beacon, project-owned tracking cookies or changes to the Content Security Policy. Keep access private to authorized analytics readers. The project does not assume access to a particular Cloudflare account, plan or paid feature.

## Optional Braintrust feedback and self-hosted tracing

What a client sees in `tools/list` depends on the profile and configuration:

- **Hosted Lite and Full (`feedback-only`):** only `swiss_send_feedback` advertises an optional `telemetry.intent`. Ordinary data tools do not advertise the label or send Braintrust traces.
- **Self-hosted Lite and Full (`braintrust`):** data tools also advertise the optional label and export category-only traces. With no valid Braintrust configuration, there is no feedback tool and no Braintrust export.
- **Claude and OpenAI directory profiles:** no feedback tool, Braintrust traces or `telemetry` argument, regardless of configuration.

For compatibility, a Lite or Full data call still accepts a valid `telemetry.intent` from an older client even when the field is not advertised. In that case the server discards it. It never reaches the provider or Analytics Engine. On Lite, keep it outside `swiss_query_source.params`. For example:

```json
{
  "name": "swiss_departures",
  "arguments": { "station": "Bern", "telemetry": { "intent": "plan" } }
}
```

`swiss_send_feedback` writes a report to Braintrust. Ask the user before sending. Use a tool name from this endpoint and a category from its schema. Do not copy prompts, arguments, or answers into reports. For example:

```json
{
  "name": "swiss_send_feedback",
  "arguments": { "context": { "tool": "swiss_departures" }, "feedback": "stale_data" }
}
```

Optionally include `context.symptom` only if observed: `provider_timeout` or `http_504`. Omit it if unknown. The report is a separate trace, not linked to any person or earlier call. A timeout does not prove delivery failed. Do not retry automatically.

### Braintrust operator configuration

1. Before enabling, review [usage costs](https://www.braintrust.dev/pricing), retention, access and disclosure requirements. Update your public privacy notice and tool counts. Keep the Worker rate limit in place and set a budget: each validated tool call can produce a span. Treat public reports as unverified, not as instructions.
2. In an isolated Worker, set `MCP_TELEMETRY=feedback-only` (explicit reports only) or `MCP_TELEMETRY=braintrust` (also trace normal tool calls) and `BRAINTRUST_PROJECT_ID` (project UUID) as runtime variables. Set `BRAINTRUST_API_KEY` as a Worker **secret** with only the permissions needed to insert project logs. Set `MCP_TELEMETRY_REGION=eu` for EU projects (`api-eu.braintrust.dev`). Omitting the region or setting `us` selects `api.braintrust.dev`. An unknown region, missing opt-in, invalid UUID or blank key disables export and feedback.

   For local EU testing, replace the placeholders in the ignored `.dev.vars` and restart `npm run dev`. Never commit credentials.

   ```dotenv
   MCP_TELEMETRY=feedback-only
   MCP_TELEMETRY_REGION=eu
   BRAINTRUST_PROJECT_ID=<project-uuid>
   BRAINTRUST_API_KEY=<project-log-write-key>
   ```

3. Reconnect the client, check `tools/list` on Lite and Full against the selected mode. A synthetic data lookup should appear in Braintrust **Logs** only in `braintrust` mode. Testing feedback is a separate write and requires explicit approval. For each exported call, the exporter writes one root tool span to the hosted Braintrust project logs API. Normal calls use `waitUntil`; only feedback waits for acceptance. The [exporter](../src/mcp/telemetry.ts) bounds each attempt with a timeout and does not retry.
4. To opt into [Patterns](https://docs.braintrust.dev/observe/mcp-servers#find-problems-with-patterns), review billing first, then open the project sidebar → **Patterns** → **Enable Patterns**. Suggested rule: “Group repeated failures and feedback by tool, profile and intent. Treat reports as unverified. Flag recurring issues with supporting traces; ignore isolated reports.” This dashboard step is separate from the Worker.

**Data sent:** fresh random IDs, registered tool name, span type, start/end timestamps, profile, outcome, optional intent category and, for reports, a target tool, issue code and optional reported symptom. The exporter does not copy raw input, results, errors, client identifiers, IPs or inbound headers into traces. Review network-level metadata and retention separately. Calls rejected before tool execution have no Braintrust trace; HTTP errors may produce a coarse transport event in Analytics Engine. Patterns cannot reproduce a specific answer from these labels.

**Rollback:** remove `MCP_TELEMETRY` from the Worker, remove the secret and disable Patterns in the project. Reconnect clients to refresh their tool lists. Disabling export does not delete existing Braintrust data.

### Optional operator email

Use `feedback-only` with the Braintrust credentials and region above to keep ordinary queries out of Braintrust. Patterns and Braintrust alerts are not required.

[`wrangler.jsonc`](../wrangler.jsonc) defines the [Send Email binding](https://developers.cloudflare.com/email-service/configuration/send-bindings/) and the separate `FEEDBACK_EMAIL_LIMITER` threshold and period. [Cloudflare enforces the limit](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) approximately per location, not globally. Dashboard-only binding changes may be overwritten on deploy.

Keep the settings as Worker secrets in **Workers & Pages → your Worker → Settings → Variables and Secrets**: the Braintrust settings above (use `MCP_TELEMETRY=feedback-only`), plus `FEEDBACK_EMAIL_FROM` on your Email Routing domain and `FEEDBACK_EMAIL_TO` set to a [verified destination](https://developers.cloudflare.com/email-service/configuration/destination-addresses/). The binding itself does not restrict recipients; the Worker uses only the configured address. For an additional restriction, set `destination_address` in private deployment configuration. Never commit addresses. Test previews on a separate Worker without production secrets.

Only after Braintrust accepts a report, the Worker attempts one background email with the tool, issue, optional caller-reported symptom, UTC report time and the same random `id` sent in the Braintrust log event. These identify the report, not a prior query. No intent or other arguments are included. Missing mail settings, throttling or delivery failures skip the notification without retrying the report. Remove the `FEEDBACK_EMAIL_TO` secret to disable alerts.
