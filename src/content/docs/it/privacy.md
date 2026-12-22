---
title: Privacy e condizioni d’uso
description: 'Quali dati tratta il servizio, quali contengono le metriche private e come utilizzare i dati pubblici.'
searchTerms: cookie telemetria statistiche tracciamento
section: Concetti
order: 6.5
---

Swiss Open Data MCP è un servizio indipendente per la consultazione dei dati pubblici svizzeri, gestito da Mikel Echeverria. Non è un servizio governativo e non richiede un account. Cerca luoghi e organizzazioni pubblici, non indirizzi privati, dati personali o segreti.

## Richieste e fornitori

Le consultazioni sono in sola lettura. Ad esempio, quando cerchi un orario, il fornitore dei dati di trasporto riceve il nome della fermata richiesta; l’orario non viene modificato.

Il servizio non conserva una cronologia delle richieste né ne registra il contenuto. Cloudflare tratta i metadati di connessione, incluso l’indirizzo IP di connessione per prevenire gli abusi. Ciascun fornitore riceve solo i dati necessari alla propria operazione. Il tuo client MCP, Cloudflare e i fornitori possono trattare o conservare separatamente dati secondo le proprie politiche; le restrizioni sulle nostre metriche tecniche non cambiano tali pratiche.

Ad esempio, [Opendata.ch](https://transport.opendata.ch/privacy.html) conserva per 30 giorni gli URL completi delle richieste e i parametri e pubblica per 35 giorni i tabelloni e i collegamenti richiesti senza associarli a chi ha effettuato la richiesta. Usa fermate pubbliche ed evita itinerari sensibili.

## Metriche tecniche private

I quattro endpoint MCP pubblici Lite, Full, Claude e OpenAI registrano solo gli eventi tecnici necessari per diagnosticare i guasti, misurare la latenza e calcolare i tassi di errore. Non tracciano le visite al sito web né le richieste al Worker isolato di revisione di Muse. Un esempio live sul sito o una connessione personale di Muse conta comunque come chiamata se usa un endpoint MCP pubblico.

Una metrica può contenere esclusivamente:

- Il nome dello strumento registrato e, quando viene individuata un’azione registrata, l’identificativo della fonte nel catalogo definito dal server.
- Il profilo MCP, il tipo di evento (strumento o richiesta HTTP respinta), l’esito e una categoria di errore predefinita.
- La durata in millisecondi, lo stato HTTP dell’endpoint e, se applicabile, lo stato HTTP del fornitore.

Cloudflare aggiunge una marca temporale. Queste metriche **non** contengono argomenti delle richieste, testo delle ricerche, coordinate, URL, contenuto dei risultati, indirizzi IP, intestazioni, identificativi di utenti o richieste, etichette di intento, testi di errore o stack trace.

Solo chi dispone di un accesso autorizzato alle analisi dell’account Cloudflare può consultare questo dataset non pubblico. [Cloudflare Workers Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/) conserva gli eventi per tre mesi e può campionarli. I dati servono per diagnosticare i problemi e migliorare l’affidabilità del servizio, non per ricostruire le attività individuali degli utenti.

## Segnalazioni facoltative

Quando è disponibile su Lite o Full, `swiss_send_feedback` crea una segnalazione su Braintrust. Il client deve chiederti un consenso esplicito prima dell’invio e non deve riprovare automaticamente: una seconda chiamata può creare un’altra segnalazione. Claude e OpenAI non offrono questo strumento. Le normali consultazioni del servizio ospitato non inviano tracce a Braintrust.

La segnalazione indica lo strumento e la categoria del problema. Può includere un sintomo o uno scopo d’uso scelti da un elenco predefinito, ma non testo libero, conversazioni o il tuo indirizzo e-mail. Il server genera un identificativo della segnalazione. Se le notifiche sono attive, il gestore può ricevere via e-mail le categorie, l’orario e l’identificativo.

## Preferenze del sito

Il browser ricorda su questo dispositivo il tema, la lingua e i nuovi strumenti che hai già visto. Queste preferenze non servono a identificare i visitatori.

Le statistiche di rete e di zona proprie di Cloudflare sono separate da queste metriche applicative. Il sito non installa script di analisi e non utilizza cookie per contare le visite. A seconda del piano, Cloudflare può mostrare al gestore statistiche aggregate sul traffico; non corrispondono a un conteggio di persone uniche.

## Condizioni d’uso

Rispetta l’attribuzione e le condizioni di riutilizzo delle fonti originali. La [licenza software MIT](https://github.com/mikeldev0/swiss-open-data-mcp/blob/main/LICENSE) non concede diritti sui dati di terzi. Il numero di richieste è limitato; i risultati possono essere in ritardo, incompleti o indisponibili. Controlla le marche temporali e consulta i fornitori originali per informazioni autorevoli e avvisi ufficiali. Vedi [attualità e citazioni](/it/docs/freshness/) e [limiti ed errori](/it/docs/limits/).

I documenti dei connettori esistenti descrivono i rispettivi ambiti:

- [Informativa sulla privacy di Claude](/claude-privacy.txt)
- [Informativa sulla privacy di OpenAI](/plugin-privacy.txt) e [condizioni d’uso](/plugin-terms.txt)
- [Informativa della revisione isolata di Muse](/muse-privacy.txt) e [condizioni d’uso](/muse-terms.txt)

Per domande generali usa il [registro pubblico delle segnalazioni](https://github.com/mikeldev0/swiss-open-data-mcp/issues) senza pubblicare dati privati. Per segnalare un problema di sicurezza in privato, seleziona **Report a vulnerability** in [Security → Advisories](https://github.com/mikeldev0/swiss-open-data-mcp/security/advisories).
