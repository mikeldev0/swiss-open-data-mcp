# Roll back the production Worker

Use this for the `swiss-open-data-mcp` Worker serving `swissdatamcp.ch`, not the isolated Muse review Worker. A Git revert and a Cloudflare rollback are different actions. Cloudflare identifies a published Worker version by UUID, not by Git SHA.

## Read-only preflight

1. Open Cloudflare **Workers & Pages → swiss-open-data-mcp → Deployments**. Record the active deployment, every active version UUID and its traffic share. Choose a previously deployed version that was known to work, not just the preceding upload.
2. In **View build history**, match each active version and the target UUID to the successful build, recording its build ID and full Git SHA. For a manually uploaded version, use its recorded release metadata instead. A matching timestamp, a short UUID or the current Git branch is not proof. Stop if you cannot verify either side, the target version is no longer available, or another production deploy is in progress.
3. From an installed checkout in the right Cloudflare account, cross-check the deployment and the exact versions. These commands do not change production. Set both variables to the full version UUIDs, repeating `versions view` for all active versions if traffic is split.

   ```sh
   npx --no-install wrangler deployments status --config wrangler.jsonc
   npx --no-install wrangler versions list --config wrangler.jsonc
   npx --no-install wrangler versions view "$ACTIVE_VERSION" --config wrangler.jsonc
   npx --no-install wrangler versions view "$TARGET_VERSION" --config wrangler.jsonc
   ```

4. Review the build/deployment history between the target and current versions, and compare the corresponding Git revisions. The production binding `WEATHER_FORECAST` uses the SQLite Durable Object class `WeatherForecast`, introduced by migration `weather-v1`. Review the binding and namespace, migration history, class export, and the cache's stored record format; a net diff alone cannot rule out an intervening migration.

   ```sh
   git diff "$TARGET_SHA" "$ACTIVE_SHA" -- wrangler.jsonc src/worker.ts src/mcp/forecast-cache.ts
   ```

**Stop** if a Durable Object class or namespace was added, removed or renamed across the boundary, a required binding/resource changed or no longer exists, or you cannot prove the older code can read the stored state. Cloudflare can reject a rollback across class lifecycle changes; successful rollback would still not restore storage. Do not delete, recreate or force a migration to get the old code to run. Use a forward fix compatible with the current state and treat any data recovery as a separate task.

For a local rehearsal, review the target checkout and run its usual CI checks or `npm run verify` there with no production bindings (tests use no mocks or fixtures). Its Wrangler dry-run only validates packaging; it does not simulate a Cloudflare rollback or check stored data. There is no `wrangler rollback --dry-run` flag.

## Authorized rollback only

A rollback creates a new deployment serving the target Worker version at 100% on its routes and domains. It does not go back in time for Durable Object storage or other connected data, revert Git, or change Claude/Codex directory publication. Recheck the active UUIDs immediately before changing traffic; if they changed, repeat preflight. With approval for the exact target, run the interactive command below or select that UUID in the dashboard. Never omit the ID or skip confirmation.

```sh
: "${TARGET_VERSION:?Set the verified full Worker version UUID first}"
npx --no-install wrangler rollback "$TARGET_VERSION" --config wrangler.jsonc
```

## Confirm recovery

- Re-run `deployments status`. Verify that the exact target UUID now serves 100% and cross-check its Git SHA. Record the new deployment ID and time. If the ID or traffic share does not match, stop and investigate rather than repeating the rollback.
- Check `https://swissdatamcp.ch/health` (HTTP 200 confirms liveness only). In a fresh browser session, open the home page and docs, check that assets load, and visit a missing path on mobile: HTTP 404 and the mobile menu should work as expected for the target revision.
- For `/mcp`, `/mcp/full`, `/mcp/openai` and `/mcp/claude`, check discovery against the target revision and make one paced read-only lookup: `swiss_postal_codes` with `{"postcode":"8001","limit":1}` should return Zürich with a source. Do not call feedback. Also retest the original failure at the same entry point; a green health check or postcode lookup alone cannot show that a provider-specific incident is resolved.
- Record outcomes and link the fix that will bring Git and the deployed version back into sync. If the smoke probes still fail, retain their diagnostics and investigate the cause before any further traffic change.

References: [Cloudflare rollback limits](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/), [Wrangler Worker commands](https://developers.cloudflare.com/workers/wrangler/commands/workers/) and [Workers build history](https://developers.cloudflare.com/changelog/post/2026-10-28-workers-builds-90-day-retention/).
