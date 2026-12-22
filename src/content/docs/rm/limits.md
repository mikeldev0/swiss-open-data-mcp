---
title: 'Limitas e sbagls'
description: 'Tge limitas che protegian il servetsch e tge che l’agent survegn sch’ina dumonda na reussescha betg.'
searchTerms: HTTP 200 400 403 405 413 429 503 Retry-After
section: Noziuns da basa
order: 6
---

## Limitas

| Limita                          | Valur                                                                      |
| ------------------------------- | -------------------------------------------------------------------------- |
| Dumondas configuradas per IP    | {rateLimit} per minuta                                                     |
| Cuntegn da la dumonda           | {requestKiB} KiB, lura `413`                                               |
| Temp da resposta dal purschider | {providerSeconds} s (dumondas da tabellas STAT-TAB: {tableQuerySeconds} s) |
| Resposta dal purschider         | {providerMB} MB (datotecas da votaziuns federalas: {voteFileMB} MB)        |
| Resultat structurà serialisà    | {resultChars} unitads da code UTF-16                                       |

Ils quatter profils MCP publics partan questa quota. Sche plirs clients sa collian cun la medema adressa IP, vegnan lur dumondas dumbradas ensemen. [Cloudflare](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) applitgescha la limita en moda approximativa a mintga lieu, betg sco quota mundiala exacta per persuna. Tar HTTP 429, spetga uschè ditg sco inditgà en il champ da resposta `Retry-After` (actualmain {retryAfterSeconds} secundas).

Il temp da spetga vala per mintga dumonda al purschider, betg per l’entira acziun. En cas da sbagls temporars po il server repeter la tschertga da colliaziuns, ma mai la dumonda dal pretsch.

Per la grondezza dal resultat quinta JavaScript la lunghezza da `JSON.stringify(structuredContent)`, betg ils bytes transmess via HTTP. La structura JSON-RPC e la copia en text dovran era plazza.

## Clamar ils resultats pagina per pagina

Controllescha il schema d’entrada da l’acziun tschernida. Tschertas acziuns n’acceptan ni `limit` ni `offset`, autras acceptan mo `limit`. Las valurs lubidas varieschan. Sche `total_matching_records` u `total_count` è `null`, na dat la funtauna nagin total fidaivel.

Per exempel accepta [`swiss_alemannic_wikipedia`](/rm/docs/actions/swiss_alemannic_wikipedia/) `limit` dad 1 fin 10 e `offset` da 0 fin 1000. Cun `limit: 10`, dumonda las paginas a las posiziuns 0, 10, 20 e vinavant. Chala cura ch’ina pagina ha main che 10 elements u suenter la posiziun 1000. Sche questa ultima pagina è plaina ed il total n’è betg enconuschent, poi dar ulteriurs resultats: na dumonda betg la posiziun 1010 e na preschenta betg la glista sco cumpletta.

## Sbagls HTTP

| Status | Motiv                                                                                                        |
| ------ | ------------------------------------------------------------------------------------------------------------ |
| `400`  | Dumonda nunvalaivla, per exempel in pachet da messadis JSON-RPC.                                             |
| `403`  | Il champ `Origin` inditgescha in’autra website.                                                              |
| `405`  | La metoda n’è betg `POST`.                                                                                   |
| `413`  | Il cuntegn surpassa la limita.                                                                               |
| `429`  | Memia bleras dumondas da tia IP. Spetga ina minuta.                                                          |
| `503`  | Il servetsch che limitescha las dumondas al server MCP n’è betg disponibel; l’utensil n’è betg vegnì exequì. |

## Sbagls dals utensils

HTTP 200 signifitga ch’il server MCP ha respundì a la dumonda, betg che l’utensil ha survegnì las datas. Sche la dumonda vegn percunter refusada sin il nivel HTTP, per exempel cun il code 429 en cas da memia bleras dumondas, na vegn l’utensil betg exequì.

En la resposta JSON-RPC inditgescha il champ `error` sin il nivel superiur in sbagl da protocol. Sche la resposta cuntegna percunter in `result`, signifitga `result.isError: true` che l’utensil n’ha betg pudì exequir l’acziun. Sche per exempel il purschider da datas returna HTTP 503, po il server MCP tuttina respunder cun HTTP 200 ed in sbagl da l’utensil. Il code 503 deriva dal purschider, betg dal server MCP.

Exempels da sbagls dals utensils:

- Sch’ils arguments na correspundan betg al schema, curregia els tenor la communicaziun e prova anc ina giada.
- `Provider HTTP <status>`: il purschider ha returnà in sbagl.
- `Result too large; lower the limit`: il resultat è memia grond.
- `The upstream data could not be retrieved. Retry later or visit the source directly.`: auters sbagls, per exempel in temp da spetga surpassà.

Il server na remplazza mai ina resposta mancanta cun datas inventadas.
