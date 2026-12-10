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

1. Add or find the source in `src/mcp/catalog.ts`.
2. Check its terms allow reuse and it needs no credentials.
3. Add an operation under `src/mcp/sources/` with a fixed HTTPS endpoint, a strict Zod input, a typed response and a compact output.
4. Call it against the public endpoint. Then add a mocked test.

Sources that need credentials, or whose public instance forbids proxying, stay catalogue-only.

## Translations

Copy lives in `src/i18n/messages.ts`. Native-speaker reviews are especially welcome for Romansh (Rumantsch Grischun) and Swiss variants of German, French and Italian.
