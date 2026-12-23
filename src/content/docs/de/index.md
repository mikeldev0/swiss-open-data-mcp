---
title: 'Einführung'
description: 'Ein kostenloser MCP-Server für öffentliche Schweizer Daten. Finde passende Aktionen und frage ihre Anbieter ab. Feedback ist freiwillig.'
section: Erste Schritte
order: 1
---

{siteName} ist ein Server für das [Model Context Protocol](https://modelcontextprotocol.io). Einmal verbunden, kann dein Agent Fahrpläne, Orte, Wetter, Flussdaten, SNB-Statistiken, Bundesrecht und offene Datenkataloge abfragen. Du brauchst weder ein Konto noch einen API-Schlüssel.

## Überblick

- **{actions} Aktionen**, jeweils mit dem öffentlichen Datenanbieter getestet. Siehe [alle Aktionen]({docs}/actions/).
- **Lite und Full** nutzen denselben Katalog: `{liteUrl}` bietet {tools} Lesetools, `{fullUrl}` bietet {fullTools}. [Welcher passt zu dir?]({docs}/endpoints/)
- **Ergebnisse belegen.** Nutze bei Anbieterdaten die mitgelieferten Angaben zu Quelle, Abdeckung und Aktualität. Eine Katalogkarte beschreibt eine verfügbare Aktion oder Quelle, keinen Messwert. Mehr zu [Aktualität und Quellenangaben]({docs}/freshness/).

## Schnellstart

- **Chat-App:** Öffne die Anleitung für [Claude]({docs}/install/#claude), [ChatGPT]({docs}/install/#chatgpt) oder [Meta Muse]({docs}/install/#meta-muse). Du brauchst kein Terminal.
- **Coding-Agent:** Folge der Terminal-Anleitung für [Claude Code]({docs}/install/#claude-code) oder [Codex]({docs}/install/#codex). Weitere Clients findest du in der [Installationsanleitung]({docs}/install/).

Sobald die Verbindung steht, frage zum Beispiel:

<!-- agent-prompt -->

> Welche Züge fahren in den nächsten Minuten ab Zürich HB?

<!-- /agent-prompt -->

## Für Agenten

Ersetze den letzten Schrägstrich einer Seitenadresse durch `.md`, um die Seite als Markdown zu lesen. Ein Beispiel ist die [Abfahrtsreferenz im Markdown-Format]({docs}/actions/{departuresTool}.md). Der [Index für Agenten](/llms.txt) ist auf Englisch. Die [vollständige Dokumentation auf Deutsch]({llmsFull}) steht in einer Datei.
