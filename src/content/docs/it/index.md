---
title: 'Introduzione'
description: 'Un server MCP gratuito per consultare i dati pubblici svizzeri in sola lettura. Ogni risposta indica la fonte e quanto sono aggiornati i dati.'
section: Primi passi
order: 1
---

Swiss Open Data MCP è un server per il [Model Context Protocol](https://modelcontextprotocol.io). Una volta connesso, il tuo agente può consultare orari, luoghi, meteo, fiumi, statistiche della BNS, diritto federale e cataloghi di dati aperti. Non servono account né chiavi API.

## Cosa offre

- **{actions} azioni**, ciascuna testata con il fornitore pubblico. Vedi [tutte le azioni]({docs}/actions/).
- **Due endpoint** per un solo catalogo: `{liteUrl}` offre {tools} strumenti di lettura, `{fullUrl}` ne offre {fullTools}. [Quale scegliere?]({docs}/endpoints/)
- **Una fonte per ogni risultato**, con link, copertura e stato: `live`, `published` o `estimated`. Vedi [aggiornamento e citazioni]({docs}/freshness/).

## Avvio rapido

Aggiungi il server con il comando MCP del tuo agente. Per Claude Code:

{quickStart}

Prova a chiedere «Quali treni partono da Zürich HB nei prossimi minuti?». La [guida all’installazione]({docs}/install/) spiega come configurare gli altri agenti.

## Per gli agenti

Sostituisci la barra finale di una pagina con `.md` per ottenere la versione Markdown, ad esempio [{docs}/actions/swiss_departures.md]({docs}/actions/swiss_departures.md). [/llms.txt](/llms.txt) contiene l’indice in inglese e [{llmsFull}]({llmsFull}) tutte le pagine in italiano.
