---
title: Orari dei treni svizzeri con Claude Code o Codex
description: Trova i prossimi treni da {trainOrigin} a {trainDestination}. Chiedi il binario, gli eventuali ritardi segnalati e la fonte degli orari.
section: Esempi
order: 7
---

## Collega {siteName}

Se hai già collegato il server, salta questo passaggio. Altrimenti esegui nel terminale il comando per il tuo client e avvia una nuova sessione. Non serve una chiave API.

**Claude Code**

{quickStart}

**Codex**

{codexStart}

## Chiedi i prossimi {trainLimit} collegamenti

<!-- agent-prompt -->

> Usa {siteName} per trovare i prossimi {trainLimit} collegamenti da {trainOrigin} a {trainDestination}. Mostra gli orari di partenza e arrivo in ora locale svizzera, il binario e i ritardi segnalati. Aggiungi un link alla fonte.

<!-- /agent-prompt -->

Per un viaggio tra due stazioni usa [`{commuteTool}`]({docs}/actions/{commuteTool}/). Per il tabellone delle partenze di una sola stazione usa [`{departuresTool}`]({docs}/actions/{departuresTool}/).

Usa i nomi o gli ID delle fermate pubbliche invece di indirizzi privati o coordinate. [Opendata.ch]({transportPrivacyUrl}) conserva per {transportRequestDays} giorni gli URL completi delle richieste, con i relativi parametri. Pubblica per {transportPublicationDays} giorni gli elenchi dei tabelloni e dei collegamenti richiesti senza associarli a chi li ha consultati. La demo dei treni consulta sempre le stesse fermate pubbliche: {trainOrigin} e {trainDestination}.

{trainRecording}

Un arrivo poco dopo mezzanotte può cadere il giorno successivo. Controlla anche la data. Se manca il dato sul ritardo, il fornitore non lo ha comunicato. Non significa che il treno sia puntuale.
