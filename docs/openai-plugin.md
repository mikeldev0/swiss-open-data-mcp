# Swiss Open Data directory package

The anonymous Streamable HTTP endpoint `/mcp/openai` exposes five individual
geography and weather tools. It does not expose a generic executor, discovery,
feedback or telemetry. New catalogue actions do not become plugin tools by
default. The Lite and Full profiles keep their existing behavior.

Build the Codex-format ZIP from a reviewed commit, not the repository root:

```sh
git archive --format=zip -o swiss-open-data.zip HEAD:plugins/swiss-open-data
unzip -t swiss-open-data.zip
```

Only `.codex-plugin/plugin.json`, `.mcp.json` and `assets/logo.svg` belong in the archive.
The development `.mcp.json` at the repository root is unrelated. The package does not need secrets.

Before [submission](https://developers.openai.com/plugins/deploy/submission):

1. Review the privacy policy, terms, support URL and provider reuse terms. Deploy the reviewed endpoint and check every listing URL.
2. Connect the remote endpoint in a test client. Confirm exactly the five tools named in the manifest, with no login, write tools or generic gateway.
3. Run all five positive and three negative prompts from `review.test_cases` in ChatGPT. Check coordinates, distances, source links, observation times and missing-data behavior. Negative prompts should not invoke this plugin.
4. Record the actual experience, provide a reviewer-accessible video URL in the portal, verify identity and domain, and review the final disclosures. The ZIP alone does not publish the plugin.
