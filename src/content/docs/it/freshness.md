---
title: 'Aggiornamento e citazioni'
description: 'Come risalire al momento di una rilevazione e citare la fonte che l’ha pubblicata.'
section: Concetti
order: 5
---

Le azioni che interrogano una fonte restituiscono i dati e la loro provenienza, come in questo esempio. Gli strumenti di ricerca descrivono il catalogo e non restituiscono necessariamente gli stessi campi.

{envelope}

## Aggiornamento

| Etichetta   | Significato                                                                                                     |
| ----------- | --------------------------------------------------------------------------------------------------------------- |
| `live`      | Flusso destinato a descrivere la situazione attuale; le singole rilevazioni possono essere meno recenti.        |
| `published` | Valore pubblicato o ultima rilevazione disponibile quando una fonte in tempo reale segnala dati non aggiornati. |
| `estimated` | Calcolo o stima, ad esempio l’ora dell’alba o una tariffa indicativa.                                           |

Guarda l’ora della rilevazione, non quella della richiesta. Nella cache, `fetched_at` indica quando il server ha recuperato i dati. Se manca l’ora della rilevazione, non si sa quanto siano recenti. Tieni conto di `stale_reason`, se presente: ogni fonte ha la propria soglia.

{observationGuide}

### Parcheggi a Zurigo: esempio fittizio, non dati in diretta

Immagina di fare una richiesta alle 10:00 UTC. Il parcheggio A ha segnalato 8 posti alle 09:55 (`published_utc`, `stale: false`); l’ultimo dato del parcheggio B era di 2 posti alle 05:00 (`stale: true`). Puoi dire: «A ha segnalato 8 posti alle 09:55; per B non si conosce la disponibilità attuale». Anche se il risultato indica `live`, una pagina può contenere solo rilevazioni vecchie: quella recente può trovarsi altrove nel flusso.

## Copertura

Le fonti locali riguardano solo il loro territorio, come Basilea Città o la città di Zurigo. Non presentare questi dati come nazionali.

Il portale ufficiale dei dati aperti di Basilea Città [presenta Swiss Open Data MCP](https://data.bs.ch/explore/assets/swiss-open-data-mcp/) come esempio di riutilizzo del suo insieme di dati sui servizi igienici pubblici. Il progetto è indipendente dal Cantone.

Open Data Zürich elenca Swiss Open Data MCP nella sua [pagina sui server MCP per il catalogo dei dati aperti della città](https://www.stadt-zuerich.ch/de/politik-und-verwaltung/statistik-und-daten/open-government-data/anwendungen/anwendungen-2026/ckan-mcp-server.html). Il progetto è indipendente dalla città.

## Come citare

Indica `source` e il grado di aggiornamento in ogni risposta. Restano valide le licenze e le condizioni dei fornitori. Prima di partire verifica le partenze alla fonte.

Se presente, riporta `attribution` senza modifiche.
