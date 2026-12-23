---
title: 'Endpoint MCP'
description: 'Confronta Lite, Full e i profili di sola lettura per Claude e ChatGPT.'
section: Primi passi
order: 3
searchTerms: initialize notifications/initialized tools/list {mcpProtocolHeader}
---

Lite e Full usano Streamable HTTP (`POST` con risposte JSON). Offrono le stesse {actions} azioni, ma `tools/list` le presenta in modo diverso.

| Indirizzo   | Strumenti di lettura | Quando usarlo                                                                   |
| ----------- | -------------------- | ------------------------------------------------------------------------------- |
| `{liteUrl}` | {tools}              | Con qualsiasi client. Strumenti principali e un gateway per le altre azioni.    |
| `{fullUrl}` | {fullTools}          | Con client che caricano gli strumenti su richiesta, ad esempio tramite ricerca. |

- **Full**: {actions} azioni del catalogo + {fullUtilities} strumenti ausiliari = **{fullTools} strumenti di lettura**.
- **Lite** include gli stessi strumenti ausiliari, ma solo le azioni principali hanno uno strumento dedicato. Per le altre usa il [gateway]({docs}/gateway/).

Entrambi includono `{findActionsTool}` per trovare un’azione, `{catalogSearchTool}` per cercare set di dati e `{datasetRecordsTool}` per leggere i record dei portali supportati.

**Feedback facoltativo.** Entrambi gli endpoint offrono inoltre `{feedbackTool}`, che invia una segnalazione e non è di sola lettura. La tabella conta solo gli strumenti di lettura: con il feedback attivo, `tools/list` restituisce {fullToolsWithFeedback} strumenti per Full ({fullTools} strumenti di lettura più lo strumento di feedback) e {toolsWithFeedback} per Lite ({tools} strumenti di lettura più lo strumento di feedback).

**Fonti.** Puoi interrogare direttamente {live} delle {sources} fonti indicizzate. Le altre sono solo elencate nel catalogo.

## Lite

L’agente carica solo lo schema necessario per risparmiare spazio nel contesto. Gli strumenti principali rispondono alle domande più frequenti:

{coreTools}

Per le altre azioni vedi [come usare il gateway]({docs}/gateway/).

| Strumento        | Funzione                                                |
| ---------------- | ------------------------------------------------------- |
| `{findTool}`     | Ordina le fonti per rilevanza.                          |
| `{describeTool}` | Mostra condizioni, operazioni e parametri di una fonte. |
| `{queryTool}`    | Esegue un’operazione di una fonte attiva.               |

## Full

Ogni azione ha uno strumento e uno schema propri. Se il client non li carica su richiesta, tutti gli schemi occupano spazio nel contesto fin dall’inizio. Il prompt di installazione lo verifica e sceglie l’endpoint.

## Profili di connettori e plugin

`tools/list` descrive gli strumenti del server, non la versione approvata dalla directory. [Scegli come installare il server]({docs}/install/) e verifica gli strumenti abilitati nell’app.

- **Claude**: `{claudeUrl}` offre {claudeTools} strumenti di sola lettura. Solo su Claude: {claudeOnly}.
- **ChatGPT**: `{chatgptUrl}` offre {chatgptTools} strumenti di sola lettura. Solo su ChatGPT: {chatgptOnly}.

Nessuno dei due profili include il gateway, `{findActionsTool}` o l’invio di feedback. Per le partenze usa l’ID pubblicato della fermata (`station_id`: `8503000` per Zürich HB), non il nome. Gli strumenti in prova sono esclusi.

**Meta Muse**: il [connettore personalizzato]({docs}/install/#meta-muse) testato usa Lite in sola lettura. Lascia disattivato l’invio di feedback.

## Per i client HTTP

Se usi Claude o un altro client MCP, il client avvia la connessione per te. Puoi fare la tua domanda senza inviare i messaggi qui sotto. Aprire l’endpoint nel browser non è un test della connessione: il browser invia una richiesta `GET`, quindi una risposta **405** è normale.

<details class="doc-disclosure">
<summary>

### Integrazione HTTP avanzata

</summary>

Per verificare la connessione, invia in ordine i tre messaggi JSON seguenti. Invia ciascuno con una **richiesta POST separata** a `{liteUrl}`, con le intestazioni `Content-Type: application/json` e `Accept: {acceptedMcpMedia}`. Il server risponde in JSON alle richieste e non mantiene una sessione persistente né un flusso di eventi tramite `GET`.

1. **Concorda la versione del protocollo.** `initialize` restituisce `result.protocolVersion`. Versioni supportate: {supportedProtocols}. Se la versione richiesta non è supportata, il server propone `{preferredProtocol}`. Prosegui solo se il tuo client supporta la versione restituita.

   {initializeRequest}

2. **Conferma che il client è pronto.** Dalla seconda POST in poi, imposta `{mcpProtocolHeader}` sulla versione restituita. `notifications/initialized` non ha un `id`; la risposta prevista è HTTP 202 senza corpo.

   {initializedNotification}

3. **Elenca gli strumenti.** `tools/list` restituisce in `result.tools` gli strumenti dell’endpoint scelto senza eseguirne nessuno.

   {listToolsRequest}

</details>
