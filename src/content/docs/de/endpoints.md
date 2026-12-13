---
title: 'Lite und Full'
description: 'Zwei Adressen, ein Katalog. Lite bietet eine kurze Tool-Liste, Full ein eigenes Tool für jede Aktion.'
section: Erste Schritte
order: 3
---

Beide nutzen Streamable HTTP (`POST` mit JSON-Antworten) und bieten dieselben {actions} Aktionen. Nur die Ausgabe von `tools/list` unterscheidet sich.

| Adresse     | Tools       | Einsatz                                                                |
| ----------- | ----------- | ---------------------------------------------------------------------- |
| `{liteUrl}` | {tools}     | Für alle Clients: zentrale Tools und ein Gateway für weitere Aktionen. |
| `{fullUrl}` | {fullTools} | Für Clients, die Tools bei Bedarf laden, etwa über die Tool-Suche.     |

Die Tabelle zählt nur Lesetools. Ist `swiss_send_feedback` aktiviert, liefert `tools/list` bei Lite {toolsWithFeedback} und bei Full {fullToolsWithFeedback} Tools.

Von den {sources} erfassten Quellen lassen sich {live} direkt abfragen. Die übrigen sind nur im Katalog aufgeführt.

## Lite

Der Agent lädt nur das benötigte Schema und spart so Kontext. Für häufige Fragen gibt es eigene Tools:

{coreTools}

Für die übrigen Aktionen gibt es das [Gateway]({docs}/gateway/).

| Tool                    | Aufgabe                                                    |
| ----------------------- | ---------------------------------------------------------- |
| `swiss_find_actions`    | Findet passende Aktionen für eine Frage.                   |
| `swiss_find_sources`    | Sortiert Datenquellen nach Relevanz.                       |
| `swiss_describe_source` | Zeigt Bedingungen, Operationen und Parameter einer Quelle. |
| `swiss_query_source`    | Führt eine Operation einer aktiven Quelle aus.             |

## Full

Jede Aktion hat ihr eigenes Tool mit eigenem Schema. Lädt der Client die Tools nicht erst bei Bedarf, belegen alle Schemas von Anfang an Kontext. Der Installationsprompt prüft das und wählt den passenden Endpunkt.
