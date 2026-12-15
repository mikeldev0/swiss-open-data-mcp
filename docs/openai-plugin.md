# Swiss Open Data directory package

The anonymous Streamable HTTP endpoint `/mcp/openai` shares the reviewed,
read-only [directory catalogue and source terms](claude-connector.md) with
Claude. It advertises JSON Schema 2020-12 for OpenAI. It does not expose
feedback, telemetry, or a generic catalogue executor. New Full actions do
not enter directory listings automatically.

Only release the expanded OpenAI package after the Claude listing points to
`/mcp/claude`, the shared catalogue has passed live review, and the owner has
reviewed the updated OpenAI privacy and terms.

Build the Codex-format ZIP from a reviewed commit, not the repository root:

```sh
git archive --format=zip -o swiss-open-data.zip HEAD:plugins/swiss-open-data
unzip -t swiss-open-data.zip
```

Only `.codex-plugin/plugin.json`, `.mcp.json` and `assets/logo.svg` belong in the archive.
The development `.mcp.json` at the repository root is unrelated. The package does not need secrets.

Before [submission](https://developers.openai.com/plugins/deploy/submission):

1. Review the privacy policy, terms, support URL and provider reuse terms. Deploy the reviewed endpoint and check every listing URL.
2. Connect the remote endpoint in a test client. Verify all reviewed tools have a descriptive title and a read-only annotation. The manifest’s five positives are representative tests, not the complete tool list.
3. Run all five positive and three negative prompts from `review.test_cases` in ChatGPT. Check coordinates, source links, observation and forecast times, Zefix coverage, ElCom units and missing-data behavior. Negative prompts should not invoke this plugin.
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
