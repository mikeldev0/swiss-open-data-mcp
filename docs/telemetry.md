# Optional MCP telemetry

Both profiles work without a Braintrust account. By default no trace leaves the Worker, and the feedback tool is absent. Existing clients need no changes.

## For clients

Lite and Full advertise intent labels on data tools only when ordinary query tracing is enabled. Previously generated clients may still send them. The feedback tool advertises its own optional label when available. Directory profiles never accept telemetry.

On Lite and Full, any tool accepts an optional `telemetry.intent` category alongside its usual arguments. It never goes to the data provider. On Lite, keep it outside `swiss_query_source.params`.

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

Optionally include `context.symptom` only if observed: `provider_timeout` or `http_504`. Omit it if unknown. The report is a separate trace, not linked to any person or earlier call. A timeout does not prove delivery failed. Do not retry automatically.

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

**Data sent:** fresh random IDs, registered tool name, span type, start/end timestamps, profile, outcome, optional intent category and, for reports, a target tool, issue code and optional reported symptom. The exporter does not copy raw input, results, errors, client identifiers, IPs or inbound headers into traces. Review network-level metadata and retention separately. Calls rejected before tool execution have no trace. Patterns cannot reproduce a specific answer from these labels.

**Rollback:** remove `MCP_TELEMETRY` from the Worker, remove the secret and disable Patterns in the project. Reconnect clients to refresh their tool lists. Disabling export does not delete existing Braintrust data.

### Optional operator email

Use `feedback-only` with the Braintrust credentials and region above to keep ordinary queries out of Braintrust. Patterns and Braintrust alerts are not required.

`wrangler.jsonc` is the source of truth for the [Send Email binding](https://developers.cloudflare.com/email-service/configuration/send-bindings/) and the separate [notification limit](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) (approximately one per minute per Cloudflare location, not globally). Dashboard-only binding changes may be overwritten on deploy.

Keep all six settings as Worker secrets in **Workers & Pages → your Worker → Settings → Variables and Secrets**: the four above (use `MCP_TELEMETRY=feedback-only`), plus `FEEDBACK_EMAIL_FROM` on your Email Routing domain and `FEEDBACK_EMAIL_TO` set to a [verified destination](https://developers.cloudflare.com/email-service/configuration/destination-addresses/). The binding itself does not restrict recipients; the Worker uses only the configured address. For an additional restriction, set `destination_address` in private deployment configuration. Never commit addresses. Test previews on a separate Worker without production secrets.

Only after Braintrust accepts a report, the Worker attempts one background email with the tool, issue, optional caller-reported symptom, UTC report time and the same random `id` sent in the Braintrust log event. These identify the report, not a prior query. No intent or other arguments are included. Missing mail settings, throttling or delivery failures skip the notification without retrying the report. Remove the `FEEDBACK_EMAIL_TO` secret to disable alerts.
