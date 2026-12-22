---
title: 'MCP-Endpunkte'
description: 'Vergleiche Lite, Full und die schreibgeschützten Profile für Claude und ChatGPT.'
section: Erste Schritte
order: 3
---

Lite und Full nutzen Streamable HTTP (`POST` mit JSON-Antworten) und bieten dieselben {actions} Aktionen. Die Liste der Tools in `tools/list` unterscheidet sich jedoch.

| Adresse     | Lesetools   | Einsatz                                                                |
| ----------- | ----------- | ---------------------------------------------------------------------- |
| `{liteUrl}` | {tools}     | Für alle Clients: zentrale Tools und ein Gateway für weitere Aktionen. |
| `{fullUrl}` | {fullTools} | Für Clients, die Tools bei Bedarf laden, etwa über die Tool-Suche.     |

- **Full**: {actions} Katalogaktionen + {fullUtilities} Hilfswerkzeuge = **{fullTools} Lesetools**.
- **Lite** enthält dieselben Hilfswerkzeuge, listet aber nur die wichtigsten Aktionen als eigene Tools auf. Die übrigen erreichst du über das [Gateway]({docs}/gateway/).

Beide bieten `swiss_find_actions` zum Finden einer Aktion, `swiss_catalog_search` für die Suche nach Datensätzen und `swiss_open_dataset_records` zum Lesen von Einträgen auf unterstützten Portalen.

**Optionales Feedback.** Beide Endpunkte bieten zusätzlich `swiss_send_feedback`, das einen Bericht sendet und nicht schreibgeschützt ist. Die Tabelle zählt nur Lesetools: mit aktivem Feedback liefert `tools/list` {fullToolsWithFeedback} Tools bei Full ({fullTools} Lesetools plus das Feedback-Tool) und {toolsWithFeedback} bei Lite ({tools} Lesetools plus das Feedback-Tool).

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

## Profile für Connectors und Plugins

`tools/list` zeigt das Angebot des Servers, nicht die vom Verzeichnis freigegebene Version. [Wähle eine Einrichtung]({docs}/install/) und prüfe, welche Tools deine App freigibt.

- **Claude**: `{claudeUrl}` bietet {claudeTools} Lesetools.
- **ChatGPT**: `{chatgptUrl}` bietet {chatgptTools} Lesetools. Anders als bei Claude fehlt `swiss_zurich_toilets`.

Beide Profile verzichten auf das Gateway, `swiss_find_actions` und Feedback. Für Abfahrten brauchst du die veröffentlichte Haltestellen-ID (`station_id`: `8503000` für Zürich HB), nicht den Namen. Tools im Testbetrieb sind ausgeschlossen.

**Meta Muse**: Der getestete [eigene Connector]({docs}/install/#meta-muse) verwendet Lite nur zum Lesen. Lass das Senden von Feedback deaktiviert.

## Für HTTP-Clients

Beim Öffnen eines Endpunkts im Browser wird `GET` gesendet. **405** ist hier normal und kein Ausfall: Die vier Endpunkte akzeptieren MCP-Nachrichten über `POST`, beantworten Anfragen mit JSON und verwenden weder dauerhafte Sitzungen noch einen `GET`-Ereignisstrom. Chat-Apps und MCP-SDKs übernehmen den Verbindungsaufbau.

Für einen reinen Lesetest sende jede der folgenden Zeilen als **separaten POST** an `{liteUrl}`, mit `Content-Type: application/json` und `Accept: {acceptedMcpMedia}`:

{handshakeMessages}

1. `initialize` liefert `result.protocolVersion`. Unterstützte Versionen: {supportedProtocols}. Wird die angefragte Version nicht unterstützt, schlägt der Server `{preferredProtocol}` vor. Fahre nur fort, wenn dein Client die zurückgegebene Version unterstützt.
2. Setze ab dem zweiten POST `MCP-Protocol-Version` auf die zurückgegebene Version. `notifications/initialized` hat keine `id`; die Antwort ist HTTP 202 ohne Inhalt.
3. `tools/list` liefert in `result.tools` die Tools des gewählten Endpunkts, ohne eines davon aufzurufen.
