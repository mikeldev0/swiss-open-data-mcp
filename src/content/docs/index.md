---
title: Introduction
description: 'A free MCP server for Swiss public data. Discover available actions, then query their providers. Feedback is optional.'
section: Get started
order: 1
---

Swiss Open Data MCP is a [Model Context Protocol](https://modelcontextprotocol.io) server. Connect it once and your agent can look up timetables, places, weather, rivers, SNB statistics, federal law and open-data catalogues. There is no account and no API key.

## What you get

- **{actions} actions**, each tested against its public provider. See [all actions](/docs/actions/).
- **Lite and Full** share a catalogue: `{liteUrl}` lists {tools} read-only tools, `{fullUrl}` lists {fullTools}. See [Endpoints](/docs/endpoints/).
- **Citing a result.** For provider data, use the source, coverage and freshness supplied with the result. A catalogue card describes an available action or source; it is not a measurement. See [Freshness and citations](/docs/freshness/).

## Quick start

- **Chat app:** open the setup guide for [Claude]({docs}/install/#claude), [ChatGPT]({docs}/install/#chatgpt) or [Meta Muse]({docs}/install/#meta-muse). No terminal needed.
- **Coding client:** follow the command-line instructions for [Claude Code]({docs}/install/#claude-code) or [Codex]({docs}/install/#codex). The [installation guide]({docs}/install/) covers other clients.

Once connected, ask: _What trains leave Zürich HB in the next few minutes?_

## For agents

Every page here has a Markdown twin: replace the final slash of its address with `.md`, for example [/docs/actions/swiss_departures.md](/docs/actions/swiss_departures.md). [/llms.txt](/llms.txt) is the short map and [/llms-full.txt](/llms-full.txt) holds every page in one file.
