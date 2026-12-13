---
title: 'Lite e Full'
description: 'Due indirizzi, un catalogo. Lite presenta una breve lista di strumenti, Full uno strumento per ogni azione.'
section: Primi passi
order: 3
---

Entrambi usano Streamable HTTP (`POST` con risposte JSON) e offrono le stesse {actions} azioni. Cambia solo il risultato di `tools/list`.

| Indirizzo   | Strumenti   | Quando usarlo                                                                   |
| ----------- | ----------- | ------------------------------------------------------------------------------- |
| `{liteUrl}` | {tools}     | Con qualsiasi client. Strumenti principali e un gateway per le altre azioni.    |
| `{fullUrl}` | {fullTools} | Con client che caricano gli strumenti su richiesta, ad esempio tramite ricerca. |

La tabella conta solo gli strumenti di lettura. Se `swiss_send_feedback` è attivo, `tools/list` restituisce {toolsWithFeedback} strumenti su Lite e {fullToolsWithFeedback} su Full.

Puoi interrogare direttamente {live} delle {sources} fonti indicizzate. Le altre sono solo elencate nel catalogo.

## Lite

L’agente carica solo lo schema necessario per risparmiare spazio nel contesto. Gli strumenti principali rispondono alle domande più frequenti:

{coreTools}

Per le altre azioni vedi [come usare il gateway]({docs}/gateway/).

| Strumento               | Funzione                                                |
| ----------------------- | ------------------------------------------------------- |
| `swiss_find_actions`    | Trova le azioni adatte a una domanda.                   |
| `swiss_find_sources`    | Ordina le fonti per rilevanza.                          |
| `swiss_describe_source` | Mostra condizioni, operazioni e parametri di una fonte. |
| `swiss_query_source`    | Esegue un’operazione di una fonte attiva.               |

## Full

Ogni azione ha uno strumento e uno schema propri. Se il client non li carica su richiesta, tutti gli schemi occupano spazio nel contesto fin dall’inizio. Il prompt di installazione lo verifica e sceglie l’endpoint.
