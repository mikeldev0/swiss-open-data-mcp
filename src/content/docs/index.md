---
title: Introduction
description: 'A free MCP server for Swiss public data. Each query returns a source and a freshness label. Optional feedback sends a report.'
section: Get started
order: 1
---

Swiss Open Data MCP is a [Model Context Protocol](https://modelcontextprotocol.io) server. Connect it once and your agent can look up timetables, places, weather, rivers, SNB statistics, federal law and open-data catalogues. There is no account and no API key.

## What you get

- **{actions} actions**, each tested against its public provider. See [all actions](/docs/actions/).
- **Lite and Full** share a catalogue: `{liteUrl}` lists {tools} read-only tools, `{fullUrl}` lists {fullTools}. See [Endpoints](/docs/endpoints/).
- **A source on every result.** Each answer carries its source link, its coverage and whether it is `live`, `published` or `estimated`. See [Freshness and citations](/docs/freshness/).

## Quick start

Add the server to your agent with its own MCP command. For Claude Code:

{quickStart}

Then ask a question, for example _What leaves Zürich HB in the next few minutes?_ [Install](/docs/install/) covers the other agents.

## For agents

Every page here has a Markdown twin: replace the final slash of its address with `.md`, for example [/docs/actions/swiss_departures.md](/docs/actions/swiss_departures.md). [/llms.txt](/llms.txt) is the short map and [/llms-full.txt](/llms-full.txt) holds every page in one file.
