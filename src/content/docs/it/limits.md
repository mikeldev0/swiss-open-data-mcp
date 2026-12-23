---
title: 'Limiti ed errori'
description: 'Quali limiti proteggono il servizio e cosa riceve l’agente quando una chiamata fallisce.'
searchTerms: HTTP 200 400 403 405 413 429 503 Retry-After
section: Concetti
order: 6
---

## Limiti

| Limite                             | Valore                                                                 |
| ---------------------------------- | ---------------------------------------------------------------------- |
| Richieste configurate per IP       | {rateLimit} ogni {rateLimitPeriod} s                                   |
| Corpo della richiesta              | {requestKiB} KiB, poi `413`                                            |
| Tempo di risposta del fornitore    | {providerSeconds} s (query di tabelle STAT-TAB: {tableQuerySeconds} s) |
| Risposta del fornitore             | {providerMB} MB (file delle votazioni federali: {voteFileMB} MB)       |
| Risultato strutturato serializzato | {resultChars} unità di codice UTF-16                                   |

I profili MCP pubblici condividono questa soglia. Se più client si collegano dallo stesso indirizzo IP, le loro richieste vengono conteggiate insieme. [Cloudflare](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) applica la soglia in modo approssimativo in ogni punto di presenza: non è una quota mondiale esatta per persona. In caso di HTTP 429, attendi il tempo indicato nell’intestazione di risposta `Retry-After` (attualmente {retryAfterSeconds} secondi).

Il tempo massimo vale per ogni richiesta al fornitore, non per l’intera chiamata. In caso di errori temporanei la ricerca di collegamenti può essere ripetuta, ma la richiesta della tariffa non viene mai ripetuta.

Il limite del risultato misura la lunghezza di `JSON.stringify(structuredContent)` in JavaScript, non i byte trasferiti via HTTP. Anche la struttura JSON-RPC e la copia testuale occupano spazio.

## Paginazione

Consulta lo schema di input dell’azione scelta. Alcune azioni non accettano né `limit` né `offset`, altre accettano solo `limit`; gli intervalli ammessi variano. Se `total_matching_records` o `total_count` è `null`, la fonte non fornisce un totale affidabile.

Per esempio, [`{wikiTool}`]({docs}/actions/{wikiTool}/) accetta `limit` da {wikiLimitMin} a {wikiLimitMax} e `offset` da {wikiOffsetMin} a {wikiOffsetMax}. Inizia dalla posizione {wikiOffsetMin}. Fermati se una pagina contiene meno risultati di quelli richiesti. Altrimenti aggiungi `limit` alla posizione corrente e richiedi la pagina successiva solo se la nuova posizione rientra nell’intervallo consentito. Se l’ultima pagina accessibile è piena e il totale non è noto, non descrivere l’elenco come completo.

## Errori HTTP

| Stato | Motivo                                                                                          |
| ----- | ----------------------------------------------------------------------------------------------- |
| `400` | Richiesta non valida, ad esempio un gruppo di messaggi JSON-RPC.                                |
| `403` | L’intestazione `Origin` indica un altro sito.                                                   |
| `405` | Il metodo non è `POST`.                                                                         |
| `413` | Il corpo supera il limite.                                                                      |
| `429` | Troppe richieste dal tuo IP. Rispetta `Retry-After`.                                            |
| `503` | Il limitatore di richieste del server MCP non è disponibile; lo strumento non è stato eseguito. |

## Errori degli strumenti

HTTP 200 indica che il server MCP ha risposto alla richiesta, non che lo strumento ha ottenuto i dati. Se invece la richiesta viene rifiutata a livello HTTP, ad esempio con il codice 429 per troppe richieste, lo strumento non viene eseguito.

Nella risposta JSON-RPC, il campo `error` al livello principale indica un errore di protocollo. Se invece la risposta contiene un `result`, `result.isError: true` indica che lo strumento non è riuscito a completare l’operazione. Ad esempio, se il fornitore di dati restituisce HTTP 503, il server MCP può rispondere con HTTP 200 e un errore dello strumento. Il codice 503 proviene dal fornitore, non dal server MCP.

Esempi di errori degli strumenti:

- Se gli argomenti non rispettano lo schema, correggili seguendo il messaggio di convalida e riprova.
- `{providerErrorExample}`: il fornitore ha restituito un errore.
- `{resultTooLargeMessage}`: il risultato è troppo grande.
- `{upstreamUnavailableMessage}`: altri errori, come un timeout.

Il server non sostituisce mai una risposta mancante con dati inventati.
