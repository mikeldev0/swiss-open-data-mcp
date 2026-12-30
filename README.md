<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="plugins/swiss-open-data/assets/logo-dark.svg" />
  <img src="plugins/swiss-open-data/assets/logo.svg" alt="" width="72" height="72" />
</picture>

# Swiss Open Data MCP

**Swiss public data for AI assistants, through one MCP server.**

[![Verify](https://github.com/mikeldev0/swiss-open-data-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/mikeldev0/swiss-open-data-mcp/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![MCP](https://img.shields.io/badge/MCP-Streamable_HTTP-a93422)](https://modelcontextprotocol.io/)
[![MCP Registry](https://img.shields.io/badge/MCP_Registry-listed-a93422)](https://registry.modelcontextprotocol.io/?q=io.github.mikeldev0%2Fswiss-open-data-mcp)
[![Astro](https://img.shields.io/badge/Astro-ff5d01?logo=astro&logoColor=white)](https://astro.build/)
[![Buy me a coffee](https://img.shields.io/badge/Buy_me_a_coffee-ffdd00?logo=buymeacoffee&logoColor=black)](https://www.buymeacoffee.com/mikeldev0)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-f38020?logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/workers/)

[Overview](#overview) · [Quick start](#quick-start) · [Tools](#tools) · [Self-hosting](#self-hosting) · [Development](#development) · [Contributing](CONTRIBUTING.md)

<img src="docs/images/agent-demo.gif" alt="An agent asks how warm the Aare is in Bern, calls swiss_find_sources, swiss_describe_source and swiss_query_source, and answers 8.2 °C with its source" width="800" />

<sub>A real session: the readings come from FOEN station 2135, Bern Schönau.</sub>

</div>

## Overview

Switzerland publishes a lot of useful public data, but every provider has its own API, format and terms. Swiss Open Data MCP puts them behind **one remote [MCP](https://modelcontextprotocol.io/) server**, so your assistant can answer questions like these without you wiring up any API:

| You ask                                                   | The agent uses                         | Source                |
| --------------------------------------------------------- | -------------------------------------- | --------------------- |
| 🚆 _"What are the next three departures from Zürich HB?"_ | `swiss_departures`                     | transport.opendata.ch |
| 🌊 _"How warm is the Aare right now?"_                    | `swiss_query_source` → `rivers`        | FOEN hydrology        |
| 💱 _"What is the EUR to CHF rate this month?"_            | `swiss_query_source` → `snb`           | Swiss National Bank   |
| ♿ _"Is there an accessible toilet near Basel SBB?"_      | `swiss_query_source` → `basel`         | Basel-Stadt open data |
| 🏔️ _"What is the altitude of Zermatt?"_                   | `swiss_geo_search` → `swiss_elevation` | swisstopo             |

**Why use it**

| ✅                           |                                                                                                     |
| ---------------------------- | --------------------------------------------------------------------------------------------------- |
| **Free, no account, no key** | Add one URL and start asking.                                                                       |
| **Cited results**            | Data results include a source and a freshness label; catalogue searches describe available actions. |
| **Bounded data reads**       | Fixed provider hosts, Zod-validated input, capped time, size and requests per IP.                   |
| **Small context footprint**  | Lite loads extra source schemas only when the agent asks for them.                                  |
| **Source directory**         | Browse both connected and catalogue-only sources via `swiss://sources/{id}`.                        |

## Quick start

> [!TIP]
> **Fastest:** open [swissdatamcp.ch](https://swissdatamcp.ch), pick your agent, press **Copy install prompt** and paste it into the agent. The prompt asks the agent to try the documented setup and report what it can verify. It never installs software or asks for credentials.

**Using a chat app?** Choose one setup: [Claude directory connector](https://swissdatamcp.ch/docs/install/#claude), [ChatGPT directory plugin](https://swissdatamcp.ch/docs/install/#chatgpt) or [Meta Muse Custom Connector](https://swissdatamcp.ch/docs/install/#meta-muse). A manual connection is not a public listing. The Claude and ChatGPT profiles are read-only subsets, not Full. Check the tools available in your chat before adding a second connection.

**Or add it by hand:**

**Claude Code** — First check `claude mcp list`; add the server only if missing. Use Lite unless `/context` confirms deferred or on-demand MCP tools in the current session and this server does not have an `alwaysLoad` override. The Tool Search setting alone does not prove that tools are deferred.

```bash
claude mcp add --transport http --scope user swiss-open-data https://swissdatamcp.ch/mcp
claude mcp list
```

**OpenCode v2** — Check `opencode mcp list` first. Use Full only when this server’s effective Code Mode is active and the agent can use `execute`. Otherwise keep Lite:

```bash
opencode mcp add swiss-open-data --global --url https://swissdatamcp.ch/mcp
opencode mcp list
```

Look for one connected `swiss-open-data` server. The [v2 CLI](https://opencode.ai/docs/mcp-servers/#config) writes to `mcp.servers`. Only on 2.4.5, if it wrote the entry there but the list ignores it, move that single entry directly under `mcp` in the same file and check again. Do not copy it or change other servers.

**VS Code (Copilot)** — In the Command Palette, choose **MCP: Add Server** → **HTTP**. Enter `https://swissdatamcp.ch/mcp`, ID `swiss-open-data`, and choose personal scope. Alternatively, merge the server entry under `servers` in the user-profile `mcp.json`. Use **MCP: List Servers** to check the connection; do not add a second copy.

**Codex CLI**

```bash
codex mcp add swiss-open-data --url https://swissdatamcp.ch/mcp
```

**For MCP clients that accept this JSON format** (otherwise follow the client’s documentation)

```json
{
  "mcpServers": {
    "swiss-open-data": { "type": "http", "url": "https://swissdatamcp.ch/mcp" }
  }
}
```

**Check Lite or Full:** discover and call `swiss_find_actions` with `{"query":"swiss_departures"}`. The built-in catalogue should return the departures action on either endpoint. Then ask for three departures from Zürich HB. A transport outage does not mean you need to reinstall.

### Which endpoint?

[Compare current tool, action and source counts](https://swissdatamcp.ch/docs/endpoints/). The table there is built from the server registry and source catalogue.

| Endpoint    | Use it when                                                                                                                                                          |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/mcp`      | **Default for compatible Streamable HTTP MCP clients.** Long-tail sources go through `swiss_find_sources` → `swiss_describe_source` → `swiss_query_source`.          |
| `/mcp/full` | Your client loads tools on demand (Claude Code Tool Search, OpenCode Code Mode, Codex deferred tools, Antigravity lazy loading). Every action is its own typed tool. |

Both share validators, adapters and [request limits](https://swissdatamcp.ch/docs/limits/). The timeout applies to each provider request, not the whole tool call. A journey search can retry transient failures under the [transport retry policy](src/mcp/sources/transport-trips.ts); a fare lookup can retry its journey search, never the price request. Use the optional `swiss_send_feedback` tool only with explicit user approval.

<details>
<summary><b>Client compatibility: setup tested vs. documented only</b></summary>

| Client                       | Version checked                         | Install prompt                                                                                                                                                           | `/mcp/full` on demand                                                                                      |
| ---------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Claude Code                  | 2.1.341                                 | Tested on a clean profile and on re-install (one entry)                                                                                                                  | **Tested in a real session**: Tool Search loaded `swiss_departures` on demand and answered with its source |
| Codex CLI                    | 0.174.0                                 | Tested on a clean profile and on re-install                                                                                                                              | Documented (`codex features list`), not tested end to end                                                  |
| OpenCode                     | 2.4.5                                   | Tested with the 2.4.5 workaround above; the current v2 CLI path is documented, not retested here                                                                         | Documented (Code Mode), not tested                                                                         |
| Google Antigravity (`agy`)   | 1.5.25                                  | Tested on a clean profile and on re-install                                                                                                                              | Documented (lazy by default), not tested                                                                   |
| Hermes Agent                 | 0.18.0                                  | Tested (`config.yaml` edit; `hermes mcp add` asks an interactive question)                                                                                               | Not used: the prompt always picks `/mcp`                                                                   |
| VS Code (Copilot)            | not installed                           | Documented only (guided HTTP setup or user `mcp.json`)                                                                                                                   | Not used: virtual tools are experimental, so the prompt picks `/mcp`                                       |
| Grok Build (formerly Cursor) | not installed                           | Documented only (`~/.cursor/mcp.json`)                                                                                                                                   | Not used: no documented on-demand loading                                                                  |
| OpenClaw                     | 2026.3.8 installed has no `mcp` command | Documented only (`openclaw mcp add … --transport streamable-http`, newer versions)                                                                                       | Not used: no documented setting                                                                            |
| Grok Bot                     | Not tested here                         | [Official remote HTTPS setup](https://docs.grok.com/grok-bot/computer-and-apps): add by URL or on desktop via Connect apps → Add a custom connector; team policies apply | Not used                                                                                                   |
| Meta Muse                    | Tested 2026-12-16                       | Tested via [Custom Connectors](https://www.meta.com/en-gb/help/superintelligence/1687253048996149/): no credentials, live Zürich HB departures, available in a new chat  | Not used                                                                                                   |

</details>

**Meta Muse:** Tested on 16 December 2026. The home-page prompt created a private, read-only Custom Connector to the public Lite endpoint without credentials, returned live Zürich HB departures with their source and freshness, and the connector remained available in a new chat. Availability may vary by account or surface. Muse may require a Meta account, but Swiss Open Data does not need an account or credentials. Repeating the prompt for deduplication, removing the connector and the [one-session HTTP prompt](https://swissdatamcp.ch/#http-access) were not tested in Muse.

**Other chat apps:** a prompt cannot give a client new tools. These surfaces do not have a verified direct installation of this server, so they have no installer button:

- **Instinct** ([Spear Street](https://instinct.com/)): its [Connected Services policy](https://instinct.com/privacy-policy) describes a browser and connectors, not a public setup for arbitrary remote MCP servers. If your version cannot add a server, use the separate HTTP option below only if outbound POST is permitted.
- **OpenAI Dots:** inheritance of a user-added MCP is not verified. [ChatGPT web](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) documents a separate route on eligible accounts/workspaces: Plugins → + → Add custom MCP server; creation permissions apply.
- **Claude Duet:** [Duet uses configured Claude connectors](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet). Use the [Claude custom connector instructions](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) for your plan; verify an actual call in Duet before assuming it works there.

### Use it by HTTP without installing a connector

[Copy the HTTP prompt for Instinct or another HTTP-capable agent](https://swissdatamcp.ch/#http-access). In one Instinct session, the agent sent `tools/list` and `tools/call` to `/mcp`, returning three Zürich HB departures and a source link. Nothing was installed or saved; it depends on an outbound HTTPS POST tool permitted in that session. The prompt includes the endpoint, headers, request bodies and a check for MCP errors even on HTTP 200. It is not a native MCP setup or a guarantee for other clients.

**Reusing the recipe:** [Instinct’s privacy policy](https://instinct.com/privacy-policy) describes recall of past context, not a guarantee of lasting custom tools. You can ask it to remember the public recipe URL, then open a fresh chat and ask for a different station without pasting the recipe. Check that it recalls the method, performs a new HTTP call and cites the provider, rather than repeating the previous answer. Bookmark the link if recall fails.

**Browser-only?** Try the [Zürich HB departures feed](https://transport.opendata.ch/v1/stationboard?station=8503000&limit=3) and ask the agent to read the times and cite its source. That uses the transport provider, **not** this MCP. Without browsing or an HTTP tool, the agent cannot fetch live results. [`/llms.txt`](https://swissdatamcp.ch/llms.txt) is a catalogue, not a live-data endpoint.

## Tools

These are examples of tools on Lite. Full exposes individual actions; the [endpoint guide](https://swissdatamcp.ch/docs/endpoints/) lists the current Lite core tools.

| Tool                                              | What it does                                                                                            |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `swiss_postal_codes`                              | Localities by postcode or name                                                                          |
| `swiss_geo_search`                                | Localities and addresses on the federal geoportal                                                       |
| `swiss_elevation`                                 | Terrain altitude at LV95 coordinates                                                                    |
| `swiss_departures`, `swiss_transport_connections` | Departures, trip planning, via stops and arrival-time search                                            |
| `swiss_catalog_search`                            | Search opendata.swiss, Zürich, Basel, St. Gallen, Basel-Landschaft, Thurgau and SBB catalogues          |
| `swiss_open_dataset_records`                      | Read records from an Opendatasoft portal or the Zürich CKAN DataStore                                   |
| `swiss_find_actions`                              | Find matching actions; see the [gateway guide](https://swissdatamcp.ch/docs/gateway/) for result limits |
| `swiss_find_sources`                              | Search the source directory                                                                             |
| `swiss_describe_source`                           | One source's link, terms, operations and JSON Schemas                                                   |
| `swiss_query_source`                              | Run one operation of a live source                                                                      |

### Plan a trip and quote one itinerary

- **Find a stop:** `swiss_transport_locations` accepts a name or coordinates. Keep the provider’s exact stop ID (including any leading zeros).
- **Check a board:** `swiss_station_events` accepts either an ID or a name, `type: "arrival" | "departure"`, a local date/time and an optional mode filter. It reports arrivals without guessing the origin. `swiss_departures` remains compatible.
- **Plan a journey:** ask “How can I travel from Bern to Basel via Olten and arrive by noon?” Call `swiss_transport_connections` with `from`, `to`, `via: ["Olten"]`, the intended Swiss local `date` and `time: "12:00", arrive_by: true`. Optional modes, walking speed, minimum transfer time and page are available in the tool schema. Times are Europe/Zurich, not UTC.
- **Quote one journey:** `swiss_transport_fare` takes the same journey search and a 1-based `itinerary_number`. When quoting a previously shown result, pass its `itinerary_id` as `expected_itinerary_id`. If a different journey occupies that position, no price is requested, even if its departure time matches. This fresh search quotes only one result. It returns an indicative adult CHF point-to-point price (first/second class, full/Half Fare) when available, or a reason it could not quote. It does not sell tickets, guarantee seats or find Supersaver, regional-pass or child prices. The [provider](https://transport.opendata.ch/docs.html#fare) may cache prices for a week.

On `/mcp/full` these are named tools. On `/mcp`, discover the extra actions with `swiss_find_actions`, then call them through `swiss_query_source` on source `transport`. A successful timetable query does not guarantee a fare or up-to-the-minute delay data.

### More ways to query public data

- **Company lookup:** Use `zefix.search` (full tool: `swiss_company_lookup`) with an exact, case-sensitive legal name such as `Swisscom AG` or a UID such as `CHE-102.753.938` or `CHE102753938`. The Federal Commercial Registry Office’s published active-entity extract on LINDAS is not a certified register extract. On a miss, the data array stays empty and the response includes a hint to verify the full registered name or UID at [Zefix](https://www.zefix.admin.ch/); it does not prove a company does not exist.
- **Catalogues:** page through CKAN or Opendatasoft results. Use the supported portal filters, and select, compare or sort Opendatasoft fields by their published types. No raw query expressions are accepted.
- **Everyday and geography:** filter published waste calendars and shared vehicles; search federal maps by type and area; look up the official municipality code on a specified date. A municipality match is not a procedure or a registration service.
- **Environment:** choose measurement variables and dates where the source publishes them. Seismic events are observations, not forecasts or alerts.
- **Zürich toilets:** `swiss_zurich_toilets` filters the [city’s published ZüriWC layers](https://data.stadt-zuerich.ch/dataset/geo_zueri_wc) (CC0) locally. The edge caches validated layers, never locations supplied by callers or filtered answers. If a refresh times out or encounters a transient network or gateway failure, the [layer cache](src/mcp/sources/zurich-wc.ts) may return an earlier copy still within its retention window, subject to the provider’s cache directives. Preserve its `stale_reason` warning and check the [city map](https://www.stadt-zuerich.ch/zueriwc). Cache hits report `fetched_at` and `cache_age_seconds`, not live opening status.
- **Avalanches:** `swiss_avalanche_bulletin` (`slf.bulletin`) accepts WGS84 coordinates, e.g. `{"latitude":46.802,"longitude":9.835,"language":"en"}`. The point stays local. The server extracts the active regional warning from [WSL Institute for Snow and Avalanche Research SLF](https://www.slf.ch/) [GeoJSON v3](https://aws.slf.ch/api/bulletin/caaml) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The [provider cache policy](src/mcp/provider-policy.ts) sets the lifetime for the public feed. Keep every rating, subdivision, time, aspect and elevation together. Check the returned language (German fallback), validity and [full bulletin](https://whiterisk.ch/en/conditions). Do not interpret missing data, missing ratings or errors as low danger. Not a route assessment. [Send observations to SLF](https://pro.slf.ch/reply/public/).
- **Temporary outages:** Zürich parking can reuse a validated public feed for up to five minutes within the same Worker instance, subject to provider cache limits. Cached counts carry a warning and are not live. If Energy-Charts times out or returns a gateway error, the default price lookup can use [SMARD](https://www.smard.de/home/datennutzung) series 259 for the current Swiss delivery day. It requires every quarter hour, including on clock changes. Explicit date ranges stay with Energy-Charts.
- **Economy and public records:** query a published SNB time window, electricity spot prices, household tariffs separately, parliamentary business, federal popular vote results by voting day, or Fedlex act metadata and dated consolidations. A Fedlex result is not a finding that a law is in force. FSO health financing is a specific annual series; for population, housing or employment, find an FSO STAT-TAB table and read selected values from it.

Source coverage, terms and availability differ. An empty result is not proof that there are no services, hazards, or records outside the provider’s coverage.

<details>
<summary><b>Examples of live sources reached through <code>swiss_query_source</code></b></summary>

| Area            | Sources                                                                                                                                                              |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Places          | `geo-admin` (elevation profile), `ortsnamen` (gazetteer), `geo-layers` (radon, solar roofs, building zones)                                                          |
| Mobility        | `shared-mobility` (bikes, scooters, cars nearby), `zurich-parking` (free spaces)                                                                                     |
| Local services  | `basel` (accessible toilets, dog areas, car parks, Rhine level), `zurich` (toilets)                                                                                  |
| Economy         | `snb` (exchange rates, consumer prices, policy rate), `zefix` (active companies by exact legal name or UID), `bfs` (FSO tables)                                      |
| Weather, nature | `meteoswiss` (observations, pollen), `zurich-lake-weather`, `met-norway` (forecast), `rivers` (FOEN temperature and flow), `slf` (avalanche bulletin), `gbif`, `sun` |
| Society         | `energy-charts` (spot price), `parliament` (Curia Vista), `votes` (federal results), `openerz` (Zürich waste), `openfoodfacts`, `als-wikipedia`, `coinbase`          |

</details>

**Forecast vs observation.** For “Will it rain in Zürich tomorrow at 18:00?”, use `swiss_weather_forecast` on Full, or query `met-norway.hourly_forecast` on Lite: `{"locality":"Zürich","date":"YYYY-MM-DD","hour":18}`. Supply a real date or omit it for today. This is a **model forecast** for the public municipality centre, not an observation or a MeteoSwiss product. The output cites MET Norway and gives the provider’s update timestamp and exact valid UTC time(s). Clock hours use Europe/Zurich; an autumn clock change can yield two values. When the model only publishes six-hour steps, missing hours are not interpolated and missing precipitation is not zero. For measured conditions, `swiss_weather_now` fetches the latest available observation for a MeteoSwiss station. `time_utc` is the measurement time, not the time of the request. If the timestamp is too old or too far in the future, the result is marked `published` with `stale_reason`, not current conditions.

For several hours in one call, pass `{"locality":"Zürich","hour":15,"end_hour":18}` and add a future `date` if needed. `end_hour` is inclusive and must not precede `hour` on the same Swiss date. See the [forecast parameters](https://swissdatamcp.ch/docs/actions/swiss_weather_forecast/) for the accepted range. Split overnight requests by date. Each returned slot has a `local_hour` and a distinct `valid_at_utc`. The range’s `missing_hours` lists past or unavailable hours, including the skipped spring hour. The repeated autumn hour can appear twice. Omitting `end_hour` keeps the single-hour response unchanged. A range uses the same cached forecast as one hour.

[MET Norway Locationforecast](https://api.met.no/weatherapi/locationforecast/2.0/documentation) uses a global forecast for Switzerland; do not rely on it for street-level or Alpine microclimates. Forecast data: [CC BY 4.0, Norwegian Meteorological Institute](https://creativecommons.org/licenses/by/4.0/); locality search: [Swiss federal geoportal](https://docs.geo.admin.ch/access-data/search.html). Every profile that exposes forecasts uses one named SQLite Durable Object for worldwide coordination. The first deployment applies the `weather-v1` migration and creates the `WEATHER_FORECAST` binding to the `WeatherForecast` namespace. [Workers Free supports SQLite Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/); quotas apply. No API key is needed. The object stores public forecast data by truncated municipality coordinates, not user identifiers. The [forecast cache](src/mcp/forecast-cache.ts) coalesces identical requests, enforces both its minimum refresh interval and the provider’s expiry, and uses conditional requests. It limits traffic across profiles and pauses on HTTP 429. A permitted redirect must stay within the same HTTPS product and coordinates; it consumes another slot in the shared request budget without extending the original deadline. A MET Norway HTTP 203 is reported as a product-version warning, without returning its data. If storage or the provider fails, it returns an error rather than serving an expired forecast or bypassing limits.

The [MET Norway terms](https://docs.api.met.no/doc/TermsOfService) apply to the whole application, not each client or deployment. Use one live egress Worker and one named Durable Object for this application. Test forecast discovery and input validation locally. Check live forecasts only through production. Keep separate previews free of production bindings and direct MET requests. An independent Worker namespace has a separate counter and is not an allowed second live egress under the same application identity. Versions of the live Worker must retain the same namespace and object name.

The full directory, including sources without a live integration, is derived from [typed source descriptors](src/mcp/sources/descriptors/). The [agent guide](https://swissdatamcp.ch/llms.txt) lists the available endpoints, tools and actions.

> [!NOTE]
> Not covered: full-text legal search, municipality-specific procedures, Supersaver fares or availability, and provider feeds that require separate credentials or data-use permission.

## Self-hosting

**Requirements:** use the Node.js version in [`.nvmrc`](.nvmrc) (`nvm use` in the checkout). Deployment also requires a Cloudflare account.

```bash
git clone https://github.com/mikeldev0/swiss-open-data-mcp.git
cd swiss-open-data-mcp
npm ci
npm run dev
```

Open the local address printed by `npm run dev`; append `/mcp` to its origin for the Lite endpoint. `astro dev` uses `workerd`, the same runtime as production.

To deploy:

1. Set `siteUrl` in [`site.config.ts`](site.config.ts) to your public address (the hosted instance uses `https://swissdatamcp.ch`). Canonical links, hreflang, the sitemap and `llms.txt` all use it.
2. If you fork the project, change the custom domain in `wrangler.jsonc` and give each rate limiter a distinct `namespace_id` unique in your account. Forks without Email Routing can omit `send_email` and `FEEDBACK_EMAIL_LIMITER`.
3. For reliability metrics, keep the `MCP_METRICS` binding and set its `dataset` in `wrangler.jsonc` to an Analytics Engine dataset in your own Cloudflare account. To run without these metrics, remove the `MCP_METRICS` entry from `analytics_engine_datasets`. Neither option requires Braintrust or Workers request logs. The [operator runbook](docs/telemetry.md#service-analytics) covers event fields, retention and rollback.
4. Run `npx wrangler login`, then `npm run deploy`.

For a production incident, see the [Worker rollback runbook](docs/worker-rollback.md).

## Development

```text
src/
├── mcp/                  # MCP server, framework-free TypeScript
│   ├── handler.ts        # Streamable HTTP endpoint: origin, method, rate and body limits
│   ├── http.ts           # Provider client, bounded body reading and error types
│   ├── provider-policy.ts # Per-provider hosts, headers, redirects, caching, timeouts and limits
│   ├── result.ts         # MCP result format, provenance and citations
│   ├── catalog.ts        # Source directory (live or catalogue_only)
│   ├── server.ts         # Tool registration, annotations and error policy
│   ├── tools/            # Core and gateway tools
│   └── sources/          # Source descriptors and operations behind swiss_query_source
├── pages/                # Astro pages and routes, including /mcp (Lite), /mcp/full, /mcp/claude, /mcp/openai
├── layouts/              # Page shells for the site and documentation
├── components/           # Astro components for the landing page and docs
├── content/docs/         # Public guides: English at the root, translations in locale folders
├── i18n/                 # Locales and typed translations
└── lib/                  # Build-time facts, install prompt and client enhancement
public/                   # Static assets served as-is, including brand images and favicons
docs/                     # Maintainer and operator docs, including the rollback runbook
scripts/                  # Build and media scripts
test/                     # Vitest suites (no mocks or fixtures) and production smoke checks
```

| Command          | What it does                                                       |
| ---------------- | ------------------------------------------------------------------ |
| `npm run dev`    | Generate Worker types, then local server on `workerd`              |
| `npm run deploy` | Build and deploy with Wrangler                                     |
| `npm run verify` | Lint, format check, `astro check`, tests, build and Worker dry-run |
| `npm test`       | Vitest only                                                        |
| `npm run smoke`  | Run the reviewed docs examples against production (`SMOKE_URL`)    |
| `npm run format` | Prettier                                                           |

Husky runs lint-staged on commit, commitlint on the message, and lint, type checks and tests before each push. The [Verify workflow](.github/workflows/ci.yml) runs `npm run verify` for the public Worker, then checks the isolated Muse review Worker separately with `npx wrangler deploy --dry-run --config wrangler.muse-review.jsonc`. Neither dry-run deploys. The Verify tests use real code and catalogues only; mocks and fixtures are banned and checked by `scripts/check-no-mocks.mjs`. The [Smoke workflow](.github/workflows/smoke.yml) runs `npm run smoke` on its configured schedule and on demand to catch providers that reject the deployment, which local tests cannot.

> [!NOTE]
> Contributions are welcome, especially new Swiss sources. See [ways to make a first contribution](CONTRIBUTING.md#your-first-contribution). Read [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) first. Report vulnerabilities as described in [SECURITY.md](SECURITY.md).

## Data and privacy

The [MIT licence](LICENSE) covers only the code. Each data source keeps its own licence, attribution and fair-use terms, for example [Sunrise-Sunset.org](https://sunrise-sunset.org/api) and [Open Food Facts](https://world.openfoodfacts.org/terms-of-use).

The service does not store a query history or log query contents. It forwards only the relevant input to the upstream provider. Hosted ordinary calls are not sent to Braintrust.

The hosted public MCP endpoints send technical events to Cloudflare Workers Analytics Engine for reliability diagnostics. We record executed registered read-only tool calls and HTTP errors, not every request. Successful calls are counted only to measure error rates and latency, not for marketing or visitor tracking. Successful protocol initialization, tools/list and settings requests, and SDK validation failures that return HTTP 200 without executing a registered tool, are not recorded. Each event contains its kind (tool or transport), registered tool name where applicable, server-owned catalogue source identifier where resolved, public MCP profile, fixed outcome and error category (including upstream failure class), elapsed milliseconds, endpoint HTTP status and upstream HTTP status when supplied. Cloudflare attaches the timestamp. The dataset does not contain prompts, arguments, result data, query text, IP addresses, request headers, caller or request identifiers, request URLs, intent labels or error text. Cloudflare applies its [retention limits](https://developers.cloudflare.com/analytics/analytics-engine/limits/) and [may sample events](https://developers.cloudflare.com/analytics/analytics-engine/sampling/); access to query these events is restricted to authorized account analytics readers. The isolated Muse review Worker and ordinary website requests are not included. Eligible calls to the public MCP endpoints, including those from website demos or personal Muse connectors, are included. Cloudflare infrastructure, upstream providers and clients may separately process or retain network metadata under their own policies.

On hosted Lite and Full, explicitly approved feedback goes to Braintrust EU with the target tool, issue category, optional symptom and intent labels, timing, profile and a random report ID. The operator may receive the tool, issue, reported symptom, time and report ID by email. Self-hosters can opt into [category-only Braintrust traces and feedback](docs/telemetry.md). The Claude and OpenAI directory profiles do not offer feedback or Braintrust tracing.

> [!WARNING]
> Do not send sensitive information. For transport, use public stop names or IDs rather than private addresses or coordinates. [Opendata.ch](https://transport.opendata.ch/privacy.html) keeps complete request URLs and publishes lists of requested station boards and connections without linking them to callers. See the [privacy guide](https://swissdatamcp.ch/docs/privacy/) for retention periods. Check the original source before relying on time-sensitive data.

## Support

The hosted server at swissdatamcp.ch is free. If it saves you time, you can [buy me a coffee](https://www.buymeacoffee.com/mikeldev0) to help cover hosting.

## Acknowledgments

The source list was inspired by [JJ’s list of free Swiss APIs](https://x.com/mipejj/status/2130578636910510242) and [its follow-up](https://x.com/mipejj/status/2130578841139576848). Thanks to the federal offices, cantons, cities and open communities who publish this data.
