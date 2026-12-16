# Swiss Open Data directory package

The anonymous Streamable HTTP endpoint `/mcp/openai` exposes 26 individual
reviewed read-only tools (version 2.0.0): geography, weather, public
transport by published stop ID, local facilities and official registers.
It does not expose a generic executor, discovery, feedback or telemetry.
New catalogue actions do not become plugin tools by default. The Lite and
Full profiles keep their existing behavior. See
[directory-expansion.md](directory-expansion.md) for the tool set and the
tools deliberately left out.

Build the Codex-format ZIP from a reviewed commit, not the repository root:

```sh
revision=$(git rev-parse HEAD)
TZ=UTC git archive --format=zip --mtime="@$(git show -s --format=%ct "$revision")" \
  -o swiss-open-data.zip "$revision:plugins/swiss-open-data" \
  .codex-plugin/plugin.json .mcp.json assets/logo.svg
unzip -t swiss-open-data.zip
```

Only `.codex-plugin/plugin.json`, `.mcp.json` and `assets/logo.svg` belong in the archive.
The development `.mcp.json` at the repository root is unrelated. The package does not need secrets.

Before [submission](https://developers.openai.com/plugins/deploy/submission):

1. Review the privacy policy, terms, support URL and provider reuse terms. Deploy the reviewed endpoint and check every listing URL.
2. Connect the remote endpoint in a test client. Confirm exactly the 26 reviewed tools, with no login, write tools or generic gateway.
3. Run the five positive and three negative prompts from `review.test_cases` in ChatGPT. Check coordinates, distances, source links, observation times and missing-data behavior. Negative prompts should not invoke this plugin.
4. Record the actual experience, provide a reviewer-accessible video URL in the portal, verify identity and domain, and review the final disclosures. The ZIP alone does not publish the plugin.

## Domain verification

In Cloudflare Workers, set `OPENAI_APPS_CHALLENGE_TOKEN` to the exact token from
the OpenAI portal (as a Worker secret, not a file or Git commit):

```sh
npx wrangler secret put OPENAI_APPS_CHALLENGE_TOKEN
```

On the challenge host, GET `/.well-known/openai-apps-challenge` returns the token
as plain text without a trailing newline; if the binding is unset, it returns 404. Verify the served token privately against the portal and select **Verify
Domain**. [OpenAI's submission guidance](https://developers.openai.com/plugins/deploy/submission#domain-verification-details)
requires a separate eligible hostname if a different plugin already uses that
challenge URL. Do not overwrite another plugin's token.
