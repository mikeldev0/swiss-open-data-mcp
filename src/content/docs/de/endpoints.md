---
title: 'Lite und Full'
description: 'Zwei Adressen, ein Katalog. Lite bietet eine kurze Tool-Liste, Full ein eigenes Tool für jede Aktion.'
section: Erste Schritte
order: 3
---

Beide Endpunkte nutzen Streamable HTTP (`POST` mit JSON-Antworten) und bieten dieselben {actions} Aktionen. Die Liste der Tools in `tools/list` unterscheidet sich jedoch.

| Adresse     | Lesetools   | Einsatz                                                                |
| ----------- | ----------- | ---------------------------------------------------------------------- |
| `{liteUrl}` | {tools}     | Für alle Clients: zentrale Tools und ein Gateway für weitere Aktionen. |
| `{fullUrl}` | {fullTools} | Für Clients, die Tools bei Bedarf laden, etwa über die Tool-Suche.     |

- **Full**: {actions} Katalogaktionen + {fullUtilities} Hilfswerkzeuge = **{fullTools} Lesetools**.
- **Lite** enthält dieselben Hilfswerkzeuge, listet aber nur die wichtigsten Aktionen als eigene Tools auf. Die übrigen erreichst du über das [Gateway]({docs}/gateway/).

Beide bieten `swiss_find_actions` zum Finden einer Aktion, `swiss_catalog_search` für die Suche nach Datensätzen und `swiss_open_dataset_records` zum Lesen von Einträgen auf unterstützten Portalen.

**Optionales Feedback.** `swiss_send_feedback` ergänzt jede Liste um ein Tool: {toolsWithFeedback} bei Lite und {fullToolsWithFeedback} bei Full. Es sendet einen Bericht und zählt daher weder als Katalogaktion noch als Lesetool.

**Quellen.** Von den {sources} erfassten Quellen lassen sich {live} direkt abfragen. Die übrigen sind nur im Katalog aufgeführt.

## Lite

Der Agent lädt nur das benötigte Schema und spart so Kontext. Für häufige Fragen gibt es eigene Tools:

{coreTools}

Für die übrigen Aktionen gibt es das [Gateway]({docs}/gateway/).

| Tool                    | Aufgabe                                                    |
| ----------------------- | ---------------------------------------------------------- |
| `swiss_find_sources`    | Sortiert Datenquellen nach Relevanz.                       |
| `swiss_describe_source` | Zeigt Bedingungen, Operationen und Parameter einer Quelle. |
| `swiss_query_source`    | Führt eine Operation einer aktiven Quelle aus.             |

## Full

Jede Aktion hat ihr eigenes Tool mit eigenem Schema. Lädt der Client die Tools nicht erst bei Bedarf, belegen alle Schemas von Anfang an Kontext. Der Installationsprompt prüft das und wählt den passenden Endpunkt.
