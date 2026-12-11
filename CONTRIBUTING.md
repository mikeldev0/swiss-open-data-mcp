# Contributing

Thanks for helping. Issues and pull requests are welcome.

## Your first contribution

- **No code:** [suggest a dataset](https://github.com/mikeldev0/swiss-open-data-mcp/issues/new?template=source.yml) by giving one example question and linking the provider. You can also suggest a correction to [a translation](src/i18n/messages.ts).
- **Small code change:** add a mocked empty-data or upstream-error case to an existing operation. Start with the [gateway tests](test/mcp/gateway.test.ts).
- **First adapter:** follow one existing operation in [`src/mcp/sources/`](src/mcp/sources/). Include a real question, the provider’s documentation and reuse terms, an example response with units, and tests for success and failure.

## Setup

1. Use Node.js 24 (`nvm use`) and the npm version pinned in `package.json`.
2. Install with `npm ci`, then start with `npm run dev`.
3. Read [AGENTS.md](AGENTS.md): it lists the architecture, the limits and the lint rules.

## Making a change

- Keep each pull request to one change, with tests for success and failure paths. Mock providers.
- Git hooks install with `npm ci`: staged files are linted and formatted on commit, messages are checked with commitlint, and lint, type checks and tests run before each push. CI runs the full `npm run verify`.
- Use [Conventional Commit](https://www.conventionalcommits.org/) subjects in English.

## Adding a data source

1. **Start with a question and a publisher.** Find the existing source in [the catalogue](src/mcp/catalog.ts) before adding one. Link the publisher’s dataset, API documentation, licence and required attribution in the PR. Verify that anonymous reads, proxying and your intended reuse are allowed; otherwise keep it catalogue-only.
2. **Verify the request.** For a map layer, record its exact publisher ID, geometry type, coordinate system and axis order, supported parameters and units. Take these from metadata and a successful, permitted request, not the layer’s display name. For example, the existing `radon` choice maps to `ch.bag.radonkarte`. [The adapter](src/mcp/sources/places.ts) sends `geometry=longitude,latitude`, `geometryType=esriGeometryPoint`, `sr=4326` and `layers=all:ch.bag.radonkarte` to the identify endpoint; these are **not** defaults to assume for every layer.
3. **Implement once for both profiles.** Extend the appropriate [domain adapter](src/mcp/sources/) and register a new module in [the shared registry](src/mcp/sources/index.ts) only if needed. Keep provider hosts fixed; validate bounded inputs and the fields you return. Document coverage, units, freshness and a direct citation. Missing data is not zero; retrieval time is not observation time. For another compatible point layer, extend the existing allowlist rather than creating a tool. Preserve existing tool names, parameter meanings and defaults.
4. **Prove it from a client.** Record the request arguments, URL and a minimal permitted success response (see [provider fixtures](test/fixtures/providers.json)). Record only if redistribution is allowed. Omit credentials, personal details and unnecessary fields. If redistribution is not allowed, use a clearly labelled synthetic fixture and document the separate live check. Add tests for a valid result, no matches, invalid inputs and provider failure. Run `npm run verify`.
5. **Check what users can actually call.** In Lite (`/mcp`), use `swiss_describe_source` then `swiss_query_source`; in Full (`/mcp/full`), call the named action with the same parameters. In both, check the result, units and citation. For the existing radon example, the Lite arguments are `{"source":"geo-layers","operation":"at_point","params":{"layer":"radon","latitude":46.95,"longitude":7.44}}`; pass just the inner `params` to `swiss_map_layer_at_point` in Full. An empty result can be valid. [Site counts](src/lib/facts.ts) come from exposed tools, registered actions and live sources: a new layer choice is not a new tool, action or source. Update public claims only when the corresponding capability is exposed and verified.

## Translations

Copy lives in `src/i18n/messages.ts`. Native-speaker reviews are especially welcome for Romansh (Rumantsch Grischun) and Swiss variants of German, French and Italian.
