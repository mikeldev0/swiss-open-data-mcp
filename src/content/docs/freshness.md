---
title: Freshness and citations
description: Every result says where it comes from, where it applies and how current it is.
section: Concepts
order: 5
---

Every action returns the same envelope:

```json
{
  "source": "https://transport.opendata.ch/",
  "data": {},
  "coverage": "Switzerland",
  "freshness": "live"
}
```

## Freshness

| Label       | Meaning                                                                            |
| ----------- | ---------------------------------------------------------------------------------- |
| `live`      | Queried from the provider in real time, such as departures or the current weather. |
| `published` | An official publication, such as monthly exchange rates or a register entry.       |
| `estimated` | Computed or modelled, such as sunrise times or a fare estimate.                    |

## Coverage

Coverage says where the data applies. Municipal sources cover only their city, such as Basel-Stadt or the City of Zürich. An agent should never present them as national.

## Citing

Cite `source` with each answer and say how fresh it is. Data keeps each provider's licence and terms; check the original source before relying on live departures.
