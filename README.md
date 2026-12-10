<div align="center">

<img src="public/mark.svg" alt="" width="72" height="72" />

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

- **Ten tools, 23 live sources.** Seven core tools cover frequent questions. Three gateway tools (`swiss_find_sources`, `swiss_describe_source`, `swiss_query_source`) reach everything else.
- **Small context footprint.** Operation schemas are loaded only when an agent asks for a source, not with `tools/list`.
- **Read-only and bounded.** Provider hosts are fixed, inputs are validated with Zod, and responses, timeouts and per-IP requests are capped.
- **Cited results.** Every result links to its source.
- **A directory of 57 Swiss sources.** Each one is marked `live` or `catalogue_only`. They are also exposed as MCP resources (`swiss://sources/{id}`), along with an `explore_swiss_data` prompt.
- **No account or API key.**

One Astro project on Cloudflare Workers serves both the MCP endpoint (`/mcp`) and a landing page in English, German, French, Italian, Romansh and Spanish.

## Quick start

Add the hosted server, `https://swissdatamcp.ch/mcp`, to your MCP client as a remote Streamable HTTP server.

```bash
# Claude Code
claude mcp add --transport http swiss-open-data https://swissdatamcp.ch/mcp

# Codex CLI
codex mcp add swiss-open-data --url https://swissdatamcp.ch/mcp
```

For Cursor, VS Code, Windsurf and other clients that use a JSON config:

```json
{
  "mcpServers": {
    "swiss-open-data": { "type": "http", "url": "https://swissdatamcp.ch/mcp" }
  }
}
```

> [!TIP]
> The landing page has a **Copy prompt** button. Paste the prompt into any agent: it installs the server and checks that it works.

Then try:

- "What are the next three departures from Zürich HB?"
- "Find open datasets about public toilets in Basel."
- "What is the radon risk at 46.95, 7.44?"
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
| `swiss_find_sources`                              | Search the directory of 57 sources                                                             |
| `swiss_describe_source`                           | One source's link, terms, operations and JSON Schemas                                          |
| `swiss_query_source`                              | Run one operation of a live source                                                             |

Sources reached through `swiss_query_source`:

| Area            | Sources                                                                                                                             |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Places          | `ortsnamen` (gazetteer), `geo-layers` (radon, solar roofs, building zones)                                                          |
| Mobility        | `shared-mobility` (bikes, scooters, cars nearby)                                                                                    |
| Weather, nature | `meteoswiss` (station measurements), `rivers` (FOEN temperature and flow), `gbif`, `sun`                                            |
| Society         | `energy-charts` (spot price), `parliament` (Curia Vista), `openerz` (Zürich waste), `openfoodfacts`, `als-wikipedia`, `coinpaprika` |

The full directory is in [`src/mcp/catalog.ts`](src/mcp/catalog.ts) and is served at `/llms.txt`. It includes sources that do not have an integration yet.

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
│   ├── server.ts         # Tool registration, annotations and error policy
│   ├── tools/            # Core and gateway tools
│   └── sources/          # Operations behind swiss_query_source
├── pages/                # [...locale].astro composes the home page; /mcp, /health, /llms.txt
├── layouts/Layout.astro  # Head, SEO metadata and Header
├── components/           # One component per section (Hero, Tools, Connect, Faq…) and its items
├── i18n/                 # Locales and typed translations
└── lib/                  # Build-time facts, install prompt and client enhancement
```

| Command          | What it does                                                       |
| ---------------- | ------------------------------------------------------------------ |
| `npm run dev`    | Local server on `workerd`                                          |
| `npm run verify` | Lint, format check, `astro check`, tests, build and Worker dry-run |
| `npm test`       | Vitest only                                                        |
| `npm run format` | Prettier                                                           |

Husky runs lint-staged on commit, commitlint on the message, and lint, type checks and tests before each push. Tests mock every provider, so CI never calls a live API.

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
