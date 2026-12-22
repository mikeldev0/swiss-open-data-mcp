---
title: 'Limiti ed errori'
description: 'Quali limiti proteggono il servizio e cosa riceve l’agente quando una chiamata fallisce.'
searchTerms: HTTP 200 400 403 405 413 429 503 Retry-After
section: Concetti
order: 6
---

## Limiti

| Limite                          | Valore                                                                  |
| ------------------------------- | ----------------------------------------------------------------------- |
| Richieste per IP                | {rateLimit} al minuto, poi `429` con `Retry-After: {retryAfterSeconds}` |
| Corpo della richiesta           | {requestKiB} KiB, poi `413`                                             |
| Tempo di risposta del fornitore | {providerSeconds} s (query di tabelle STAT-TAB: {tableQuerySeconds} s)  |
| Risposta del fornitore          | {providerMB} MB (file delle votazioni federali: {voteFileMB} MB)        |
| Dimensione del risultato        | {resultChars} caratteri                                                 |

Il tempo massimo vale per ogni richiesta al fornitore, non per l’intera chiamata. In caso di errori temporanei la ricerca di collegamenti può essere ripetuta, ma la richiesta della tariffa non viene mai ripetuta.

Il parametro `limit` di ogni azione indica quanti elementi può restituire.

- Se `total_matching_records` o `total_count` è `null`, la fonte non fornisce un totale affidabile: se l’azione accetta `offset`, sfoglia le pagine finché arrivano meno righe di `limit`.

## Errori HTTP

| Stato | Motivo                                                                                          |
| ----- | ----------------------------------------------------------------------------------------------- |
| `400` | Richiesta non valida, ad esempio un gruppo di messaggi JSON-RPC.                                |
| `403` | L’intestazione `Origin` indica un altro sito.                                                   |
| `405` | Il metodo non è `POST`.                                                                         |
| `413` | Il corpo supera il limite.                                                                      |
| `429` | Troppe richieste dal tuo IP. Attendi un minuto.                                                 |
| `503` | Il limitatore di richieste del server MCP non è disponibile; lo strumento non è stato eseguito. |

## Errori degli strumenti

HTTP 200 indica che il server MCP ha risposto alla richiesta, non che lo strumento ha ottenuto i dati. Se invece la richiesta viene rifiutata a livello HTTP, ad esempio con il codice 429 per troppe richieste, lo strumento non viene eseguito.

Nella risposta JSON-RPC, il campo `error` al livello principale indica un errore di protocollo. Se invece la risposta contiene un `result`, `result.isError: true` indica che lo strumento non è riuscito a completare l’operazione. Ad esempio, se il fornitore di dati restituisce HTTP 503, il server MCP può rispondere con HTTP 200 e un errore dello strumento. Il codice 503 proviene dal fornitore, non dal server MCP.

Esempi di errori degli strumenti:

- Se gli argomenti non rispettano lo schema, correggili seguendo il messaggio di convalida e riprova.
- `Provider HTTP <status>`: il fornitore ha restituito un errore.
- `Result too large; lower the limit`: il risultato è troppo grande.
- `The upstream data could not be retrieved. Retry later or visit the source directly.`: altri errori, come un timeout.

Il server non sostituisce mai una risposta mancante con dati inventati.
