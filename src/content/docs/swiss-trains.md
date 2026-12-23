---
title: Swiss train times in Claude Code or Codex
description: Find the next trains from {trainOrigin} to {trainDestination}. Ask for the platform, any reported delay and the source of the timetable.
section: Examples
order: 7
---

## Connect {siteName}

If you already connected the server, skip this step. Otherwise, run the command for your client in a terminal and start a new session. No API key is needed.

**Claude Code**

{quickStart}

**Codex**

{codexStart}

## Ask for the next {trainLimit} connections

<!-- agent-prompt -->

> Use {siteName} to find the next {trainLimit} connections from {trainOrigin} to {trainDestination}. Show departure and arrival times in Swiss local time, the platform and any reported delay. Link to the source.

<!-- /agent-prompt -->

For a trip between two stations, use [`{commuteTool}`]({docs}/actions/{commuteTool}/). For a departure board at one station, use [`{departuresTool}`]({docs}/actions/{departuresTool}/).

Use public stop names or IDs instead of private addresses or coordinates. [Opendata.ch]({transportPrivacyUrl}) keeps complete request URLs, including their parameters, for {transportRequestDays} days. It publishes the requested station boards and connections for {transportPublicationDays} days without linking them to callers. The train demo always queries the same public stops: {trainOrigin} and {trainDestination}.

{trainRecording}

An arrival shortly after midnight can fall on the following day. Check the date as well as the time. A missing delay means the provider gave no update, not that the train is on time.
