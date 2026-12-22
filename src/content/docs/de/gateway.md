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

Die Suche liefert standardmässig bis zu drei Aktionskarten (mit `limit` bis zu zehn). Lies `call.tool` auf der gewählten Karte. Nennt es ein direktes Tool, rufe dieses mit seinen Argumenten auf. Steht dort `swiss_query_source`, übernimm `call.source` und `call.operation` und übergib die Argumente in `params`. Fehlen dir die Angaben zu den Parametern, frage zuerst `swiss_describe_source` nach dieser Quelle und Operation. Die Karte beschreibt eine Aktion, keinen Firmeneintrag.

## Welche Quellen gibt es?

1. Suche mit `swiss_find_sources` nach einem Thema. Du erhältst bis zu fünf Treffer; mit `browse: true` erhältst du alle Treffer für deine Filter.
2. Prüfe `status`. Ein Eintrag mit `catalogue_only`, etwa Lobbywatch, ist ein weiterführender Link. Hier kannst du ihn nicht abfragen. `live_only: true` zeigt nur Quellen mit aufrufbaren Tools oder Operationen, unabhängig vom Alter der Daten.
3. Unter `tools` kannst du ein genanntes Tool direkt aufrufen. Bei `operations` übergibst du die `id` des Eintrags als `source` an `swiss_describe_source`. Wähle anhand des Parameterschemas eine Operation und führe sie mit `swiss_query_source` aus:

{queryExample}

Für eine Aktion gelten auf Lite und `{fullUrl}` dieselben Schemas und Grenzen. Die [Aktionsseite]({docs}/actions/) zeigt den Aufruf; zentrale Tools rufst du auf beiden Endpunkten gleich auf.
