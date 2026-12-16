---
title: 'Installation im Agenten'
description: 'Kopiere den Prompt von der Startseite oder füge den Server mit dem MCP-Befehl deines Agenten hinzu.'
section: Erste Schritte
order: 2
---

## Der schnelle Weg

Wähle auf der [Startseite]({home}) deinen Agenten und kopiere den Prompt. Der Prompt bittet deinen Agenten, die dokumentierte Einrichtung zu versuchen und zu melden, was er prüfen konnte. Du musst kein JSON bearbeiten.

## Manuelle Einrichtung

Nutze `{liteUrl}` über Streamable HTTP ohne eigene Header oder Zugangsdaten. Verwende stattdessen [Full]({docs}/endpoints/) (`{fullUrl}`) nur, wenn dein Client Tools bei Bedarf lädt.

Hast du schon eine JSON- oder YAML-Datei, ergänze nur den Eintrag `swiss-open-data`.

{agents}

## Verbindung prüfen

Probiere die [Verbindung von Zürich HB nach Winterthur]({docs}/swiss-trains/) aus und prüfe, ob dein Agent die Quelle der Fahrplandaten nennt.
