# Contributing

Thanks for helping. Issues and pull requests are welcome.

## Your first contribution

- **No code:** [suggest a dataset](https://github.com/mikeldev0/swiss-open-data-mcp/issues/new?template=source.yml) by giving one example question and linking the provider. You can also suggest a correction to [a translation](src/i18n/messages.ts).
- **Small code change:** add a mocked empty-data or upstream-error case to an existing operation. Start with the [gateway tests](test/mcp/gateway.test.ts).
- **First adapter:** follow one existing operation in [`src/mcp/sources/`](src/mcp/sources/). Include a real question, the provider’s documentation and reuse terms, an example response with units, and tests for success and failure.

## Setup

1. Use Node.js 24 (`nvm use 24`).
2. Install with `npm ci`, then start with `npm run dev`.
3. Read [AGENTS.md](AGENTS.md): it lists the architecture, the limits and the lint rules.

## Making a change

- Keep each pull request to one change, with tests for success and failure paths. Mock providers.
- Git hooks install with `npm ci`: staged files are linted and formatted on commit, messages are checked with commitlint, and lint, type checks and tests run before each push. CI runs the full `npm run verify`.
- Use [Conventional Commit](https://www.conventionalcommits.org/) subjects in English.

## Adding a data source

1. **Verify the source.** Check [the catalogue](src/mcp/catalog.ts) first. Link the publisher’s documentation, terms and attribution. Keep sources catalogue-only unless anonymous reads, proxying and reuse are allowed.
2. **Implement once.** Use `operation` in the relevant [adapter](src/mcp/sources/), with a fixed HTTPS endpoint, bounded Zod inputs, validated output, units, coverage, freshness and a citation. Register new modules in [the registry](src/mcp/sources/index.ts). For compatible [point layers](src/mcp/sources/point-layer.ts), extend the allowlist instead of adding a tool.
3. **Record and test.** Verify one public example. Save a [minimal fixture](test/fixtures/federal-point-layers.json) without private data if redistribution is allowed. Otherwise label synthetic data clearly. Test success, empty results, invalid input and provider failure. Run `npm run verify`.
4. **Compare profiles.** In Lite, check `swiss_describe_source` then `swiss_query_source`. In Full, pass the same parameters to the named tool. Compare results and citations. [Site counts](src/lib/facts.ts) are derived; update documentation only for verified changes.

Example: pass `{"source":"geo-layers","operation":"at_point","params":{"layer":"radon","latitude":46.95,"longitude":7.44}}` to the Lite gateway, or just its `params` to `swiss_map_layer_at_point` in Full. See the [map layer checklist](docs/geo-layer-rollout.md).

## Translations

For action pages, edit [the reference translations](src/i18n/reference.ts). Add your language (`de`, `fr`, `it`, `rm` or `es`) under the tool ID in `summaries` or the exact English label in `terms`. One language is enough. Leave IDs, parameter names and examples unchanged. Check `/<locale>/docs/actions/<tool>/`: the notice disappears once all its reader-facing text is translated.

For other copy, see [homepage](src/i18n/messages.ts), [docs UI](src/i18n/docs.ts) and [guides](src/content/docs/). Native-speaker reviews are especially welcome for Romansh (Rumantsch Grischun) and Swiss variants of German, French and Italian.
