---
title: 'Lite e Full'
description: 'Duas adressas, in catalog. Lite porscha ina curta glista d’utensils, Full in utensil per mintga acziun.'
section: Emprims pass
order: 3
---

Omadus dovran Streamable HTTP (`POST` cun respostas JSON) e porschan las medemas {actions} acziuns. Mo il resultat da `tools/list` è different.

| Adressa     | Utensils    | Cura duvrar                                                                              |
| ----------- | ----------- | ---------------------------------------------------------------------------------------- |
| `{liteUrl}` | {tools}     | Cun mintga client. Utensils principals ed ina porta d’access per las ulteriuras acziuns. |
| `{fullUrl}` | {fullTools} | Cun clients che chargian ils utensils sin dumonda, per exempel cun ina tschertga.        |

La tabella quinta mo ils utensils da lectura. Sche `swiss_send_feedback` è activà, returna `tools/list` {toolsWithFeedback} utensils per Lite e {fullToolsWithFeedback} per Full.

Ti pos consultar directamain {live} da las {sources} funtaunas registradas. Las autras èn mo enumeradas en il catalog.

## Lite

L’agent chargia mo il schema necessari e spargna spazi en il context. Ils utensils principals respundan a dumondas frequentas:

{coreTools}

Per las autras acziuns guarda [la porta d’access]({docs}/gateway/).

| Utensil                 | Funcziun                                                               |
| ----------------------- | ---------------------------------------------------------------------- |
| `swiss_find_actions`    | Chatta las acziuns adattadas per ina dumonda.                          |
| `swiss_find_sources`    | Ordinescha las funtaunas tenor relevanza.                              |
| `swiss_describe_source` | Mussa las cundiziuns, las operaziuns ed ils parameters d’ina funtauna. |
| `swiss_query_source`    | Exequescha in’operaziun d’ina funtauna activa.                         |

## Full

Mintga acziun ha in agen utensil ed in agen schema. Sch’il client na chargia betg ils utensils sin dumonda, occupan tut ils schemas spazi en il context gia a l’entschatta. Il prompt d’installaziun controllescha quai e tscherna il punct d’access adattà.
