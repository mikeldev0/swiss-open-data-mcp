---
title: 'Endpoint MCP'
description: 'Confronta Lite, Full e i profili di sola lettura per Claude e ChatGPT.'
section: Primi passi
order: 3
---

Lite e Full usano Streamable HTTP (`POST` con risposte JSON). Offrono le stesse {actions} azioni, ma `tools/list` le presenta in modo diverso.

| Indirizzo   | Strumenti di lettura | Quando usarlo                                                                   |
| ----------- | -------------------- | ------------------------------------------------------------------------------- |
| `{liteUrl}` | {tools}              | Con qualsiasi client. Strumenti principali e un gateway per le altre azioni.    |
| `{fullUrl}` | {fullTools}          | Con client che caricano gli strumenti su richiesta, ad esempio tramite ricerca. |

- **Full**: {actions} azioni del catalogo + {fullUtilities} strumenti ausiliari = **{fullTools} strumenti di lettura**.
- **Lite** include gli stessi strumenti ausiliari, ma solo le azioni principali hanno uno strumento dedicato. Per le altre usa il [gateway]({docs}/gateway/).

Entrambi includono `swiss_find_actions` per trovare un’azione, `swiss_catalog_search` per cercare set di dati e `swiss_open_dataset_records` per leggere i record dei portali supportati.

**Feedback facoltativo.** Entrambi gli endpoint offrono inoltre `swiss_send_feedback`, che invia una segnalazione e non è di sola lettura. La tabella conta solo gli strumenti di lettura: con il feedback attivo, `tools/list` restituisce {fullToolsWithFeedback} strumenti per Full ({fullTools} strumenti di lettura più lo strumento di feedback) e {toolsWithFeedback} per Lite ({tools} strumenti di lettura più lo strumento di feedback).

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

## Profili di connettori e plugin

`tools/list` descrive gli strumenti del server, non la versione approvata dalla directory. [Scegli come installare il server]({docs}/install/) e verifica gli strumenti abilitati nell’app.

- **Claude**: `{claudeUrl}` offre {claudeTools} strumenti di sola lettura.
- **ChatGPT**: `{chatgptUrl}` offre {chatgptTools} strumenti di sola lettura. A differenza di Claude, questo profilo esclude `swiss_zurich_toilets`.

Nessuno dei due profili include il gateway, `swiss_find_actions` o l’invio di feedback. Per le partenze usa l’ID pubblicato della fermata (`station_id`: `8503000` per Zürich HB), non il nome. Gli strumenti in prova sono esclusi.

**Meta Muse**: il [connettore personalizzato]({docs}/install/#meta-muse) testato usa Lite in sola lettura. Lascia disattivato l’invio di feedback.
