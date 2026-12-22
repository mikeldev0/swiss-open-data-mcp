# Security policy

Report vulnerabilities privately through GitHub's **Report a vulnerability** button (Security → Advisories) on this repository. Do not open a public issue for a security problem.

Please include the affected endpoint or tool, a minimal reproduction and the impact. You can expect an acknowledgement within 7 days. Only the latest version on the default branch is supported.

In scope: the Worker and its transport limits on all four public MCP profiles: Lite (`/mcp`), Full (`/mcp/full`), Claude (`/mcp/claude`) and OpenAI (`/mcp/openai`). This includes the public site: Astro pages and components in `src/pages/` and `src/components/`, guides in `src/content/docs/` and static assets in `public/`.

Out of scope: availability or content of upstream data providers, and the rate limit of public deployments you do not control.
