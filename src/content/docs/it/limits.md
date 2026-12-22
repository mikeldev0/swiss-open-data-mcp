---
title: 'Limiti ed errori'
description: 'Quali limiti proteggono il servizio e cosa riceve l’agente quando una chiamata fallisce.'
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

| Stato | Motivo                                          |
| ----- | ----------------------------------------------- |
| `403` | L’intestazione `Origin` indica un altro sito.   |
| `405` | Il metodo non è `POST`.                         |
| `413` | Il corpo supera il limite.                      |
| `429` | Troppe richieste dal tuo IP. Attendi un minuto. |

## Errori degli strumenti

Anche con HTTP 200, controlla prima se c’è un errore JSON-RPC (`error`). Se la risposta contiene `result`, controlla `result.isError`. Esempi di errori degli strumenti:

- Se gli argomenti non rispettano lo schema, correggili seguendo il messaggio di convalida e riprova.
- `Provider HTTP <status>`: il fornitore ha restituito un errore.
- `Result too large; lower the limit`: il risultato è troppo grande.
- `The upstream data could not be retrieved. Retry later or visit the source directly.`: altri errori, come un timeout.

Il server non sostituisce mai una risposta mancante con dati inventati.
