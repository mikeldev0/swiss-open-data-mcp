---
title: Swiss train times in Claude Code or Codex
description: Find the next trains from Zürich HB to Winterthur. Ask for the platform, any reported delay and the source of the timetable.
section: Examples
order: 7
---

## Connect Swiss Open Data MCP

If you already connected the server, skip this step. Otherwise, run the command for your client in a terminal and start a new session. No API key is needed.

**Claude Code**

{quickStart}

**Codex**

{codexStart}

## Ask for the next three connections

> Use Swiss Open Data MCP to find the next three connections from Zürich HB to Winterthur. Show departure and arrival times in Swiss local time, the platform and any reported delay. Link to the source.

For a trip between two stations, use [`swiss_transport_connections`]({docs}/actions/swiss_transport_connections/). For a departure board at one station, use [`swiss_departures`]({docs}/actions/swiss_departures/).

Use public stop names or IDs instead of private addresses or coordinates. [Opendata.ch](https://transport.opendata.ch/privacy.html) keeps complete request URLs, including their parameters, for 30 days. It publishes the requested station boards and connections for 35 days without linking them to callers. The train demo always queries the same public stops: Zürich HB and Winterthur.

{trainRecording}

An arrival shortly after midnight can fall on the following day. Check the date as well as the time. A missing delay means the provider gave no update, not that the train is on time.
