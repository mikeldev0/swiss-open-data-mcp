---
title: Orari dei treni svizzeri con Claude Code o Codex
description: Trova i prossimi treni da Zürich HB a Winterthur. Chiedi il binario, gli eventuali ritardi segnalati e la fonte degli orari.
section: Esempi
order: 7
---

## Collega Swiss Open Data MCP

Se hai già collegato il server, salta questo passaggio. Altrimenti esegui nel terminale il comando per il tuo client e avvia una nuova sessione. Non serve una chiave API.

**Claude Code**

{quickStart}

**Codex**

{codexStart}

## Chiedi i prossimi tre collegamenti

> Usa Swiss Open Data MCP per trovare i prossimi tre collegamenti da Zürich HB a Winterthur. Mostra gli orari di partenza e arrivo in ora locale svizzera, il binario e i ritardi segnalati. Aggiungi un link alla fonte.

Per un viaggio tra due stazioni usa [`swiss_transport_connections`]({docs}/actions/swiss_transport_connections/). Per il tabellone delle partenze di una sola stazione usa [`swiss_departures`]({docs}/actions/swiss_departures/).

Usa i nomi o gli ID delle fermate pubbliche invece di indirizzi privati o coordinate. [Opendata.ch](https://transport.opendata.ch/privacy.html) conserva per 30 giorni gli URL completi delle richieste, con i relativi parametri. Pubblica per 35 giorni gli elenchi dei tabelloni e dei collegamenti richiesti senza associarli a chi li ha consultati. La demo dei treni consulta sempre le stesse fermate pubbliche: Zürich HB e Winterthur.

{trainRecording}

Un arrivo poco dopo mezzanotte può cadere il giorno successivo. Controlla anche la data. Se manca il dato sul ritardo, il fornitore non lo ha comunicato. Non significa che il treno sia puntuale.
