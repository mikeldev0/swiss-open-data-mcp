# Contributing

Thanks for helping. Issues and pull requests are welcome.

## Your first contribution

- **No code:** [suggest a dataset](https://github.com/mikeldev0/swiss-open-data-mcp/issues/new?template=source.yml) by giving one example question and linking the provider. You can also suggest a correction to [a translation](src/i18n/messages.ts).
- **Small code change:** verify the operation against production with `npm run smoke`; mocks and fixtures are banned, so do not add simulated provider cases.
- **First adapter:** follow one existing operation in [`src/mcp/sources/`](src/mcp/sources/). Include a real question, the provider’s documentation and reuse terms, a reviewed example input, expected units and tests for validation and discovery.

## Setup

1. From the repository root, run `nvm use` to select the Node.js version in [`.nvmrc`](.nvmrc).
2. Install with `npm ci`, then start with `npm run dev`.
3. Read [AGENTS.md](AGENTS.md): it lists the architecture, the limits and the lint rules.

## Making a change

- Keep each pull request to one change. Cover success and failure paths with pure functions, input validation and real catalogue entries. Run provider checks only through the live smoke suite.
- Git hooks install with `npm ci`: staged files are linted and formatted on commit, messages are checked with commitlint, and lint, type checks and tests run before each push. [CI](.github/workflows/ci.yml) runs the full `npm run verify` and a separate dry-run for the isolated Muse review Worker.
- Use [Conventional Commit](https://www.conventionalcommits.org/) subjects in English.

## Adding a data source

1. **Check the source first.** Find the publisher in the [source descriptors](src/mcp/sources/descriptors/). Record its official URL, reuse terms, attribution and any restrictions. If anonymous reads, proxying or reuse have not been verified, do not add an operation or gateway shortcut. Only add a catalogue entry when the source is suitable for the directory and linking is permitted.
2. **Implement and register once.** For a new source, add one descriptor in the relevant domain with its ID, category, name, URL and operation map. For another operation at an existing source, extend its map. Keep optional search hints in the same descriptor; operation-specific hints use the operation key, not the public tool name. Keep an existing source's historical ordering; a new source does not need an ordinal. Use [`operation()`](src/mcp/sources/operation.ts) with a fixed HTTPS endpoint, bounded Zod input, provider normalization, coverage, freshness, citation and a reviewed public example. See the [Zefix operation](src/mcp/sources/zefix.ts) and its [descriptor](src/mcp/sources/descriptors/government.ts). Compatible federal [point layers](src/mcp/sources/point-layer.ts) belong in the existing allowlist instead of a new tool.
3. **Translate and test.** Add the action's public copy to [the reference translations](src/i18n/reference.ts) for every [supported locale](src/i18n/locales.ts). Test a real question against production (`npm run smoke`) and verify one real public response and its units. Mocks, stubs and fixtures are banned in tests. Run `npm run verify`.
4. **Verify what is exposed.** Full lists the named tool. Lite can reach it through `swiss_describe_source` and `swiss_query_source`; the two paths must return the same data and citations. Documentation, catalogue status and site counts are derived. For example, Zefix's reviewed input uses `swiss_company_lookup` on Full and `zefix/search` through Lite. Adding a source does **not** make it a standalone Lite tool or add it to Claude, OpenAI or the isolated Muse review. Keep [profile approval](src/mcp/directory.ts) and any [provider-specific HTTP policy](src/mcp/provider-policy.ts) explicit.

**Retail data: [Migros (#226)](https://github.com/mikeldev0/swiss-open-data-mcp/issues/226).** Do not add a Migros connector until a documented source permits automated queries, caching and showing the results to MCP users. A public API description, a community wrapper or a price visible in a shop is not that permission. The existing `swiss_food_product` lookup uses Open Food Facts by barcode; it does not report Migros prices, promotions or stock.

**Provider responses are a separate boundary from tool arguments.** The [HTTP client](src/mcp/http.ts) checks the response status, bounds the body and parses JSON. The `T` in `api<T>()` describes the expected shape to TypeScript; it does not check the provider's fields. Validate the fields your adapter relies on before using them. For example, the [forecast schema](src/mcp/sources/forecast.ts) checks timestamps, units and readings when the [forecast cache](src/mcp/forecast-cache.ts) reads a new response. Downstream code uses those parsed values without checking them again.

## Translations

For action pages, edit [the reference translations](src/i18n/reference.ts). Add the [locale code](src/i18n/locales.ts) for your translation under the tool ID in `summaries` or the exact English label in `terms`. A contribution correcting an existing translation can change just that language; a new action must pass the documentation checks in every locale. Leave IDs, parameter names and examples unchanged. Check `/<locale>/docs/actions/<tool>/`: the notice disappears once all its reader-facing text is translated.

For other copy, see [homepage](src/i18n/messages.ts), [docs UI](src/i18n/docs.ts) and [guides](src/content/docs/). Native-speaker reviews are especially welcome for Romansh (Rumantsch Grischun) and Swiss variants of German, French and Italian.
