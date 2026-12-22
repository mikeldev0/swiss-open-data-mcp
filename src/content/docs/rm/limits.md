---
title: 'Limitas e sbagls'
description: 'Tge limitas che protegian il servetsch e tge che l’agent survegn sch’ina dumonda na reussescha betg.'
section: Noziuns da basa
order: 6
---

## Limitas

| Limita                          | Valur                                                                      |
| ------------------------------- | -------------------------------------------------------------------------- |
| Dumondas per IP                 | {rateLimit} per minuta, lura `429` cun `Retry-After: {retryAfterSeconds}`  |
| Cuntegn da la dumonda           | {requestKiB} KiB, lura `413`                                               |
| Temp da resposta dal purschider | {providerSeconds} s (dumondas da tabellas STAT-TAB: {tableQuerySeconds} s) |
| Resposta dal purschider         | {providerMB} MB (datotecas da votaziuns federalas: {voteFileMB} MB)        |
| Grondezza dal resultat          | {resultChars} caracters                                                    |

Il temp da spetga vala per mintga dumonda al purschider, betg per l’entira acziun. En cas da sbagls temporars po il server repeter la tschertga da colliaziuns, ma mai la dumonda dal pretsch.

Il parameter `limit` da mintga acziun inditgescha quants elements ch’ella po returnar.

- Sche `total_matching_records` u `total_count` è `null`, na dat la funtauna nagin total fidaivel: sche l’acziun accepta `offset`, va vinavant pagina per pagina enfin che vegnan damain lingias che `limit`.

## Sbagls HTTP

| Status | Motiv                                               |
| ------ | --------------------------------------------------- |
| `403`  | Il champ `Origin` inditgescha in’autra website.     |
| `405`  | La metoda n’è betg `POST`.                          |
| `413`  | Il cuntegn surpassa la limita.                      |
| `429`  | Memia bleras dumondas da tia IP. Spetga ina minuta. |

## Sbagls dals utensils

Era cun HTTP 200 controllescha l’emprim sch’igl exista in sbagl da JSON-RPC (`error`). Sche la resposta cuntegna `result`, controllescha `result.isError`. Exempels da sbagls dals utensils:

- Sch’ils arguments na correspundan betg al schema, curregia els tenor la communicaziun e prova anc ina giada.
- `Provider HTTP <status>`: il purschider ha returnà in sbagl.
- `Result too large; lower the limit`: il resultat è memia grond.
- `The upstream data could not be retrieved. Retry later or visit the source directly.`: auters sbagls, per exempel in temp da spetga surpassà.

Il server na remplazza mai ina resposta mancanta cun datas inventadas.
