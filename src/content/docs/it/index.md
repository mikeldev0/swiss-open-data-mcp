---
title: 'Introduzione'
description: 'Un server MCP gratuito per i dati pubblici svizzeri. Trova un’azione e consulta la sua fonte. L’invio di segnalazioni è facoltativo.'
section: Primi passi
order: 1
---

{siteName} è un server per il [Model Context Protocol](https://modelcontextprotocol.io). Una volta connesso, il tuo agente può consultare orari, luoghi, meteo, fiumi, statistiche della BNS, diritto federale e cataloghi di dati aperti. Non servono account né chiavi API.

## Cosa offre

- **{actions} azioni**, ciascuna testata con il fornitore pubblico. Vedi [tutte le azioni]({docs}/actions/).
- **Lite e Full** condividono un catalogo: `{liteUrl}` offre {tools} strumenti di lettura, `{fullUrl}` ne offre {fullTools}. [Quale scegliere?]({docs}/endpoints/)
- **Citare un risultato.** Per i dati di un fornitore, usa le indicazioni su fonte, copertura e aggiornamento che accompagnano il risultato. Una scheda del catalogo descrive un’azione o una fonte, non una misurazione. Vedi [aggiornamento e citazioni]({docs}/freshness/).

## Avvio rapido

- **App di chat:** segui la guida per [Claude]({docs}/install/#claude), [ChatGPT]({docs}/install/#chatgpt) o [Meta Muse]({docs}/install/#meta-muse). Non serve il terminale.
- **Agente di programmazione:** segui le istruzioni da terminale per [Claude Code]({docs}/install/#claude-code) o [Codex]({docs}/install/#codex). Per gli altri client, consulta la [guida all’installazione]({docs}/install/).

Una volta stabilita la connessione, chiedi ad esempio:

<!-- agent-prompt -->

> Quali treni partono da Zürich HB nei prossimi minuti?

<!-- /agent-prompt -->

## Per gli agenti

Per leggere una pagina in Markdown, sostituisci la barra finale dell’indirizzo con `.md`. Per esempio, apri la [scheda delle partenze in Markdown]({docs}/actions/{departuresTool}.md). L’[indice per gli agenti](/llms.txt) è in inglese. La [documentazione completa in italiano]({llmsFull}) raccoglie tutte le pagine in un file.
