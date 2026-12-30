---
title: 'Installation im Agenten'
description: 'Wähle einen Connector für Claude, ChatGPT oder Meta Muse oder richte Lite oder Full in deinem Coding-Agenten ein.'
searchTerms: installieren einrichten verbinden
section: Erste Schritte
order: 2
---

## Der schnelle Weg

Für [Claude](#claude) und [ChatGPT](#chatgpt) gelten die Schritte unten, nicht die Prompts für Claude Code oder Codex. Steht dein Agent in der Auswahl auf der [Startseite]({home}), kopiere seinen Prompt in den Agenten. Er versucht die dokumentierte Einrichtung und meldet, was er prüfen konnte.

## Chat-Apps

Nutze pro App nur eine Verbindung. Ist {siteName} bereits verbunden, prüfe zuerst die verfügbaren Tools. [Profile vergleichen]({docs}/endpoints/).

### Claude

Öffne den [Community-Connector {siteName}]({claudeListing}) in Claude. Prüfe die Tools und wähle **Verbinden** oder **Installieren**. Dein Team muss den Connector eventuell zuerst freigeben. Du brauchst weder Prompt noch URL.

Ist der Eintrag nicht verfügbar und erlaubt dein Arbeitsbereich eigene Connectors, füge stattdessen `{claudeUrl}` manuell hinzu. Für das Terminal siehe [Claude Code](#claude-code).

**Verzeichnis ({directoryCheck}):** der öffentliche Eintrag zeigte {claudeListed} Tools. Der Server unter `{claudeUrl}` meldet {claudeTools} Lesetools. Im Chat können es weniger sein.

### ChatGPT

Öffne [Swiss Open Data im ChatGPT-Verzeichnis]({chatgptListing}), um es mit deinem Chat zu verbinden. Die veröffentlichte Plugin-Version ist {chatgptListedVersion}.

**Manuelle Einrichtung (Alternative)**

Wenn dein Arbeitsbereich [eigene MCP-Server erlaubt]({chatgptSetup}), öffne in ChatGPT im Web **Plugins → + → Add custom MCP server**. Gib **{siteName}** als Namen ein und verwende diese URL ohne Authentifizierung:

```text
{chatgptUrl}
```

1. Lies den Warnhinweis. Wenn du einverstanden bist, wähle **Create as a plugin** und prüfe die gefundenen Tools. Dieser Endpunkt meldet {chatgptTools} Lesetools.
2. Wähle **Install**. Damit installierst du das eigene Plugin, ohne es im öffentlichen Verzeichnis zu veröffentlichen.
3. Öffne einen neuen Chat, tippe `@`, wähle **{siteName}** und [prüfe die Verbindung mit der Suche nach Bern](#verbindung-prüfen).

{chatApps}

## Coding-Agenten

Nutze `{liteUrl}` über Streamable HTTP ohne API-Schlüssel oder eigene HTTP-Header. Verwende stattdessen [Full]({docs}/endpoints/) (`{fullUrl}`) nur, wenn dein Client Tools bei Bedarf lädt.

Hast du schon eine JSON- oder YAML-Datei, ergänze nur den Eintrag `swiss-open-data`.

{agents}

## Verbindung prüfen

Bitte in einem neuen Chat:

<!-- agent-prompt -->

> Suche den Ort Bern mit {siteName} und nenne die Quelle. Verwende keine Websuche.

<!-- /agent-prompt -->

Prüfe, ob die App `{geoSearchTool}` aufgerufen hat. Bei einem Fehler des Datenanbieters brauchst du keinen zweiten Connector.
