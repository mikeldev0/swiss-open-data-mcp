---
title: 'Das Gateway: finden, beschreiben und abfragen'
description: 'So erreichst du jede Aktion über Lite, ohne alle Schemas zu laden.'
section: Grundlagen
order: 4
---

Ist das Tool auf `{liteUrl}` aufgeführt und kennst du seine Argumente, rufe es direkt auf. Kennst du bereits die Gateway-Operation, rufe `swiss_query_source` mit `source`, `operation` und `params` auf. Eine Suche ist dann nicht nötig.

## Aufgabe bekannt, Aktion unbekannt?

Suche mit `swiss_find_actions`. Dieses Beispiel sucht nach «Firmenregister»:

{findExample}

Die Suche liefert standardmässig bis zu drei Aktionskarten (mit `limit` bis zu zehn). Schau auf der gewählten Karte unter `call.tool` nach:

- **Direktes Tool** (z. B. `swiss_departures`): Wenn du die Argumente nicht kennst, schau in `tools/list` beim betreffenden Tool unter `inputSchema` nach. Rufe das Tool dann direkt auf.
- **Gateway** (`swiss_query_source`): Übernimm `call.source` und `call.operation`. Brauchst du das Parameterschema, übergib diese beiden Werte zuerst an `swiss_describe_source`. Führe die Operation mit den Argumenten in `params` aus.

Die Karte zeigt, wie du eine Aktion aufrufst. Sie ist kein Firmeneintrag.

## Welche Quellen gibt es?

1. Suche mit `swiss_find_sources` nach einem Thema. Du erhältst bis zu fünf Treffer; mit `browse: true` erhältst du alle Treffer für deine Filter.
2. Prüfe `status`. Ein Eintrag mit `catalogue_only`, etwa Lobbywatch, ist ein weiterführender Link. Hier kannst du ihn nicht abfragen. `live_only: true` zeigt nur Quellen mit aufrufbaren Tools oder Operationen, unabhängig vom Alter der Daten.
3. Unter `tools` kannst du ein genanntes Tool direkt aufrufen. Bei `operations` übergibst du die `id` des Eintrags als `source` an `swiss_describe_source`. Wähle anhand des Parameterschemas eine Operation und führe sie mit `swiss_query_source` aus:

{queryExample}

Für eine Aktion gelten auf Lite und `{fullUrl}` dieselben Schemas und Grenzen. Die [Aktionsseite]({docs}/actions/) zeigt den Aufruf; zentrale Tools rufst du auf beiden Endpunkten gleich auf.
