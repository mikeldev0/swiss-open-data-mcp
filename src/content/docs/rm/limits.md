---
title: 'Limitas e sbagls'
description: 'Tge limitas che protegian il servetsch e tge che l’agent survegn sch’ina dumonda na reussescha betg.'
section: Noziuns da basa
order: 6
---

## Limitas

| Limita                          | Valur                                                    |
| ------------------------------- | -------------------------------------------------------- |
| Dumondas per IP                 | {rateLimit} per minuta, lura `429` cun `Retry-After: 60` |
| Cuntegn da la dumonda           | {requestKiB} KiB, lura `413`                             |
| Temp da resposta dal purschider | {providerSeconds} s                                      |
| Resposta dal purschider         | {providerMB} MB                                          |
| Grondezza dal resultat          | {resultChars} caracters                                  |

Il parameter `limit` da mintga acziun inditgescha quants elements ch’ella po returnar.

## Sbagls HTTP

| Status | Motiv                                               |
| ------ | --------------------------------------------------- |
| `403`  | Il champ `Origin` inditgescha in’autra website.     |
| `405`  | La metoda n’è betg `POST`.                          |
| `413`  | Il cuntegn surpassa la limita.                      |
| `429`  | Memia bleras dumondas da tia IP. Spetga ina minuta. |

## Sbagls dals utensils

Sche l’acziun na reussescha betg, survegns ti `isError: true` ed ina communicaziun:

- Sch’ils arguments na correspundan betg al schema, curregia els tenor la communicaziun e prova anc ina giada.
- `Provider HTTP <status>`: il purschider ha returnà in sbagl.
- `Result too large; lower the limit`: il resultat è memia grond.
- `The upstream data could not be retrieved. Retry later or visit the source directly.`: auters sbagls, per exempel in temp da spetga surpassà.

Il server na remplazza mai ina resposta mancanta cun datas inventadas.
