---
title: Zugverbindungen in der Schweiz mit Claude Code oder Codex
description: Finde die nächsten Züge von Zürich HB nach Winterthur. Frage nach dem Gleis, gemeldeten Verspätungen und der Quelle der Fahrplandaten.
section: Beispiele
order: 7
---

## Swiss Open Data MCP verbinden

Ist der Server schon verbunden, kannst du diesen Schritt überspringen. Sonst führe den Befehl für deinen Client im Terminal aus und starte eine neue Sitzung. Du brauchst keinen API-Schlüssel.

**Claude Code**

{quickStart}

**Codex**

{codexStart}

## Nach den nächsten drei Verbindungen fragen

> Suche mit Swiss Open Data MCP die nächsten drei Verbindungen von Zürich HB nach Winterthur. Zeige Abfahrt und Ankunft in Schweizer Ortszeit, das Gleis und gemeldete Verspätungen. Verlinke die Quelle.

Für eine Reise zwischen zwei Bahnhöfen verwende [`swiss_transport_connections`]({docs}/actions/swiss_transport_connections/). Für die Abfahrtstafel eines Bahnhofs genügt [`swiss_departures`]({docs}/actions/swiss_departures/).

{trainRecording}

Eine Ankunft kurz nach Mitternacht kann auf den nächsten Tag fallen. Achte deshalb auch auf das Datum. Fehlt die Verspätungsangabe, liegt keine Meldung vor. Das heisst nicht, dass der Zug pünktlich ist.
