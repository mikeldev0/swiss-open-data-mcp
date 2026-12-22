---
title: 'Aktualität und Quellenangaben'
description: 'Wie du den Zeitpunkt einer Messung erkennst und ihre Quelle nennst.'
section: Grundlagen
order: 5
---

Datenaktionen liefern die Daten zusammen mit ihrer Quelle, wie in diesem Beispiel. Suchwerkzeuge beschreiben den Katalog und liefern nicht unbedingt dieselben Felder.

{envelope}

## Aktualität

| Kennzeichnung | Bedeutung                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------ |
| `live`        | Datenquelle für aktuelle Verhältnisse; einzelne Meldungen können älter sein.                           |
| `published`   | Veröffentlichter Wert oder letzte verfügbare Meldung, wenn eine Echtzeitquelle veraltete Daten meldet. |
| `estimated`   | Berechnung oder Schätzung, etwa die Zeit des Sonnenaufgangs oder ein Fahrpreis.                        |

Massgeblich ist die Zeit der Beobachtung, nicht die Zeit der Abfrage. Bei zwischengespeicherten Daten gibt `fetched_at` an, wann der Server sie abgerufen hat. Fehlt die Beobachtungszeit, ist das Alter unbekannt. Beachte `stale_reason`, falls vorhanden; je nach Quelle gelten andere Fristen.

{observationGuide}

### Parkhäuser in Zürich: fiktives Beispiel, keine Live-Daten

Angenommen, du fragst um 10:00 UTC ab. Parkhaus A meldete um 09:55 Uhr 8 freie Plätze (`published_utc`, `stale: false`); die letzte Meldung von Parkhaus B stammt von 05:00 Uhr und nennt 2 Plätze (`stale: true`). Sage: «A meldete um 09:55 Uhr 8 Plätze; wie viele in B jetzt frei sind, ist unbekannt.» Auch bei `live` kann die angezeigte Seite nur ältere Einträge enthalten: Die aktuelle Meldung kann an anderer Stelle im Feed stehen.

## Abdeckung

Lokale Quellen gelten nur für ihr Gebiet, etwa Basel-Stadt oder die Stadt Zürich. Stelle ihre Daten nicht als schweizweit gültig dar.

Das offizielle Datenportal des Kantons Basel-Stadt [stellt Swiss Open Data MCP vor](https://data.bs.ch/explore/assets/swiss-open-data-mcp/) und zeigt, wie das Projekt den Datensatz zu öffentlichen Toiletten nutzt. Das Projekt ist vom Kanton unabhängig.

Open Data Zürich führt Swiss Open Data MCP auf seiner [Seite zu MCP-Servern für den OGD-Katalog der Stadt](https://www.stadt-zuerich.ch/de/politik-und-verwaltung/statistik-und-daten/open-government-data/anwendungen/anwendungen-2026/ckan-mcp-server.html) auf. Das Projekt ist von der Stadt unabhängig.

## Quellen zitieren

Nenne bei jeder Antwort `source` und die Aktualität der Daten. Es gelten Lizenz und Bedingungen des Anbieters. Prüfe Abfahrten vor der Reise direkt an der Quelle.

Falls vorhanden, gib `attribution` unverändert wieder.
