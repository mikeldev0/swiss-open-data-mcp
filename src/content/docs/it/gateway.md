---
title: 'Il gateway: ricerca, descrizione e interrogazione'
description: 'Come accedere a qualsiasi azione da Lite senza caricare tutti gli schemi.'
section: Concetti
order: 4
---

Se lo strumento è elencato su `{liteUrl}` e ne conosci gli argomenti, chiamalo direttamente. Se conosci già l’operazione del gateway, chiama `swiss_query_source` con `source`, `operation` e `params`. Non occorre prima effettuare una ricerca.

## Conosci il compito ma non l’azione?

Cerca con `swiss_find_actions`. Questo esempio usa «Firmenregister», il termine tedesco per registro di commercio:

{findExample}

La ricerca restituisce fino a tre schede di azioni per impostazione predefinita (fino a dieci con `limit`). Leggi il campo `call.tool` della scheda scelta:

- **Strumento diretto** (ad esempio `swiss_departures`): se non conosci gli argomenti, consulta il campo `inputSchema` dello strumento in `tools/list`. Poi chiama direttamente lo strumento.
- **Gateway** (`swiss_query_source`): riutilizza `call.source` e `call.operation`. Se ti serve lo schema dei parametri, passa prima questi due valori a `swiss_describe_source`. Esegui l’operazione con gli argomenti in `params`.

La scheda indica come chiamare un’azione; non è il risultato di una ricerca su un’impresa.

## Quali fonti sono disponibili?

1. Cerca per argomento con `swiss_find_sources`. Ottieni fino a cinque risultati; con `browse: true` ottieni tutti quelli che corrispondono ai tuoi filtri.
2. Controlla `status`. Una voce `catalogue_only`, come Lobbywatch, è un link di riferimento: non puoi interrogarla tramite l’MCP. Con `live_only: true` ottieni solo fonti con strumenti o operazioni disponibili, indipendentemente da quanto siano recenti i dati.
3. Se la voce contiene `tools`, usa lo strumento indicato. Se contiene `operations`, passa il suo `id` come `source` a `swiss_describe_source` per vedere gli schemi dei parametri. Esegui quindi l’operazione scelta con `swiss_query_source`:

{queryExample}

Per una stessa azione, Lite e `{fullUrl}` applicano lo stesso schema e gli stessi limiti. La [scheda dell’azione]({docs}/actions/) mostra come chiamarla; gli strumenti principali si chiamano allo stesso modo su entrambi.
