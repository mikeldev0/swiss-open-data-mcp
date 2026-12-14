---
title: 'Lite e Full'
description: 'Due indirizzi, un catalogo. Lite presenta una breve lista di strumenti, Full uno strumento per ogni azione.'
section: Primi passi
order: 3
---

Entrambi gli endpoint usano Streamable HTTP (`POST` con risposte JSON). Offrono le stesse {actions} azioni, ma `tools/list` le presenta in modo diverso.

| Indirizzo   | Strumenti di lettura | Quando usarlo                                                                   |
| ----------- | -------------------- | ------------------------------------------------------------------------------- |
| `{liteUrl}` | {tools}              | Con qualsiasi client. Strumenti principali e un gateway per le altre azioni.    |
| `{fullUrl}` | {fullTools}          | Con client che caricano gli strumenti su richiesta, ad esempio tramite ricerca. |

- **Full**: {actions} azioni del catalogo + {fullUtilities} strumenti ausiliari = **{fullTools} strumenti di lettura**.
- **Lite** include gli stessi strumenti ausiliari, ma solo le azioni principali hanno uno strumento dedicato. Per le altre usa il [gateway]({docs}/gateway/).

Entrambi includono `swiss_find_actions` per trovare un’azione, `swiss_catalog_search` per cercare set di dati e `swiss_open_dataset_records` per leggere i record dei portali supportati.

**Feedback facoltativo.** `swiss_send_feedback` aggiunge uno strumento a ciascun elenco: {toolsWithFeedback} per Lite e {fullToolsWithFeedback} per Full. Invia una segnalazione e quindi non conta né come azione del catalogo né come strumento di lettura.

**Fonti.** Puoi interrogare direttamente {live} delle {sources} fonti indicizzate. Le altre sono solo elencate nel catalogo.

## Lite

L’agente carica solo lo schema necessario per risparmiare spazio nel contesto. Gli strumenti principali rispondono alle domande più frequenti:

{coreTools}

Per le altre azioni vedi [come usare il gateway]({docs}/gateway/).

| Strumento               | Funzione                                                |
| ----------------------- | ------------------------------------------------------- |
| `swiss_find_sources`    | Ordina le fonti per rilevanza.                          |
| `swiss_describe_source` | Mostra condizioni, operazioni e parametri di una fonte. |
| `swiss_query_source`    | Esegue un’operazione di una fonte attiva.               |

## Full

Ogni azione ha uno strumento e uno schema propri. Se il client non li carica su richiesta, tutti gli schemi occupano spazio nel contesto fin dall’inizio. Il prompt di installazione lo verifica e sceglie l’endpoint.
