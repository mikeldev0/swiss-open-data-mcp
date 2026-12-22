---
title: 'Einführung'
description: 'Ein kostenloser MCP-Server für öffentliche Schweizer Daten. Finde passende Aktionen und frage ihre Anbieter ab. Feedback ist freiwillig.'
section: Erste Schritte
order: 1
---

Swiss Open Data MCP ist ein Server für das [Model Context Protocol](https://modelcontextprotocol.io). Einmal verbunden, kann dein Agent Fahrpläne, Orte, Wetter, Flussdaten, SNB-Statistiken, Bundesrecht und offene Datenkataloge abfragen. Du brauchst weder ein Konto noch einen API-Schlüssel.

## Überblick

- **{actions} Aktionen**, jeweils mit dem öffentlichen Datenanbieter getestet. Siehe [alle Aktionen]({docs}/actions/).
- **Lite und Full** nutzen denselben Katalog: `{liteUrl}` bietet {tools} Lesetools, `{fullUrl}` bietet {fullTools}. [Welcher passt zu dir?]({docs}/endpoints/)
- **Ergebnisse belegen.** Nutze bei Anbieterdaten die mitgelieferten Angaben zu Quelle, Abdeckung und Aktualität. Eine Katalogkarte beschreibt eine verfügbare Aktion oder Quelle, keinen Messwert. Mehr zu [Aktualität und Quellenangaben]({docs}/freshness/).

## Schnellstart

Füge den Server mit dem MCP-Befehl deines Agenten hinzu. Für Claude Code:

{quickStart}

Frage zum Beispiel: «Welche Züge fahren in den nächsten Minuten ab Zürich HB?» Die [Installationsanleitung]({docs}/install/) erklärt die anderen Agenten.

## Für Agenten

Ersetze den letzten Schrägstrich einer Seite durch `.md`, um die Markdown-Version zu erhalten, etwa [{docs}/actions/swiss_departures.md]({docs}/actions/swiss_departures.md). [/llms.txt](/llms.txt) enthält den englischen Kurzindex, [{llmsFull}]({llmsFull}) alle Seiten auf Deutsch.
