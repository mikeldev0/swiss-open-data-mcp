---
title: Datenschutz und Nutzungsbedingungen
description: 'Welche Daten der Dienst verarbeitet, was die privaten Metriken enthalten und wie öffentliche Daten genutzt werden können.'
searchTerms: Cookies Telemetrie Analyse Tracking
section: Grundlagen
order: 6.5
---

Swiss Open Data MCP ist ein unabhängiger, lesender Zugang zu öffentlichen Schweizer Daten, betrieben von Mikel Echeverria. Es ist kein Behördendienst und verlangt kein Konto. Verwende öffentliche Orte und Organisationen für Abfragen, keine privaten Adressen, personenbezogenen Daten oder Geheimnisse.

## Private technische Metriken

Die vier öffentlichen MCP-Endpunkte Lite, Full, Claude und OpenAI erfassen nur die technischen Ereignisse, die zur Fehlerdiagnose, Latenzmessung und Berechnung von Fehlerraten nötig sind. Websitebesuche und Anfragen an den isolierten Muse-Review-Worker werden damit nicht erfasst. Ein Live-Beispiel auf der Website oder eine persönliche Muse-Verbindung zählt weiterhin als Aufruf, wenn ein öffentlicher MCP-Endpunkt verwendet wird. Cloudflares eigene Netzwerk- und Zonenstatistiken sind von diesen Anwendungsmetriken getrennt. Die Website installiert kein Analyseskript und verwendet keine Cookies zum Zählen von Besuchen. Je nach Tarif kann Cloudflare dem Betreiber aggregierte Verkehrsstatistiken anzeigen; diese zählen keine einzelnen Personen.

Eine Metrik kann ausschliesslich Folgendes enthalten:

- Den Namen des registrierten Tools und, wenn eine registrierte Quellenaktion ermittelt wird, die vom Server definierte Katalogkennung der Quelle.
- MCP-Profil, Ereignisart (Tool oder abgewiesene HTTP-Anfrage), Ergebnisstatus und vordefinierte Fehlerkategorie.
- Dauer in Millisekunden, HTTP-Status des Endpunkts und gegebenenfalls HTTP-Status des Datenanbieters.

Cloudflare fügt einen Zeitstempel hinzu. Diese Metriken enthalten **keine** Anfrageargumente, Suchtexte, Koordinaten, URLs, Ergebnisinhalte, IP-Adressen, Header, Nutzer- oder Anfragekennungen, Absichtslabels, Fehlertexte oder Stacktraces.

Nur Personen mit berechtigtem Analysezugriff auf das Cloudflare-Konto können den nicht öffentlichen Datensatz einsehen. [Cloudflare Workers Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/) speichert die Ereignisse drei Monate und kann Stichproben ziehen. Der Datensatz dient der Fehlerdiagnose und Verbesserung der Zuverlässigkeit, nicht der Rekonstruktion individueller Nutzeraktivitäten.

## Anfragen und Datenanbieter

Der Dienst speichert keinen Abfrageverlauf und protokolliert keine Abfrageinhalte. Cloudflare verarbeitet Verbindungsmetadaten, darunter die Verbindungs-IP zum Schutz vor Missbrauch. Jeder Anbieter erhält nur die für seine Abfrage nötigen Daten. Dein MCP-Client, Cloudflare und Datenanbieter können Informationen gemäss eigenen Richtlinien separat verarbeiten oder speichern; die Einschränkungen unserer technischen Metriken ändern daran nichts.

Beispielsweise speichert [Opendata.ch](https://transport.opendata.ch/privacy.html) vollständige Anfrage-URLs samt Parametern 30 Tage und veröffentlicht abgefragte Haltestellentafeln und Verbindungen 35 Tage lang ohne Zuordnung zu Anfragenden. Verwende öffentliche Haltestellen und vermeide sensible Reiseanfragen.

Bei Lite und Full sendet das separate, optionale Tool `swiss_send_feedback` nur mit ausdrücklicher Zustimmung der Nutzerin oder des Nutzers einen Bericht an Braintrust; der Betreiber kann eine Benachrichtigung per E-Mail erhalten. Normale gehostete Abfragen senden keine Braintrust-Traces. Claude und OpenAI bieten kein Feedback-Tool an.

## Nutzungsbedingungen

Beachte die Quellenangaben und Nutzungsbedingungen der Originalanbieter. Die [MIT-Softwarelizenz](https://github.com/mikeldev0/swiss-open-data-mcp/blob/main/LICENSE) lizenziert keine Daten Dritter. Der Dienst begrenzt die Anfragerate; Ergebnisse können verspätet, unvollständig oder nicht verfügbar sein. Prüfe Zeitstempel und konsultiere die Originalanbieter für verbindliche Auskünfte und offizielle Warnungen. Siehe [Aktualität und Quellenangaben](/de/docs/freshness/) und [Grenzwerte und Fehler](/de/docs/limits/).

Die bestehenden Connector-Dokumente beschreiben ihren jeweiligen Geltungsbereich:

- [Datenschutzerklärung für Claude](/claude-privacy.txt)
- [Datenschutzerklärung für OpenAI](/plugin-privacy.txt) und [Nutzungsbedingungen](/plugin-terms.txt)
- [Datenschutzerklärung für die isolierte Muse-Review](/muse-privacy.txt) und [Nutzungsbedingungen](/muse-terms.txt)

Bei Fragen zum Dienst wende dich über [GitHub](https://github.com/mikeldev0/swiss-open-data-mcp/issues) an den Betreiber. Issues sind öffentlich; gib keine privaten Informationen an.
