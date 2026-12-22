---
title: Freshness and citations
description: 'How to tell when a value was observed and cite the source that reported it.'
section: Concepts
order: 5
---

Data actions return the data and its source together, as in this example. Discovery tools describe the catalogue and need not return these fields.

{envelope}

## Freshness

| Label       | Meaning                                                                                 |
| ----------- | --------------------------------------------------------------------------------------- |
| `live`      | A feed intended to report current conditions; individual readings can be older.         |
| `published` | A published value, or the last available reading when a live source reports stale data. |
| `estimated` | Computed or modelled, such as a sunrise time or a fare estimate.                        |

Read the observation time, not the time you called the tool. A cache’s `fetched_at` says when the server retrieved the data. A missing observation time means the age is unknown. Use `stale_reason` when present; different sources use different cutoffs.

{observationGuide}

### Zürich parking: an illustrative example, not live data

Suppose you query at 10:00 UTC. In the same feed, garage A reports 8 spaces at 09:55 (`published_utc`, `stale: false`); garage B last reported 2 at 05:00 (`stale: true`). Say “A reported 8 at 09:55; B’s current count is unknown.” Even if the result says `live`, a page might contain only older rows: the recent report can be elsewhere in the feed.

## Coverage

Coverage says where the data applies. Municipal sources cover only their city, such as Basel-Stadt or the City of Zürich. An agent should never present them as national.

Basel-Stadt’s official open data portal [features Swiss Open Data MCP](https://data.bs.ch/explore/assets/swiss-open-data-mcp/) as an example of how its public toilet dataset is reused. The project is independent of the canton.

Open Data Zürich lists Swiss Open Data MCP on its [page about MCP servers for the city’s open data catalogue](https://www.stadt-zuerich.ch/de/politik-und-verwaltung/statistik-und-daten/open-government-data/anwendungen/anwendungen-2026/ckan-mcp-server.html). The project is independent of the city.

## Citing

Cite `source` with each answer and say how fresh it is. Data keeps each provider's licence and terms; check the original source before relying on live departures.

If present, preserve `attribution` as written.
