---
title: 'Il gateway: ricerca, descrizione e interrogazione'
description: 'Come accedere a qualsiasi azione da Lite senza caricare tutti gli schemi.'
section: Concetti
order: 4
---

Su `{liteUrl}` solo gli strumenti principali hanno uno schema proprio. Per gli altri usa il gateway.

## Percorso breve

Chiama `swiss_find_actions` con una domanda in linguaggio naturale. Ogni scheda indica l’azione, cosa restituisce, copertura, aggiornamento, fonte e modalità di chiamata:

{findExample}

Se l’azione non è uno strumento principale, la scheda indica come usare `swiss_query_source` con `source` e `operation`.

## Percorso dettagliato

1. `swiss_find_sources` ordina le fonti per argomento. Usa `browse: true` per vedere tutti i risultati.
2. `swiss_describe_source` mostra il link, le condizioni e gli schemi dei parametri di ogni operazione.
3. `swiss_query_source` esegue l’operazione:

{queryExample}

Si applicano gli stessi schemi e limiti di `{fullUrl}`. Ogni [scheda dell’azione]({docs}/actions/) mostra entrambe le forme.
