---
title: Datenschutz und Nutzungsbedingungen
description: 'Welche Daten der Dienst verarbeitet, was die privaten Metriken enthalten und wie öffentliche Daten genutzt werden können.'
searchTerms: Cookies Telemetrie Analyse Tracking
section: Grundlagen
order: 6.5
---

Swiss Open Data MCP ist ein unabhängiger Dienst für Abfragen öffentlicher Schweizer Daten, betrieben von Mikel Echeverria. Es ist kein Behördendienst und verlangt kein Konto. Verwende öffentliche Orte und Organisationen für Abfragen, keine privaten Adressen, personenbezogenen Daten oder Geheimnisse.

## Anfragen und Datenanbieter

Abfragen sind schreibgeschützt. Bei einer Fahrplanabfrage erhält der Verkehrsdatenanbieter zum Beispiel den Namen der gewünschten Haltestelle; der Fahrplan wird nicht verändert.

Der Dienst speichert keinen Abfrageverlauf und protokolliert keine Abfrageinhalte. Cloudflare verarbeitet Verbindungsmetadaten, darunter die Verbindungs-IP zum Schutz vor Missbrauch. Jeder Anbieter erhält nur die für seine Abfrage nötigen Daten. Dein MCP-Client, Cloudflare und Datenanbieter können Informationen gemäss eigenen Richtlinien separat verarbeiten oder speichern; die Einschränkungen unserer technischen Metriken ändern daran nichts.

Beispielsweise speichert [Opendata.ch](https://transport.opendata.ch/privacy.html) vollständige Anfrage-URLs samt Parametern 30 Tage und veröffentlicht abgefragte Haltestellentafeln und Verbindungen 35 Tage lang ohne Zuordnung zu Anfragenden. Verwende öffentliche Haltestellen und vermeide sensible Reiseanfragen.

## Private technische Metriken

Die vier öffentlichen MCP-Endpunkte Lite, Full, Claude und OpenAI erfassen nur die technischen Ereignisse, die zur Fehlerdiagnose, Latenzmessung und Berechnung von Fehlerraten nötig sind. Websitebesuche und Anfragen an den isolierten Muse-Review-Worker werden damit nicht erfasst. Ein Live-Beispiel auf der Website oder eine persönliche Muse-Verbindung zählt weiterhin als Aufruf, wenn ein öffentlicher MCP-Endpunkt verwendet wird.

Eine Metrik kann ausschliesslich Folgendes enthalten:

- Den Namen des registrierten Tools und, wenn eine registrierte Quellenaktion ermittelt wird, die vom Server definierte Katalogkennung der Quelle.
- MCP-Profil, Ereignisart (Tool oder abgewiesene HTTP-Anfrage), Ergebnisstatus und vordefinierte Fehlerkategorie.
- Dauer in Millisekunden, HTTP-Status des Endpunkts und gegebenenfalls HTTP-Status des Datenanbieters.

Cloudflare fügt einen Zeitstempel hinzu. Diese Metriken enthalten **keine** Anfrageargumente, Suchtexte, Koordinaten, URLs, Ergebnisinhalte, IP-Adressen, Header, Nutzer- oder Anfragekennungen, Absichtslabels, Fehlertexte oder Stacktraces.

Nur Personen mit berechtigtem Analysezugriff auf das Cloudflare-Konto können den nicht öffentlichen Datensatz einsehen. [Cloudflare Workers Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/) speichert die Ereignisse drei Monate und kann Stichproben ziehen. Der Datensatz dient der Fehlerdiagnose und Verbesserung der Zuverlässigkeit, nicht der Rekonstruktion individueller Nutzeraktivitäten.

## Freiwilliges Feedback

Wenn das Tool auf Lite oder Full angeboten wird, schreibt `swiss_send_feedback` einen Bericht in Braintrust. Dein Client muss vor dem Senden deine ausdrückliche Zustimmung einholen und darf den Aufruf nicht automatisch wiederholen: Sonst kann ein zweiter Bericht entstehen. Claude und OpenAI bieten das Tool nicht an. Gewöhnliche Abfragen beim gehosteten Dienst senden keine Traces an Braintrust.

Der Bericht nennt das Tool und eine vorgegebene Problemkategorie. Optional sind ein Symptom oder ein Zweck aus einer festen Liste möglich, aber kein Freitext, kein Gesprächsverlauf und keine persönliche E-Mail-Adresse. Der Server erzeugt eine Berichts-ID. Sind Benachrichtigungen aktiviert, kann der Betreiber die Kategorien, den Zeitpunkt und die ID per E-Mail erhalten.

## Einstellungen der Website

Dein Browser merkt sich auf diesem Gerät das Design, die Sprache und welche neuen Tools du schon gesehen hast. Diese Einstellungen dienen nicht zur Identifizierung von Besuchern.

Cloudflares eigene Netzwerk- und Zonenstatistiken sind von diesen Anwendungsmetriken getrennt. Die Website installiert kein Analyseskript und verwendet keine Cookies zum Zählen von Besuchen. Je nach Tarif kann Cloudflare dem Betreiber aggregierte Verkehrsstatistiken anzeigen; diese zählen keine einzelnen Personen.

## Nutzungsbedingungen

Beachte die Quellenangaben und Nutzungsbedingungen der Originalanbieter. Die [MIT-Softwarelizenz](https://github.com/mikeldev0/swiss-open-data-mcp/blob/main/LICENSE) lizenziert keine Daten Dritter. Der Dienst begrenzt die Anfragerate; Ergebnisse können verspätet, unvollständig oder nicht verfügbar sein. Prüfe Zeitstempel und konsultiere die Originalanbieter für verbindliche Auskünfte und offizielle Warnungen. Siehe [Aktualität und Quellenangaben](/de/docs/freshness/) und [Grenzwerte und Fehler](/de/docs/limits/).

Die bestehenden Connector-Dokumente beschreiben ihren jeweiligen Geltungsbereich:

- [Datenschutzerklärung für Claude](/claude-privacy.txt)
- [Datenschutzerklärung für OpenAI](/plugin-privacy.txt) und [Nutzungsbedingungen](/plugin-terms.txt)
- [Datenschutzerklärung für die isolierte Muse-Review](/muse-privacy.txt) und [Nutzungsbedingungen](/muse-terms.txt)

Allgemeine Fragen gehören ohne private Angaben in den [öffentlichen Issue-Tracker](https://github.com/mikeldev0/swiss-open-data-mcp/issues). Melde Sicherheitsprobleme stattdessen vertraulich über **Report a vulnerability** unter [Security → Advisories](https://github.com/mikeldev0/swiss-open-data-mcp/security/advisories).
