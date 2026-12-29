# Working on Swiss Open Data MCP

One Astro project on Cloudflare Workers: public MCP endpoints, a static multilingual landing page and generated documentation. TypeScript everywhere, `strictest` config.

## Principles

- Implement the smallest complete change. Prefer clear algorithms and names over abstractions. Keep helpers beside their domain. Extract a module to clarify a flow or share repeated logic, not to hit a line count. Preserve existing contracts. Check dynamic registrations, generated docs and external callers before removing code.
- Keep the MCP server framework-free in `src/mcp/`. The `/mcp` and `/mcp/full` routes pass the request, rate limiter, metrics and tracer to `handlePublicMcp`. The full route selects the full profile. The directory routes `/mcp/openai` and `/mcp/claude` only expose reviewed actions without a tracer, feedback or generic gateway.
- When a schema or registration changes, compare `tools/list`, validation and a representative call across Lite, Full and both directories. Keep preview operations opt-in. Describe when to use a tool and how it differs from nearby choices. Test discovery with a realistic user question.
- Transport safeguards live in `src/mcp/handler.ts`, the provider client in `src/mcp/http.ts`, per-provider rules in `src/mcp/provider-policy.ts`, MCP result shapes in `src/mcp/result.ts`, tool registration in `src/mcp/server.ts` and error policy in `src/mcp/tool-failure.ts`.
- Keep the tool list short; it is loaded into every agent's context. Add a long-tail source as an operation in `src/mcp/sources/`, not as a new tool. Register the source once in `src/mcp/sources/descriptors/`. Its catalogue status and Full/Lite routes are derived; check the copy in every supported locale and the approved public example with the schema. Keep directory approval separate. Tool names use the `swiss_` prefix.
- The directory of sources is not a list of working integrations. Add an operation only after you have verified it against the public endpoint. Never replace a failed response with made-up data.
- Import through the aliases in `tsconfig.json`, never with relative paths: `@/` is `src/` (`@/components/Hero.astro`, `@/lib/docs`, `@/mcp/http`), `@test/` is `test/` and `@root/` is the project root (`@root/site.config`).
- Keep genuinely shared constants in domain-specific modules under `src/constants/` (or an existing cohesive domain module such as `site.config.ts`). Keep single-use values beside the behavior they describe; avoid global barrels and moving every literal. Only use environment variables for deployment-specific configuration, not fixed protocol contracts or provider rules.
- Validate tool arguments once with Zod (`.strict()` objects for operations). For provider JSON, `api<T>()` checks transport and body limits and parses JSON, but the generic does not validate any fields. Check the fields you rely on at the provider boundary (see `forecastModel` in `src/mcp/sources/forecast.ts`); use the validated type downstream without repeating guards. Keep casts to the SDK boundary and explain them.
- Keep provider hosts fixed, secrets out of Git and user data out of logs. Keep the time, body, result and rate limits.

## Documentation

- Keep `docs/` small and current: user or operator documentation that is still true, plus assets it references. Do not add agent process notes, historical proposals, one-off checklists or per-tool diary files; put decisions and evidence in the PR or issue, and keep only the durable rule or source constraint in code or the relevant existing doc. Scripts belong in `scripts/`, not `docs/`.

- In guides, quote adjustable limits, defaults and contract values through the named substitutions in `src/lib/docs-loader.ts`. Use the schema, deployment configuration or shared runtime constant as the source, not a second literal in each translation. For Markdown outside the guide generator, link to the generated reference instead. Keep dated observations and deliberately chosen example inputs distinct from runtime rules.

## Site

- Compose Astro pages in visual order like `src/pages/[...locale].astro`. Extract meaningful blocks that obscure a section’s outline, even if used once (`Actions` and `ActionItem`). Use PascalCase in `src/components/` and `SectionContainer` for sections with headings.
- Keep icons in `src/icons/` and client logic in `src/lib/`. Prefer plain TypeScript functions in Astro. Use hooks only in components whose framework and state or lifecycle call for them.
- Share head defaults through `HeadBase`. Keep page-specific metadata in `Layout` and `DocsLayout`.
- Translate homepage copy in `src/i18n/messages.ts`. Every locale must match the English keys. Derive counts from `src/lib/facts.ts` and action references from the catalogue. English guides live in `src/content/docs/`; keep the same filenames and placeholders under `<locale>/`. Translate docs UI in `src/i18n/docs.ts` and action summaries and labels in `src/i18n/reference.ts`. Keep tool names and example payloads unchanged.
- In a Markdown guide, surround a verbatim prompt blockquote with `<!-- agent-prompt -->` and `<!-- /agent-prompt -->` on their own lines. The website gives it a Copy button; the Markdown twin remains a plain quotation. Leave ordinary quotations unmarked.
- When docs generation changes, check the same action in HTML, its Markdown twin, the search index and `llms-full.txt`.
- To highlight a newly published tool, append its ID in `src/lib/new-actions.ts`. When the badge expires (see `remainingMs` in that module), replace the list and use the first new tool’s UTC publication time. Never reset the clock for later additions or fixes.
- Keep Muse review in the disabled, authenticated standalone Worker. Only `/mcp`, `/mcp/full`, `/mcp/openai`, `/mcp/claude`, `/health` and the OpenAI domain-verification route run on demand (`export const prerender = false`). Prerender the rest.
- `siteUrl` in `site.config.ts` is the single source for canonical URLs, hreflang, the sitemap and `llms.txt`.
- The Content-Security-Policy lives in `public/_headers`; `scripts/csp.ts` fills in the inline hashes at build time. Do not use inline event handlers; add a source to the policy before loading anything from another origin.
- JavaScript is progressive enhancement only. Respect `prefers-reduced-motion`. For lazy-loaded UI, test a failed request followed by a successful retry without reloading.

## Tooling

- Use the Node version from `.nvmrc` (`nvm use`). Prefer existing tools. Pin necessary dependencies exactly, commit the lockfile and install with `npm ci`.
- Keep complexity, block depth, arity and callback nesting within the limits in `.oxlintrc.json`; lint must pass without warnings. Do not relax type or lint checks. Name helpers after their purpose rather than splitting only to satisfy the linter.
- `any` is an error. `unknown` is right for caught errors and external data; narrow or validate it before use. Lint is type-aware, so `npm run lint` generates the Worker and Astro types first; type-aware rules skip `.astro` files.
- Use pure tests with small inputs, real schemas, catalogues, server registrations and rendered components. Keep all tests and helpers under `test/`. Mocks, spies, stubs, fakes, fixtures, snapshots, recorded provider payloads and hand-built substitutes for the DOM, bindings, timers or network are prohibited. The guard in `scripts/check-no-mocks.mjs` runs in `npm test` and CI Verify. Review inline data and helpers too.
- Keep provider calls out of local tests. Use `npm run smoke` for read-only checks through the deployed MCP. Never call upstream providers directly in tests. Preserve pure assertions when removing a provider-dependent case.
- Before a change is ready, run `npm run verify` (lint, format check, `astro check`, Vitest, build and public Worker dry-run). CI separately dry-runs the isolated Muse review Worker. Neither check deploys.
- Keep commits atomic, in English, with Conventional Commit subjects. Husky enforces this: `pre-commit` runs lint-staged (oxlint and Prettier on staged files), `commit-msg` runs commitlint, and `pre-push` runs lint, `astro check` and tests (CI also builds and dry-runs the Worker). Before publishing through a connector or other path that bypasses Git hooks, run `sh .husky/pre-push` from the repository root and report any check the environment prevents; do not assume the hook ran. The CI Verify workflow must also pass before merging.

## Development server

Start it in the background with `npx astro dev --background`, and manage it with `astro dev stop`, `astro dev status` and `astro dev logs`. It runs on `workerd`.

## References

- Astro docs: https://docs.astro.build (the Astro Docs MCP server is configured in `.mcp.json`).
- Project skills in `.claude/skills/`: `mcp-builder`, `workers-best-practices`, `wrangler`, `frameworks-on-cloudflare` and `web-perf`. They are pinned in `skills-lock.json`.
