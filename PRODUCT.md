# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Civic and open-data people**: journalists, researchers and public-sector staff who work with Swiss public data and want an agent to fetch it with a citation.
- **Non-technical agent users**: people who use an agent app (Claude Code, Codex, OpenCode, Antigravity, Hermes) but would not edit a JSON config. Their job is to get the server installed by pasting one prompt.

## Product Purpose

Swiss Open Data MCP is a free, read-only Model Context Protocol server that gives an agent Swiss public data: timetables, places, accessible toilets and dog areas in Basel, SNB statistics, weather, rivers and open-data catalogues. Every result cites its source and says whether it is live, published or estimated. Success: a visitor picks their agent, copies one prompt, and sees a real cited answer in their agent.

## Positioning

One endpoint, no API key, no account. Actions come from one tested catalogue, and the site counts only what is verified. Lite (`/mcp`) works with compatible remote MCP clients; full (`/mcp/full`) lists every action as its own tool for clients that load tools on demand. The install prompt makes the agent detect its own client and choose the right endpoint.

## Operating Context

The visitor reads the page on a laptop or phone, then switches to their agent to paste the prompt. Prompts are long text that must be copied whole. The page is static, prerendered and works without JavaScript; JavaScript adds copying, motion and an optional read-only demo refresh. The [recorded answers](src/lib/demo.ts) remain available without JavaScript.

## Capabilities and Constraints

- Every translation key must exist in every [supported locale](src/i18n/locales.ts).
- Counters come from the running server at build time; never round up or pad.
- Municipal sources cover only their city (Basel-Stadt, Zürich); never imply national coverage.
- Fedlex supports exact SR or ELI lookups and dated versions by ELI, not full-text search or legal status checks.
- Lucide for interface icons (ISC). Client logos only where brand terms allow; otherwise names.
- Respect `prefers-reduced-motion`, keyboard use and mobile reading.

## Brand Commitments

Name: Swiss Open Data MCP. Domain: swissdatamcp.ch. Proposition (English): "Swiss public data for your agent. Paste one prompt. No API key." Independent project, not affiliated with the Swiss government. Visual standing preference (2026-12-10): the category standard for developer tools, executed at the craft level of Linear and Raycast.

## Evidence on Hand

- The original train, Zürich waste and SNB exchange-rate examples were recorded on 2026-12-10. Each saved demo carries its own recording date and source. Only an explicit refresh replaces an example with a new MCP result. The time checked is not the publication date of the underlying data.
- No testimonials, user counts or benchmarks exist. Do not invent them.

## Product Principles

1. Truth over reach: show what is verified, with its source and coverage.
2. One step for the visitor: choose your agent, copy, paste.
3. The agent does the technical work; the person never edits JSON.
4. Small context: agents load only the action they need.
