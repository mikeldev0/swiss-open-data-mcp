# Directory profiles

The [profile registry](../src/mcp/directory.ts) defines the tool sets for this
revision. For deployed Claude and OpenAI tool counts, see the generated
[endpoint comparison](https://swissdatamcp.ch/docs/endpoints/). A server
profile does not establish what a directory has approved or published.

| Profile     | Endpoint             | Notes                                                                                                                      |
| ----------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Claude      | `/mcp/claude`        | Includes `swiss_zurich_toilets` with its labelled stale fallback.                                                          |
| OpenAI      | `/mcp/openai`        | Excludes Zürich toilets. See the [package manifest](../plugins/swiss-open-data/.codex-plugin/plugin.json) for its version. |
| Preview     | preview Worker only  | Candidate set for separate review. Not a listing.                                                                          |
| Muse review | isolated Worker only | Off by default; see below.                                                                                                 |

No directory profile exposes feedback, telemetry input fields, a generic
gateway or a write. Executed read-only tool calls and HTTP errors on hosted
Claude and OpenAI endpoints are included in the technical Cloudflare
Analytics Engine events described in [Telemetry and feedback](telemetry.md).
The isolated Muse review Worker is excluded. New Full tools do not enter
a directory profile by default.

## Source notes for the latest additions

- **Rhine at Basel** (`swiss_basel_rhine_level`) uses Basel-Stadt's
  [CC0 dataset 100089](https://data.bs.ch/explore/dataset/100089/):
  FOEN readings at Basel-Rheinhalle, not flood forecasts. The tool links
  the dataset, reports measurement times and flags stale readings using
  the [adapter’s freshness cutoff](../src/mcp/sources/basel-live.ts). It
  does not expose a generic hydrology query.
- **Lake Zürich weather** (`swiss_zurich_lake_weather`) reads Mythenquai
  and Tiefenbrunnen. The [city's CC0 dataset](https://data.stadt-zuerich.ch/dataset/sid_wapo_wetterstationen)
  names [Tecdottir](https://tecdottir.metaodi.ch/swagger) as its JSON
  interface. Only the fixed public station path and a one-row query are
  sent. These are water police observations, not forecasts; report
  the measurement time, not the request time.
- **Station boards** (`swiss_station_events`) accept only an exact published
  Swiss passenger-stop ID and `arrival` or `departure`. The ID is checked
  against the Federal Office of Transport stop layer before the timetable
  request. [Opendata.ch](https://transport.opendata.ch/privacy.html) keeps
  request logs and may list station-board and connection queries publicly
  without caller identity; see the [privacy guide](https://swissdatamcp.ch/docs/privacy/)
  for retention periods.
- **EMSC events** (`swiss_emsc_seismic_events`) query a fixed box around
  Switzerland by UTC dates, minimum magnitude and limit. This is the
  EMSC-CSEM catalogue under CC BY 4.0, not the Swiss SED catalogue or an
  alert service. SED stays out until its redistribution terms are clear.
- **FOEN stations** (`swiss_river_stations`) search the dated snapshot in
  `src/mcp/foen-stations.json` locally; the query is not forwarded. FOEN
  permits commercial and non-commercial use with author, title and link.
  The snapshot is station metadata, not live measurements or current
  operation. Refresh it with the GraphQL query in the snapshot workflow
  below before relying on a newer network list.

FOEN refresh query:

```graphql
{
  water {
    observations {
      stations(where: { status: { _eq: "Aufgebaut" } }, limit: 500) {
        no
        name
        riverName
      }
    }
  }
}
```

Reject errors, incomplete rows, duplicate IDs or a page that reaches the requested limit.
Compare the sorted `id/name/water` records with the previous snapshot and
update `retrieved` only after that check.

## Deliberately excluded

| Tools                                                                | Blocker                                                                                                                                                           |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `swiss_electricity_spot_price`                                       | Preview only. SMARD wholesale-price licensing is still under review, and the Energy-Charts per-IP budget is not coordinated across Worker instances and profiles. |
| `swiss_transport_locations`, `swiss_transport_fare`                  | Free-text/coordinate search sends private locations to a logging intermediary; OJP Fare uses integration data, not production fares.                              |
| `swiss_river_latest`                                                 | The current Existenz intermediary is noncommercial; a bounded direct FOEN live adapter is not proven.                                                             |
| `swiss_species_count`                                                | GBIF aggregates mix CC0, CC BY and CC BY-NC datasets without per-constituent credit.                                                                              |
| `swiss_seismic_events`                                               | No exact SED grant for a public proxy of the event catalogue.                                                                                                     |
| `swiss_crypto_quote`, `swiss_bitcoin_chf`                            | Coinbase price redistribution terms are not yet reviewed for a directory listing.                                                                                 |
| `swiss_exchange_rates`, `swiss_consumer_prices`, `swiss_policy_rate` | SNB terms require consent for commercial use; SARON has separate SIX terms.                                                                                       |
| `swiss_catalog_search`, `swiss_open_dataset_records`                 | Generic proxying of unvetted datasets with heterogeneous licences.                                                                                                |
| `swiss_find_actions`, `swiss_send_feedback`                          | Discovery must stay profile-scoped; feedback is a real write.                                                                                                     |

## Before submitting a directory update

1. Deploy the reviewed revision and compare production `tools/list` with
   `src/mcp/directory.ts` for Claude and OpenAI.
2. Exercise every exposed read-only tool with a realistic example. Check
   source attribution, freshness and error behaviour in the native client.
3. Update the privacy notice, terms, manifest, review cases and listing
   copy in the same change as the tool set. The OpenAI manifest includes
   [five positive and three negative review cases](https://developers.openai.com/plugins/deploy/submission).
4. Notify Anthropic of material Claude changes and submit the new OpenAI
   package version for review. Submitted, in review and published are
   different states; verify each listing separately.
5. For the Basel public toilets tool, the [Basel-Stadt data portal listing](https://data.bs.ch/explore/assets/swiss-open-data-mcp/)
   documents reuse of that dataset, not endorsement or permission for other sources.

Build the OpenAI ZIP from a reviewed commit:

```sh
revision=$(git rev-parse HEAD)
TZ=UTC git archive --format=zip --mtime="@$(git show -s --format=%ct "$revision")" \
  -o swiss-open-data.zip "$revision:plugins/swiss-open-data" \
  .codex-plugin/plugin.json .mcp.json assets/logo.svg
unzip -t swiss-open-data.zip
```

Only `.codex-plugin/plugin.json`, `.mcp.json` and `assets/logo.svg` belong
in the archive. For domain verification, set
`OPENAI_APPS_CHALLENGE_TOKEN` as a Worker secret; never commit it or reuse
another plugin's challenge token.

## MCP Registry

`server.json` lists the Lite and Full endpoints in the official
[MCP Registry](https://registry.modelcontextprotocol.io) as
`io.github.mikeldev0/swiss-open-data-mcp`. GitHub login proves the
namespace; the remote URLs need no domain verification. A published
version cannot be replaced, so bump `version` with `package.json` (a test
keeps them equal) and publish from the deployed revision:

```sh
mcp-publisher validate
mcp-publisher login github
mcp-publisher publish
curl "https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.mikeldev0/swiss-open-data-mcp"
```

Install `mcp-publisher` from the
[registry releases](https://github.com/modelcontextprotocol/registry/releases)
or with `brew install mcp-publisher`.

## Muse review Worker

`wrangler.muse-review.jsonc` packages a separate read-only profile
without the Astro site, forecast cache, feedback or tracing. It has no
production route and is off by default. Do not enable it, issue a secret or
send an endpoint until Meta confirms a supported reviewer-access method and
the native client can supply it securely on every request. A dry run only
validates the package:

```sh
npx wrangler deploy --dry-run --config wrangler.muse-review.jsonc
```
