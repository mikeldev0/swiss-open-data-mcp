---
title: 'Grenzen und Fehler'
description: 'Welche Grenzen den Dienst schützen und was der Agent bei einem Fehler erhält.'
section: Grundlagen
order: 6
---

## Grenzen

| Grenze                     | Wert                                                       |
| -------------------------- | ---------------------------------------------------------- |
| Anfragen pro IP            | {rateLimit} pro Minute, danach `429` mit `Retry-After: 60` |
| Anfrageinhalt              | {requestKiB} KiB, danach `413`                             |
| Wartezeit auf den Anbieter | {providerSeconds} s                                        |
| Antwort des Anbieters      | {providerMB} MB                                            |
| Ergebnisgrösse             | {resultChars} Zeichen                                      |

Der Parameter `limit` einer Aktion bestimmt, wie viele Einträge sie liefern kann.

## HTTP-Fehler

| Status | Grund                                                 |
| ------ | ----------------------------------------------------- |
| `403`  | Der Header `Origin` verweist auf eine andere Website. |
| `405`  | Die Methode ist nicht `POST`.                         |
| `413`  | Der Anfrageinhalt ist zu gross.                       |
| `429`  | Zu viele Anfragen von deiner IP. Warte eine Minute.   |

## Tool-Fehler

Ein fehlgeschlagener Aufruf liefert `isError: true` und eine Meldung:

- Passen die Argumente nicht zum Schema, korrigiere sie gemäss der Meldung und versuche es erneut.
- `Provider HTTP <status>`: Der Anbieter hat einen Fehler gemeldet.
- `Result too large; lower the limit`: Das Ergebnis ist zu gross.
- `The upstream data could not be retrieved. Retry later or visit the source directly.`: weitere Fehler wie eine Zeitüberschreitung.

Der Server ersetzt fehlende Antworten nie durch erfundene Daten.
