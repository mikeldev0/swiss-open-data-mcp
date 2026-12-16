---
title: 'Installazione nell’agente'
description: 'Copia il prompt dalla pagina iniziale o aggiungi il server con il comando MCP del tuo agente.'
section: Primi passi
order: 2
---

## Il modo più rapido

Nella [pagina iniziale]({home}) scegli l’agente e copia il prompt. Il prompt chiede all’agente di provare la configurazione documentata e di dirti cosa ha potuto verificare. Non devi modificare file JSON.

## Configurazione manuale

Usa `{liteUrl}` tramite Streamable HTTP, senza intestazioni né credenziali. Scegli [Full]({docs}/endpoints/) (`{fullUrl}`) in alternativa solo se il client carica gli strumenti su richiesta.

Se hai già un file JSON o YAML, aggiungi solo la voce `swiss-open-data`.

{agents}

## Verifica la connessione

Prova il [tragitto da Zürich HB a Winterthur]({docs}/swiss-trains/) e verifica che il tuo agente citi la fonte degli orari.
