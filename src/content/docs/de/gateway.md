---
title: 'Das Gateway: finden, beschreiben und abfragen'
description: 'So erreichst du jede Aktion über Lite, ohne alle Schemas zu laden.'
section: Grundlagen
order: 4
---

Ist das Tool auf `{liteUrl}` aufgeführt und kennst du seine Argumente, rufe es direkt auf. Kennst du bereits die Gateway-Operation, rufe `{queryTool}` mit `source`, `operation` und `params` auf. Eine Suche ist dann nicht nötig.

## Aufgabe bekannt, Aktion unbekannt?

Suche mit `{findActionsTool}`. Dieses Beispiel sucht nach «Firmenregister»:

{findExample}

Die Suche liefert standardmässig bis zu {defaultActionMatches} Aktionskarten (mit `limit` bis zu {maxActionMatches}). Schau auf der gewählten Karte unter `call.tool` nach:

- **Direktes Tool** (z. B. `{departuresTool}`): Wenn du die Argumente nicht kennst, schau in `tools/list` beim betreffenden Tool unter `inputSchema` nach. Rufe das Tool dann direkt auf.
- **Gateway** (`{queryTool}`): Übernimm `call.source` und `call.operation`. Brauchst du das Parameterschema, übergib diese beiden Werte zuerst an `{describeTool}`. Führe die Operation mit den Argumenten in `params` aus.

Die Karte zeigt, wie du eine Aktion aufrufst. Sie ist kein Firmeneintrag.

## Welche Quellen gibt es?

1. Suche mit `{findTool}` nach einem Thema. Du erhältst bis zu {maxSourceMatches} Treffer; mit `browse: true` erhältst du alle Treffer für deine Filter.
2. Prüfe `status`. Ein Eintrag mit `catalogue_only`, etwa Lobbywatch, ist ein weiterführender Link. Hier kannst du ihn nicht abfragen. `live_only: true` zeigt nur Quellen mit aufrufbaren Tools oder Operationen, unabhängig vom Alter der Daten.
3. Unter `tools` kannst du ein genanntes Tool direkt aufrufen. Bei `operations` übergibst du die `id` des Eintrags als `source` an `{describeTool}`. Wähle anhand des Parameterschemas eine Operation und führe sie mit `{queryTool}` aus:

{queryExample}

Für eine Aktion gelten auf Lite und `{fullUrl}` dieselben Schemas und Grenzen. Die [Aktionsseite]({docs}/actions/) zeigt den Aufruf; zentrale Tools rufst du auf beiden Endpunkten gleich auf.
