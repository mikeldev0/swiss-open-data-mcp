---
title: 'Installazione nell’agente'
description: 'Scegli un connettore per Claude, ChatGPT o Meta Muse oppure configura Lite o Full nel tuo agente di programmazione.'
section: Primi passi
order: 2
---

## Il modo più rapido

Per [Claude](#claude) e [ChatGPT](#chatgpt) segui le istruzioni qui sotto, non i prompt di Claude Code o Codex. Se il tuo agente compare nel menu della [pagina iniziale]({home}), incolla il prompt corrispondente nell’agente. Proverà la configurazione e ti dirà cosa ha potuto verificare.

## App di chat

Usa una sola connessione per app. Se Swiss Open Data MCP è già connesso, controlla gli strumenti prima di aggiungere un’altra connessione. [Confronta i profili]({docs}/endpoints/).

### Claude

Apri [Swiss Open Data MCP nella directory di Claude]({claudeListing}), controlla gli strumenti e scegli **Connetti** o **Installa**. Il tuo team potrebbe dover abilitare prima il connettore. Per il terminale vedi [Claude Code](#claude-code).

**Directory ({directoryCheck}):** la scheda pubblica mostrava {claudeListed} strumenti e l’aggiornamento a {claudeSubmitted} era in fase di revisione. Il server `{claudeUrl}` annuncia {claudeTools} strumenti di sola lettura, ma nella tua chat potrebbero comparirne meno.

### ChatGPT

**Plugin personalizzato ({directoryCheck}):** la pubblicazione nella directory non era confermata. Se il tuo spazio di lavoro [consente server MCP personalizzati]({chatgptSetup}), apri **Plugin → + → Add custom MCP server** in ChatGPT sul web. Usa il nome **Swiss Open Data MCP** e inserisci questo URL senza autenticazione:

```text
{chatgptUrl}
```

Leggi l’avviso. Se accetti, scegli **Create as a plugin** e verifica gli strumenti. Il server annuncia {chatgptTools} strumenti di sola lettura. Questa procedura non pubblica il plugin nella directory.

{chatApps}

## Agenti di programmazione

Usa `{liteUrl}` tramite Streamable HTTP, senza intestazioni né credenziali. Scegli [Full]({docs}/endpoints/) (`{fullUrl}`) in alternativa solo se il client carica gli strumenti su richiesta.

Se hai già un file JSON o YAML, aggiungi solo la voce `swiss-open-data`.

{agents}

## Verifica la connessione

In una nuova chat chiedi: «Cerca la località di Bern con Swiss Open Data MCP e cita la fonte, senza cercare sul web». Verifica che l’app abbia chiamato `swiss_geo_search`. Un errore del fornitore non richiede un secondo connettore.
