---
title: 'Das Gateway: finden, beschreiben und abfragen'
description: 'So erreichst du jede Aktion über Lite, ohne alle Schemas zu laden.'
section: Grundlagen
order: 4
---

Auf `{liteUrl}` haben nur die zentralen Tools ein eigenes Schema. Die anderen Aktionen erreichst du über das Gateway.

## Kurzweg

Rufe `swiss_find_actions` mit einer Frage in natürlicher Sprache auf. Jeder Treffer nennt die Aktion, das Ergebnis, die Abdeckung, die Aktualität, die Quelle und den passenden Aufruf:

{findExample}

Gehört die Aktion nicht zu den zentralen Tools, verweist der Treffer auf `swiss_query_source` mit `source` und `operation`.

## Schritt für Schritt

1. `swiss_find_sources` ordnet Quellen nach Thema. Mit `browse: true` erhältst du alle Treffer.
2. `swiss_describe_source` zeigt Link, Bedingungen und Parameterschemas aller Operationen.
3. `swiss_query_source` führt die Operation aus:

{queryExample}

Es gelten dieselben Schemas und Grenzen wie auf `{fullUrl}`. Jede [Aktionsseite]({docs}/actions/) zeigt beide Aufrufe.
