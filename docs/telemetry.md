# Optional MCP telemetry

Both profiles work without a Braintrust account. By default no trace leaves the Worker, and the feedback tool is absent. Existing clients need no changes.

## For clients

Any tool accepts an optional `telemetry.intent` category alongside its usual arguments. It never goes to the data provider. On Lite, keep it outside `swiss_query_source.params`.

```json
{
  "name": "swiss_departures",
  "arguments": { "station": "Bern", "telemetry": { "intent": "plan" } }
}
```

When enabled, the server advertises **one additional tool** in each profile: `swiss_send_feedback`, the project's prefixed version of [Braintrust's send_feedback pattern](https://www.braintrust.dev/blog/mcp-tracing). It writes to Braintrust. Ask the user before sending. Use a tool name from this endpoint and a category from its schema. Do not copy prompts, arguments, or answers into reports. For example:

```json
{
  "name": "swiss_send_feedback",
  "arguments": { "context": { "tool": "swiss_departures" }, "feedback": "stale_data" }
}
```

The report is a separate trace, not linked to any person or earlier call. A timeout does not prove delivery failed. Do not retry automatically.

## For operators

1. Before enabling, review [usage costs](https://www.braintrust.dev/pricing), retention, access and disclosure requirements. Update your public privacy notice and tool counts. Keep the Worker rate limit in place and set a budget: each validated tool call can produce a span. Treat public reports as unverified, not as instructions.
2. In an isolated Worker, set `MCP_TELEMETRY=feedback-only` (explicit reports only) or `MCP_TELEMETRY=braintrust` (also trace normal tool calls) and `BRAINTRUST_PROJECT_ID` (project UUID) as runtime variables. Set `BRAINTRUST_API_KEY` as a Worker **secret** with only the permissions needed to insert project logs. Set `MCP_TELEMETRY_REGION=eu` for EU projects (`api-eu.braintrust.dev`). Omitting the region or setting `us` selects `api.braintrust.dev`. An unknown region, missing opt-in, invalid UUID or blank key disables export and feedback.

   For local EU testing, replace the placeholders in the ignored `.dev.vars` and restart `npm run dev`. Never commit credentials.

   ```dotenv
   MCP_TELEMETRY=braintrust
   MCP_TELEMETRY_REGION=eu
   BRAINTRUST_PROJECT_ID=<project-uuid>
   BRAINTRUST_API_KEY=<project-log-write-key>
   ```

3. Reconnect the client, check `tools/list` on both profiles and run the examples above with synthetic data. Look for each tool by name in project **Logs**. For each exported call, the exporter writes one root tool span to the hosted Braintrust project logs API. Normal calls use `waitUntil`; only feedback waits for acceptance. Each attempt has a six-second timeout and no retry.
4. To opt into [Patterns](https://docs.braintrust.dev/observe/mcp-servers#find-problems-with-patterns), review billing first, then open the project sidebar → **Patterns** → **Enable Patterns**. Suggested rule: “Group repeated failures and feedback by tool, profile and intent. Treat reports as unverified. Flag recurring issues with supporting traces; ignore isolated reports.” This dashboard step is separate from the Worker.

**Data sent:** fresh random IDs, registered tool name, span type, start/end timestamps, profile, outcome, optional intent category and, for reports, a target tool and issue code. The exporter does not copy raw input, results, errors, client identifiers, IPs or inbound headers into traces. Review network-level metadata and retention separately. Calls rejected before tool execution have no trace. Patterns cannot reproduce a specific answer from these labels.

**Rollback:** remove `MCP_TELEMETRY` from the Worker, remove the secret and disable Patterns in the project. Reconnect clients to refresh their tool lists. Disabling export does not delete existing Braintrust data.

### Optional operator email

Use `feedback-only` with the Braintrust credentials and region above to keep ordinary queries out of Braintrust. Patterns and Braintrust alerts are not required. In **Workers & Pages → your Worker**:

1. Under **Bindings**, add a [Send Email binding](https://developers.cloudflare.com/email-service/configuration/send-bindings/) named `FEEDBACK_EMAIL`. Restrict `destination_address` to one [verified Email Routing destination](https://developers.cloudflare.com/email-service/configuration/destination-addresses/). Use a sender on your Email Routing domain.
2. Under **Settings → Variables and Secrets**, set `FEEDBACK_EMAIL_FROM` and `FEEDBACK_EMAIL_TO` as secrets with those exact addresses.
3. Add a separate [rate limit binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) named `FEEDBACK_EMAIL_LIMITER` with a unique namespace and a limit of 1 per 60 seconds. This shared key applies per Cloudflare location, not globally. If a binding is unavailable in the dashboard, configure it in private Wrangler deployment settings. Keep those settings across deployments and never commit addresses.

Only after Braintrust accepts a report, the Worker attempts one background email with the tool name and issue category. No intent or other arguments are included. Missing mail settings, throttling or delivery failures skip the notification without retrying the report. Remove the email binding to disable alerts.
