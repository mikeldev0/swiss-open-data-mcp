---
title: 'Installazione nell’agente'
description: 'Scegli un connettore per Claude, ChatGPT o Meta Muse oppure configura Lite o Full nel tuo agente di programmazione.'
searchTerms: installare configurare collegare
section: Primi passi
order: 2
---

## Il modo più rapido

Per [Claude](#claude) e [ChatGPT](#chatgpt) segui le istruzioni qui sotto, non i prompt di Claude Code o Codex. Se il tuo agente compare nel menu della [pagina iniziale]({home}), incolla il prompt corrispondente nell’agente. Proverà la configurazione e ti dirà cosa ha potuto verificare.

## App di chat

Usa una sola connessione per app. Se {siteName} è già connesso, controlla gli strumenti prima di aggiungere un’altra connessione. [Confronta i profili]({docs}/endpoints/).

### Claude

Apri il [connettore della community {siteName}]({claudeListing}) in Claude. Controlla gli strumenti e scegli **Connetti** o **Installa**. Il tuo team potrebbe dover abilitare prima il connettore. Non devi incollare né un prompt né un URL.

Se la scheda non è disponibile e il tuo spazio di lavoro consente connettori personalizzati, aggiungi invece `{claudeUrl}` a mano. Per il terminale vedi [Claude Code](#claude-code).

**Directory ({directoryCheck}):** la scheda pubblica mostrava {claudeListed} strumenti. Il server `{claudeUrl}` annuncia {claudeTools} strumenti di sola lettura, ma nella tua chat potrebbero comparirne meno.

### ChatGPT

Apri [Swiss Open Data nella directory di ChatGPT]({chatgptListing}) per collegarlo alla tua chat. La versione pubblicata del plugin è la {chatgptListedVersion}.

**Configurazione manuale (alternativa)**

Se il tuo spazio di lavoro [consente server MCP personalizzati]({chatgptSetup}), apri **Plugin → + → Add custom MCP server** in ChatGPT sul web. Usa il nome **{siteName}** e inserisci questo URL senza autenticazione:

```text
{chatgptUrl}
```

1. Leggi l’avviso. Se accetti, scegli **Create as a plugin** e verifica gli strumenti rilevati. Questo endpoint offre {chatgptTools} strumenti di sola lettura.
2. Scegli **Install**. Installare il plugin personalizzato non lo pubblica nella directory pubblica.
3. Apri una nuova chat, digita `@`, seleziona **{siteName}** e [verifica la connessione cercando Berna](#verifica-la-connessione).

{chatApps}

## Agenti di programmazione

Usa `{liteUrl}` tramite Streamable HTTP, senza chiave API né intestazioni HTTP personalizzate. Scegli [Full]({docs}/endpoints/) (`{fullUrl}`) in alternativa solo se il client carica gli strumenti su richiesta.

Se hai già un file JSON o YAML, aggiungi solo la voce `swiss-open-data`.

{agents}

## Verifica la connessione

In una nuova chat chiedi:

<!-- agent-prompt -->

> Cerca la località di Bern con {siteName} e cita la fonte, senza cercare sul web

<!-- /agent-prompt -->

Verifica che l’app abbia chiamato `{geoSearchTool}`. Un errore del fornitore non richiede un secondo connettore.
