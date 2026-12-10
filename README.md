<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/favicon-dark.svg" />
  <img src="public/favicon-light.svg" alt="" width="72" height="72" />
</picture>

# Swiss Open Data MCP

**Swiss public data for AI assistants, through one read-only MCP server.**

[![Verify](https://github.com/mikeldev0/swiss-open-data-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/mikeldev0/swiss-open-data-mcp/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![MCP](https://img.shields.io/badge/MCP-Streamable_HTTP-a93422)](https://modelcontextprotocol.io/)
[![Astro](https://img.shields.io/badge/Astro-7-ff5d01?logo=astro&logoColor=white)](https://astro.build/)
[![Buy me a coffee](https://img.shields.io/badge/Buy_me_a_coffee-ffdd00?logo=buymeacoffee&logoColor=black)](https://www.buymeacoffee.com/mikeldev0)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-f38020?logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/workers/)

[Overview](#overview) · [Quick start](#quick-start) · [Tools](#tools) · [Self-hosting](#self-hosting) · [Development](#development) · [Contributing](CONTRIBUTING.md)

<img src="docs/images/agent-demo.gif" alt="An agent asks how warm the Aare is in Bern, calls swiss_find_sources, swiss_describe_source and swiss_query_source, and answers 8.2 °C with its source" width="800" />

<sub>A real session: the readings come from FOEN station 2135, Bern Schönau.</sub>

</div>

## Overview

Switzerland publishes a lot of useful public data, but every provider has its own API, format and terms. Swiss Open Data MCP puts them behind one remote [Model Context Protocol](https://modelcontextprotocol.io/) endpoint. An assistant can then answer _"When is the next train from Zürich HB?"_ or _"How warm is the Aare right now?"_ without you wiring up each API.

- **One catalogue, two endpoints.** `/mcp` stays light: 11 tools (five core actions, two catalogue tools, `swiss_find_actions` and the three gateway tools). `/mcp/full` exposes all 25 actions as their own small, typed tools (28 in total, with the catalogue tools and `swiss_find_actions`) for clients that load tools on demand. Both share the same validators, adapters and limits.
- **Every answer says what it is.** Each action reports its coverage, its source and whether the data is `live`, `published` or `estimated`.
- **Small context footprint.** Operation schemas are loaded only when an agent asks for a source, not with `tools/list`.
- **Read-only and bounded.** Provider hosts are fixed, inputs are validated with Zod, and responses, timeouts and per-IP requests are capped.
- **Cited results.** Every result links to its source.
- **A directory of 57 Swiss sources.** Each one is marked `live` or `catalogue_only`. They are also exposed as MCP resources (`swiss://sources/{id}`), along with an `explore_swiss_data` prompt.
- **No account or API key.**

One Astro project on Cloudflare Workers serves both the MCP endpoint (`/mcp`) and a landing page in English, German, French, Italian, Romansh and Spanish.

## Quick start

The easiest way is **one prompt**: open [swissdatamcp.ch](https://swissdatamcp.ch), choose your agent and press **Copy install prompt**. Paste it into the agent. The prompt makes the agent:

1. check its own version and MCP config;
2. pick one endpoint: `/mcp/full` only if that client proves it loads tools on demand (Claude Code Tool Search, OpenCode Code Mode, Codex deferred MCP tools, Antigravity lazy loading), otherwise `/mcp`;
3. add a single Streamable HTTP connection, without touching or duplicating others;
4. make a real read-only call (`swiss_departures` for Zürich HB) and report the result and its source before saying it worked.

It never installs software, changes permissions or asks for credentials.

By hand, add `https://swissdatamcp.ch/mcp` as a remote Streamable HTTP server:

```bash
claude mcp add --transport http --scope user swiss-open-data https://swissdatamcp.ch/mcp
codex mcp add swiss-open-data --url https://swissdatamcp.ch/mcp
```

```json
{
  "mcpServers": {
    "swiss-open-data": { "type": "http", "url": "https://swissdatamcp.ch/mcp" }
  }
}
```

### Client support

| Client                       | Version checked                         | Install prompt                                                                                                | `/mcp/full` on demand                                                                                      |
| ---------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Claude Code                  | 2.1.341                                 | Tested on a clean profile and on re-install (one entry)                                                       | **Tested in a real session**: Tool Search loaded `swiss_departures` on demand and answered with its source |
| Codex CLI                    | 0.174.0                                 | Tested on a clean profile and on re-install                                                                   | Documented (`codex features list`), not tested end to end                                                  |
| OpenCode                     | 2.4.5                                   | Tested (documented `opencode.json` edit; `opencode mcp add --global` writes a key its own `mcp list` ignores) | Documented (Code Mode), not tested                                                                         |
| Google Antigravity (`agy`)   | 1.5.25                                  | Tested on a clean profile and on re-install                                                                   | Documented (lazy by default), not tested                                                                   |
| Hermes Agent                 | 0.18.0                                  | Tested (`config.yaml` edit; `hermes mcp add` asks an interactive question)                                    | Not used: the prompt always picks `/mcp`                                                                   |
| VS Code (Copilot)            | not installed                           | Documented only (user `mcp.json`, `servers` with `type: "http"`)                                              | Not used: virtual tools are experimental, so the prompt picks `/mcp`                                       |
| Grok Build (formerly Cursor) | not installed                           | Documented only (`~/.cursor/mcp.json`)                                                                        | Not used: no documented on-demand loading                                                                  |
| OpenClaw                     | 2026.3.8 installed has no `mcp` command | Documented only (`openclaw mcp add … --transport streamable-http`, newer versions)                            | Not used: no documented setting                                                                            |

Then try:

- "What are the next three departures from Zürich HB?"
- "Is there a wheelchair-accessible toilet near Basel SBB?"
- "What is the EUR to CHF rate this month?"
- "How warm is the Aare right now?"

## Tools

| Tool                                              | What it does                                                                                   |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `swiss_postal_codes`                              | Localities by postcode or name                                                                 |
| `swiss_geo_search`                                | Localities and addresses on the federal geoportal                                              |
| `swiss_elevation`                                 | Terrain altitude at LV95 coordinates                                                           |
| `swiss_departures`, `swiss_transport_connections` | Stop boards and connections                                                                    |
| `swiss_catalog_search`                            | Search opendata.swiss, Zürich, Basel, St. Gallen, Basel-Landschaft, Thurgau and SBB catalogues |
| `swiss_open_dataset_records`                      | Read records from an Opendatasoft portal                                                       |
| `swiss_find_actions`                              | Find the right action; returns up to 3 short cards                                             |
| `swiss_find_sources`                              | Search the directory of 57 sources                                                             |
| `swiss_describe_source`                           | One source's link, terms, operations and JSON Schemas                                          |
| `swiss_query_source`                              | Run one operation of a live source                                                             |

Sources reached through `swiss_query_source`:

| Area            | Sources                                                                                                                             |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Places          | `ortsnamen` (gazetteer), `geo-layers` (radon, solar roofs, building zones)                                                          |
| Mobility        | `shared-mobility` (bikes, scooters, cars nearby)                                                                                    |
| Local services  | `basel` (accessible toilets, dog areas), `zurich` (toilets)                                                                         |
| Economy         | `snb` (exchange rates, consumer prices, policy rate)                                                                                |
| Weather, nature | `meteoswiss` (station measurements), `rivers` (FOEN temperature and flow), `gbif`, `sun`                                            |
| Society         | `energy-charts` (spot price), `parliament` (Curia Vista), `openerz` (Zürich waste), `openfoodfacts`, `als-wikipedia`, `coinpaprika` |

The full directory is in [`src/mcp/catalog.ts`](src/mcp/catalog.ts) and is served at `/llms.txt`. It includes sources that do not have an integration yet.

Not covered yet: federal law text search (Fedlex SPARQL answers in 6–11 s, above the time limit), procedures per municipality (no reliable public source).

## Self-hosting

**Requirements:** Node.js 24 (see `.nvmrc`), the npm version pinned in `package.json`, and a Cloudflare account for deployment.

```bash
git clone https://github.com/mikeldev0/swiss-open-data-mcp.git
cd swiss-open-data-mcp
npm ci
npm run dev
```

The site runs at `http://localhost:4321/` and the MCP endpoint at `http://localhost:4321/mcp`. `astro dev` uses `workerd`, the same runtime as production.

To deploy:

1. Set `siteUrl` in [`site.config.ts`](site.config.ts) to your public address (the hosted instance uses `https://swissdatamcp.ch`). Canonical links, hreflang, the sitemap and `llms.txt` all use it.
2. If you fork the project, change the custom domain in `wrangler.jsonc` and give the rate limiter a `namespace_id` that is unique in your account.
3. Run `npx wrangler login`, then `npm run deploy`.

## Development

```text
src/
├── mcp/                  # MCP server, framework-free TypeScript
│   ├── handler.ts        # Streamable HTTP endpoint: origin, method, rate and body limits
│   ├── http.ts           # Provider client: fixed hosts, timeouts and size limits
│   ├── catalog.ts        # Directory of 57 sources (live or catalogue_only)
│   ├── server.ts         # Tool registration, annotations and error policy
│   ├── tools/            # Core and gateway tools
│   └── sources/          # Operations behind swiss_query_source
├── pages/                # [...locale].astro composes the home page; /mcp, /mcp/full, /health, /llms.txt, /robots.txt
├── layouts/Layout.astro  # Head, SEO metadata and Header
├── components/           # One component per section (Hero, Tools, Connect, Faq…) and its items
├── i18n/                 # Locales and typed translations
└── lib/                  # Build-time facts, install prompt and client enhancement
test/                     # Vitest by domain (mcp, site) with recorded provider fixtures
docs/                     # Showcase notes and the script that renders the README demo GIF
```

| Command          | What it does                                                       |
| ---------------- | ------------------------------------------------------------------ |
| `npm run dev`    | Generate Worker types, then local server on `workerd`              |
| `npm run deploy` | Build and deploy with Wrangler                                     |
| `npm run verify` | Lint, format check, `astro check`, tests, build and Worker dry-run |
| `npm test`       | Vitest only                                                        |
| `npm run format` | Prettier                                                           |

Husky runs lint-staged on commit, commitlint on the message, and lint, type checks and tests before each push. Tests replay recorded provider responses, so CI never calls a live API.

> [!NOTE]
> Contributions are welcome, especially new Swiss sources. See [ways to make a first contribution](CONTRIBUTING.md#your-first-contribution). Read [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) first. Report vulnerabilities as described in [SECURITY.md](SECURITY.md).

## Data and privacy

The [MIT licence](LICENSE) covers only the code. Each data source keeps its own licence, attribution and fair-use terms, for example [Sunrise-Sunset.org](https://sunrise-sunset.org/api) and [Open Food Facts](https://world.openfoodfacts.org/terms-of-use).

The server stores no queries and has logging turned off. It does forward the relevant input to the upstream provider.

> [!WARNING]
> Do not send sensitive information. Check the original source before relying on live departures or other time-sensitive data.

## Support

The hosted server at swissdatamcp.ch is free. If it saves you time, you can [buy me a coffee](https://www.buymeacoffee.com/mikeldev0) to help cover hosting.

## Acknowledgments

The source list was inspired by [JJ’s list of free Swiss APIs](https://x.com/mipejj/status/2130578636910510242) and [its follow-up](https://x.com/mipejj/status/2130578841139576848). Thanks to the federal offices, cantons, cities and open communities who publish this data.
