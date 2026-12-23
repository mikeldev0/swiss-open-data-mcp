---
title: Zugverbindungen in der Schweiz mit Claude Code oder Codex
description: Finde die nächsten Züge von {trainOrigin} nach {trainDestination}. Frage nach dem Gleis, gemeldeten Verspätungen und der Quelle der Fahrplandaten.
section: Beispiele
order: 7
---

## {siteName} verbinden

Ist der Server schon verbunden, kannst du diesen Schritt überspringen. Sonst führe den Befehl für deinen Client im Terminal aus und starte eine neue Sitzung. Du brauchst keinen API-Schlüssel.

**Claude Code**

{quickStart}

**Codex**

{codexStart}

## Nach den nächsten {trainLimit} Verbindungen fragen

<!-- agent-prompt -->

> Suche mit {siteName} die nächsten {trainLimit} Verbindungen von {trainOrigin} nach {trainDestination}. Zeige Abfahrt und Ankunft in Schweizer Ortszeit, das Gleis und gemeldete Verspätungen. Verlinke die Quelle.

<!-- /agent-prompt -->

Für eine Reise zwischen zwei Bahnhöfen verwende [`{commuteTool}`]({docs}/actions/{commuteTool}/). Für die Abfahrtstafel eines Bahnhofs genügt [`{departuresTool}`]({docs}/actions/{departuresTool}/).

Verwende öffentliche Haltestellennamen oder Haltestellen-IDs statt privater Adressen oder Koordinaten. [Opendata.ch]({transportPrivacyUrl}) speichert die vollständigen Anfrage-URLs samt Parametern {transportRequestDays} Tage lang. Die abgefragten Haltestellentafeln und Verbindungen veröffentlicht der Dienst {transportPublicationDays} Tage lang, ohne sie den Anfragenden zuzuordnen. Das Zugbeispiel fragt immer dieselben öffentlichen Haltestellen ab: {trainOrigin} und {trainDestination}.

{trainRecording}

Eine Ankunft kurz nach Mitternacht kann auf den nächsten Tag fallen. Achte deshalb auch auf das Datum. Fehlt die Verspätungsangabe, liegt keine Meldung vor. Das heisst nicht, dass der Zug pünktlich ist.
