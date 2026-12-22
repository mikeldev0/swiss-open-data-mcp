---
title: 'Puncts d’access MCP'
description: 'Cumpareglia Lite, Full ed ils profils da lectura per Claude e ChatGPT.'
section: Emprims pass
order: 3
---

Lite e Full dovran Streamable HTTP (`POST` cun respostas JSON). Els porschan las medemas {actions} acziuns, ma `tools/list` las preschenta a moda differenta.

| Adressa     | Utensils da lectura | Cura duvrar                                                                              |
| ----------- | ------------------- | ---------------------------------------------------------------------------------------- |
| `{liteUrl}` | {tools}             | Cun mintga client. Utensils principals ed ina porta d’access per las ulteriuras acziuns. |
| `{fullUrl}` | {fullTools}         | Cun clients che chargian ils utensils sin dumonda, per exempel cun ina tschertga.        |

- **Full**: {actions} acziuns dal catalog + {fullUtilities} utensils auxiliars = **{fullTools} utensils da lectura**.
- **Lite** cuntegna ils medems utensils auxiliars, ma mo las acziuns principalas han in agen utensil. Per las autras dovra la [porta d’access]({docs}/gateway/).

Omadus porschan `swiss_find_actions` per chattar in’acziun, `swiss_catalog_search` per tschertgar collecziuns da datas e `swiss_open_dataset_records` per leger las registraziuns dals portals sustegnids.

**Feedback facultativ.** Omadus puncts d’access porschan ultra da quai `swiss_send_feedback`, che trametta in rapport e n’è betg da lectura. La tabella quinta mo ils utensils da lectura: cun il feedback activà mussa `tools/list` {fullToolsWithFeedback} utensils per Full ({fullTools} utensils da lectura plin il utensil da feedback) e {toolsWithFeedback} per Lite ({tools} utensils da lectura plin il utensil da feedback).

**Funtaunas.** Ti pos consultar directamain {live} da las {sources} funtaunas registradas. Las autras èn mo enumeradas en il catalog.

## Lite

L’agent chargia mo il schema necessari e spargna spazi en il context. Ils utensils principals respundan a dumondas frequentas:

{coreTools}

Per las autras acziuns guarda [la porta d’access]({docs}/gateway/).

| Utensil                 | Funcziun                                                               |
| ----------------------- | ---------------------------------------------------------------------- |
| `swiss_find_sources`    | Ordinescha las funtaunas tenor relevanza.                              |
| `swiss_describe_source` | Mussa las cundiziuns, las operaziuns ed ils parameters d’ina funtauna. |
| `swiss_query_source`    | Exequescha in’operaziun d’ina funtauna activa.                         |

## Full

Mintga acziun ha in agen utensil ed in agen schema. Sch’il client na chargia betg ils utensils sin dumonda, occupan tut ils schemas spazi en il context gia a l’entschatta. Il prompt d’installaziun controllescha quai e tscherna il punct d’access adattà.

## Profils per connectors e plugins

`tools/list` mussa ils utensils dal server, betg la versiun approvada dal register. [Tscherna l’installaziun]({docs}/install/) e controllescha tge utensils che tia app activescha.

- **Claude**: `{claudeUrl}` porscha {claudeTools} utensils da lectura.
- **ChatGPT**: `{chatgptUrl}` porscha {chatgptTools} utensils da lectura. Cuntrari a Claude na cuntegna quest profil betg `swiss_zurich_toilets`.

Omadus profils excludan la porta d’access, `swiss_find_actions` e la tramessa da feedback. Per las partenzas dovra l’ID publitgada da la fermada (`station_id`: `8503000` per Zürich HB), betg il num. Ils utensils en prova èn exclus.

**Meta Muse**: il [connector persunalisà]({docs}/install/#meta-muse) testà dovra Lite mo per leger. Lascha deactivada la tramessa da feedback.

## Per clients HTTP

Sch’ins avra in punct d’access en il navigatur, trametta quel ina dumonda `GET`. La resposta **405** è normala e na signifitga betg ch’il servetsch na funcziunia betg: quests quatter puncts d’access acceptan messadis MCP via `POST`, respundan a dumondas cun JSON e n’utiliseschan ni ina sessiun persistenta ni in fluss d’eveniments via `GET`. Las apps da chat ed ils SDK da MCP s’occupan da l’inizialisaziun.

Per ina prova da lectura, trametta mintga lingia sutvart sco **POST separà** a `{liteUrl}`, cun `Content-Type: application/json` ed `Accept: {acceptedMcpMedia}`:

{handshakeMessages}

1. `initialize` returna `result.protocolVersion`. Versiuns sustegnidas: {supportedProtocols}. Sche la versiun dumandada n’è betg sustegnida, propona il server `{preferredProtocol}`. Cuntinuescha mo sche tes client sustegna la versiun returnada.
2. A partir dal segund POST, metta la versiun returnada en `MCP-Protocol-Version`. `notifications/initialized` n’ha nagina `id`; la resposta è HTTP 202 senza cuntegn.
3. `tools/list` returna en `result.tools` ils utensils dal punct d’access tschernì senza exequir in da quels.
