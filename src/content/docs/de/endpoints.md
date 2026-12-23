---
title: 'MCP-Endpunkte'
description: 'Vergleiche Lite, Full und die schreibgeschützten Profile für Claude und ChatGPT.'
section: Erste Schritte
order: 3
searchTerms: initialize notifications/initialized tools/list {mcpProtocolHeader}
---

Lite und Full nutzen Streamable HTTP (`POST` mit JSON-Antworten) und bieten dieselben {actions} Aktionen. Die Liste der Tools in `tools/list` unterscheidet sich jedoch.

| Adresse     | Lesetools   | Einsatz                                                                |
| ----------- | ----------- | ---------------------------------------------------------------------- |
| `{liteUrl}` | {tools}     | Für alle Clients: zentrale Tools und ein Gateway für weitere Aktionen. |
| `{fullUrl}` | {fullTools} | Für Clients, die Tools bei Bedarf laden, etwa über die Tool-Suche.     |

- **Full**: {actions} Katalogaktionen + {fullUtilities} Hilfswerkzeuge = **{fullTools} Lesetools**.
- **Lite** enthält dieselben Hilfswerkzeuge, listet aber nur die wichtigsten Aktionen als eigene Tools auf. Die übrigen erreichst du über das [Gateway]({docs}/gateway/).

Beide bieten `{findActionsTool}` zum Finden einer Aktion, `{catalogSearchTool}` für die Suche nach Datensätzen und `{datasetRecordsTool}` zum Lesen von Einträgen auf unterstützten Portalen.

**Optionales Feedback.** Beide Endpunkte bieten zusätzlich `{feedbackTool}`, das einen Bericht sendet und nicht schreibgeschützt ist. Die Tabelle zählt nur Lesetools: mit aktivem Feedback liefert `tools/list` {fullToolsWithFeedback} Tools bei Full ({fullTools} Lesetools plus das Feedback-Tool) und {toolsWithFeedback} bei Lite ({tools} Lesetools plus das Feedback-Tool).

**Quellen.** Von den {sources} erfassten Quellen lassen sich {live} direkt abfragen. Die übrigen sind nur im Katalog aufgeführt.

## Lite

Der Agent lädt nur das benötigte Schema und spart so Kontext. Für häufige Fragen gibt es eigene Tools:

{coreTools}

Für die übrigen Aktionen gibt es das [Gateway]({docs}/gateway/).

| Tool             | Aufgabe                                                    |
| ---------------- | ---------------------------------------------------------- |
| `{findTool}`     | Sortiert Datenquellen nach Relevanz.                       |
| `{describeTool}` | Zeigt Bedingungen, Operationen und Parameter einer Quelle. |
| `{queryTool}`    | Führt eine Operation einer aktiven Quelle aus.             |

## Full

Jede Aktion hat ihr eigenes Tool mit eigenem Schema. Lädt der Client die Tools nicht erst bei Bedarf, belegen alle Schemas von Anfang an Kontext. Der Installationsprompt prüft das und wählt den passenden Endpunkt.

## Profile für Connectors und Plugins

`tools/list` zeigt das Angebot des Servers, nicht die vom Verzeichnis freigegebene Version. [Wähle eine Einrichtung]({docs}/install/) und prüfe, welche Tools deine App freigibt.

- **Claude**: `{claudeUrl}` bietet {claudeTools} Lesetools. Nur bei Claude: {claudeOnly}.
- **ChatGPT**: `{chatgptUrl}` bietet {chatgptTools} Lesetools. Nur bei ChatGPT: {chatgptOnly}.

Beide Profile verzichten auf das Gateway, `{findActionsTool}` und Feedback. Für Abfahrten brauchst du die veröffentlichte Haltestellen-ID (`station_id`: `8503000` für Zürich HB), nicht den Namen. Tools im Testbetrieb sind ausgeschlossen.

**Meta Muse**: Der getestete [eigene Connector]({docs}/install/#meta-muse) verwendet Lite nur zum Lesen. Lass das Senden von Feedback deaktiviert.

## Für HTTP-Clients

Wenn du Claude oder einen anderen MCP-Client nutzt, baut er die Verbindung für dich auf. Du kannst deine Frage stellen, ohne die folgenden Nachrichten selbst zu senden. Den Endpunkt im Browser zu öffnen ist kein Verbindungstest: Der Browser sendet ein `GET`, daher ist **405** die erwartete Antwort.

<details class="doc-disclosure">
<summary>

### HTTP-Integration für Fortgeschrittene

</summary>

Für einen eigenen Verbindungstest sende die drei folgenden JSON-Nachrichten der Reihe nach. Jede Nachricht ist ein **separater POST** an `{liteUrl}` mit `Content-Type: application/json` und `Accept: {acceptedMcpMedia}`. Der Server beantwortet Anfragen mit JSON und verwendet weder eine dauerhafte Sitzung noch einen `GET`-Ereignisstrom.

1. **Protokollversion aushandeln.** `initialize` liefert `result.protocolVersion`. Unterstützte Versionen: {supportedProtocols}. Wird die angefragte Version nicht unterstützt, schlägt der Server `{preferredProtocol}` vor. Fahre nur fort, wenn dein Client die zurückgegebene Version unterstützt.

   {initializeRequest}

2. **Bereitschaft des Clients bestätigen.** Setze ab dem zweiten POST `{mcpProtocolHeader}` auf die zurückgegebene Version. `notifications/initialized` hat keine `id`; die Antwort ist HTTP 202 ohne Inhalt.

   {initializedNotification}

3. **Tools auflisten.** `tools/list` liefert in `result.tools` die Tools des gewählten Endpunkts, ohne eines davon aufzurufen.

   {listToolsRequest}

</details>
