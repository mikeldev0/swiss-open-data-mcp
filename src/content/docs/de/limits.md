---
title: 'Grenzen und Fehler'
description: 'Welche Grenzen den Dienst schützen und was der Agent bei einem Fehler erhält.'
searchTerms: HTTP 200 400 403 405 413 429 503 Retry-After
section: Grundlagen
order: 6
---

## Grenzen

| Grenze                     | Wert                                                                        |
| -------------------------- | --------------------------------------------------------------------------- |
| Anfragen pro IP            | {rateLimit} pro Minute, danach `429` mit `Retry-After: {retryAfterSeconds}` |
| Anfrageinhalt              | {requestKiB} KiB, danach `413`                                              |
| Wartezeit auf den Anbieter | {providerSeconds} s (STAT-TAB-Tabellenabfragen: {tableQuerySeconds} s)      |
| Antwort des Anbieters      | {providerMB} MB (Dateien zu eidgenössischen Abstimmungen: {voteFileMB} MB)  |
| Ergebnisgrösse             | {resultChars} Zeichen                                                       |

Die Wartezeit gilt pro Anfrage an den Anbieter, nicht für den gesamten Tool-Aufruf. Bei vorübergehenden Fehlern kann die Verbindungssuche wiederholt werden, die Preisanfrage selbst jedoch nicht.

Der Parameter `limit` einer Aktion bestimmt, wie viele Einträge sie liefern kann.

- Ist `total_matching_records` oder `total_count` gleich `null`, liefert die Quelle keine verlässliche Gesamtzahl: Bietet die Aktion `offset`, blättere weiter, bis weniger Zeilen als `limit` zurückkommen.

## HTTP-Fehler

| Status | Grund                                                                                     |
| ------ | ----------------------------------------------------------------------------------------- |
| `400`  | Ungültige Anfrage, etwa ein Stapel von JSON-RPC-Nachrichten.                              |
| `403`  | Der Header `Origin` verweist auf eine andere Website.                                     |
| `405`  | Die Methode ist nicht `POST`.                                                             |
| `413`  | Der Anfrageinhalt ist zu gross.                                                           |
| `429`  | Zu viele Anfragen von deiner IP. Warte eine Minute.                                       |
| `503`  | Die Ratenbegrenzung des MCP-Servers ist nicht verfügbar; das Tool wurde nicht ausgeführt. |

## Tool-Fehler

HTTP 200 bedeutet, dass der MCP-Server die Anfrage beantwortet hat, nicht dass das Tool die Daten abrufen konnte. Wird die Anfrage auf HTTP-Ebene abgelehnt, etwa mit 429 bei zu vielen Anfragen, wird das Tool gar nicht ausgeführt.

In der JSON-RPC-Antwort zeigt das Feld `error` auf oberster Ebene einen Protokollfehler an. Enthält die Antwort stattdessen ein `result`, bedeutet `result.isError: true`, dass das Tool fehlgeschlagen ist. Antwortet beispielsweise der Datenanbieter mit HTTP 503, kann der MCP-Server trotzdem HTTP 200 mit einem Tool-Fehler zurückgeben. Der Status 503 stammt vom Anbieter, nicht vom MCP-Server.

Beispiele für Tool-Fehler:

- Passen die Argumente nicht zum Schema, korrigiere sie gemäss der Meldung und versuche es erneut.
- `Provider HTTP <status>`: Der Anbieter hat einen Fehler gemeldet.
- `Result too large; lower the limit`: Das Ergebnis ist zu gross.
- `The upstream data could not be retrieved. Retry later or visit the source directly.`: weitere Fehler wie eine Zeitüberschreitung.

Der Server ersetzt fehlende Antworten nie durch erfundene Daten.
