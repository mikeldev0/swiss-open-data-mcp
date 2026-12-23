---
title: 'Grenzen und Fehler'
description: 'Welche Grenzen den Dienst schützen und was der Agent bei einem Fehler erhält.'
searchTerms: HTTP 200 400 403 405 413 429 503 Retry-After
section: Grundlagen
order: 6
---

## Grenzen

| Grenze                                 | Wert                                                                       |
| -------------------------------------- | -------------------------------------------------------------------------- |
| Konfigurierte Anfragen pro IP          | {rateLimit} pro {rateLimitPeriod} s                                        |
| Anfrageinhalt                          | {requestKiB} KiB, danach `413`                                             |
| Wartezeit auf den Anbieter             | {providerSeconds} s (STAT-TAB-Tabellenabfragen: {tableQuerySeconds} s)     |
| Antwort des Anbieters                  | {providerMB} MB (Dateien zu eidgenössischen Abstimmungen: {voteFileMB} MB) |
| Serialisiertes strukturiertes Ergebnis | {resultChars} UTF-16-Codeeinheiten                                         |

Die öffentlichen MCP-Profile teilen sich dieses Kontingent. Greifen mehrere Clients über dieselbe IP-Adresse zu, zählen ihre Anfragen zusammen. [Cloudflare](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) wendet den Grenzwert an jedem Standort näherungsweise an. Es gibt keine exakte weltweite Quote pro Person. Bei HTTP 429 warte so lange, wie es der Antwortheader `Retry-After` angibt (derzeit {retryAfterSeconds} Sekunden).

Die Wartezeit gilt pro Anfrage an den Anbieter, nicht für den gesamten Tool-Aufruf. Bei vorübergehenden Fehlern kann die Verbindungssuche wiederholt werden, die Preisanfrage selbst jedoch nicht.

Für die Ergebnisgrösse zählt JavaScript die Länge von `JSON.stringify(structuredContent)`, nicht die per HTTP übertragenen Bytes. Die JSON-RPC-Hülle und die Textkopie benötigen zusätzlich Platz.

## Ergebnisse seitenweise abrufen

Prüfe das Eingabeschema der gewählten Aktion. Manche Aktionen akzeptieren weder `limit` noch `offset`, andere nur `limit`. Die zulässigen Wertebereiche unterscheiden sich. Steht bei `total_matching_records` oder `total_count` der Wert `null`, liefert die Quelle keine verlässliche Gesamtzahl.

Beispiel: [`{wikiTool}`]({docs}/actions/{wikiTool}/) erlaubt `limit` von {wikiLimitMin} bis {wikiLimitMax} und `offset` von {wikiOffsetMin} bis {wikiOffsetMax}. Beginne bei Offset {wikiOffsetMin}. Höre auf, sobald eine Seite weniger Einträge enthält als angefordert. Addiere andernfalls `limit` zum aktuellen Offset. Rufe die nächste Seite nur ab, wenn der neue Offset noch im erlaubten Bereich liegt. Ist an der Grenze die letzte Seite voll und die Gesamtzahl unbekannt, bezeichne die Liste nicht als vollständig.

## HTTP-Fehler

| Status | Grund                                                                                     |
| ------ | ----------------------------------------------------------------------------------------- |
| `400`  | Ungültige Anfrage, etwa ein Stapel von JSON-RPC-Nachrichten.                              |
| `403`  | Der Header `Origin` verweist auf eine andere Website.                                     |
| `405`  | Die Methode ist nicht `POST`.                                                             |
| `413`  | Der Anfrageinhalt ist zu gross.                                                           |
| `429`  | Zu viele Anfragen von deiner IP. Beachte `Retry-After`.                                   |
| `503`  | Die Ratenbegrenzung des MCP-Servers ist nicht verfügbar; das Tool wurde nicht ausgeführt. |

## Tool-Fehler

HTTP 200 bedeutet, dass der MCP-Server die Anfrage beantwortet hat, nicht dass das Tool die Daten abrufen konnte. Wird die Anfrage auf HTTP-Ebene abgelehnt, etwa mit 429 bei zu vielen Anfragen, wird das Tool gar nicht ausgeführt.

In der JSON-RPC-Antwort zeigt das Feld `error` auf oberster Ebene einen Protokollfehler an. Enthält die Antwort stattdessen ein `result`, bedeutet `result.isError: true`, dass das Tool fehlgeschlagen ist. Antwortet beispielsweise der Datenanbieter mit HTTP 503, kann der MCP-Server trotzdem HTTP 200 mit einem Tool-Fehler zurückgeben. Der Status 503 stammt vom Anbieter, nicht vom MCP-Server.

Beispiele für Tool-Fehler:

- Passen die Argumente nicht zum Schema, korrigiere sie gemäss der Meldung und versuche es erneut.
- `{providerErrorExample}`: Der Anbieter hat einen Fehler gemeldet.
- `{resultTooLargeMessage}`: Das Ergebnis ist zu gross.
- `{upstreamUnavailableMessage}`: weitere Fehler wie eine Zeitüberschreitung.

Der Server ersetzt fehlende Antworten nie durch erfundene Daten.
