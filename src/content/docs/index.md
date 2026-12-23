---
title: Introduction
description: 'A free MCP server for Swiss public data. Discover available actions, then query their providers. Feedback is optional.'
section: Get started
order: 1
---

{siteName} is a [Model Context Protocol](https://modelcontextprotocol.io) server. Connect it once and your agent can look up timetables, places, weather, rivers, SNB statistics, federal law and open-data catalogues. There is no account and no API key.

## What you get

- **{actions} actions**, each tested against its public provider. See [all actions]({docs}/actions/).
- **Lite and Full** share a catalogue: `{liteUrl}` lists {tools} read-only tools, `{fullUrl}` lists {fullTools}. See [Endpoints]({docs}/endpoints/).
- **Citing a result.** For provider data, use the source, coverage and freshness supplied with the result. A catalogue card describes an available action or source; it is not a measurement. See [Freshness and citations]({docs}/freshness/).

## Quick start

- **Chat app:** open the setup guide for [Claude]({docs}/install/#claude), [ChatGPT]({docs}/install/#chatgpt) or [Meta Muse]({docs}/install/#meta-muse). No terminal needed.
- **Coding client:** follow the command-line instructions for [Claude Code]({docs}/install/#claude-code) or [Codex]({docs}/install/#codex). The [installation guide]({docs}/install/) covers other clients.

Once connected, ask:

<!-- agent-prompt -->

> What trains leave Zürich HB in the next few minutes?

<!-- /agent-prompt -->

## For agents

To read any page as Markdown, replace the final slash in its address with `.md`. For example, open the [departures reference in Markdown]({docs}/actions/{departuresTool}.md). Use the [agent index](/llms.txt) to find a page or read the [complete documentation in English]({llmsFull}).
