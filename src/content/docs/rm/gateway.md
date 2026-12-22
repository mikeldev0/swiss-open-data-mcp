---
title: 'La porta d’access: tschertgar, descriver e consultar'
description: 'Co acceder a mintga acziun cun Lite senza chargiar tut ils schemas.'
section: Noziuns da basa
order: 4
---

Sche l’utensil figurescha sin `{liteUrl}` e ti enconuschas ses arguments, cloma el directamain. Sche ti enconuschas gia l’operaziun da la porta d’access, cloma `swiss_query_source` cun `source`, `operation` e `params`. Ti na stos betg tschertgar ordavant.

## Ti enconuschas l’incumbensa, ma betg l’acziun?

Tschertga cun `swiss_find_actions`. Quest exempel dovra «Firmenregister», il pled tudestg per il register da commerzi:

{findExample}

La tschertga mussa per ordinari fin a trais cartas d’acziuns (fin a diesch cun `limit`). Guarda il champ `call.tool` da la carta tschernida:

- **Utensil direct** (per exempel `swiss_departures`): sche ti na conuschas betg ils arguments, guarda il champ `inputSchema` da quest utensil en `tools/list`. Cloma alura l’utensil directamain.
- **Porta d’access** (`swiss_query_source`): surpiglia `call.source` e `call.operation`. Sche ti dovras il schema dals parameters, transmetta l’emprim questas duas valurs a `swiss_describe_source`. Exequescha l’operaziun cun ils arguments en `params`.

La carta mussa co clamar in’acziun; ella n’è betg in’endataziun dal register da commerzi.

## Tge funtaunas datti?

1. Tschertga tenor tema cun `swiss_find_sources`. Ti survegns fin a tschintg resultats; cun `browse: true` survegns ti tut ils resultats che correspundan a tes filters.
2. Controllescha `status`. In’endataziun cun `catalogue_only`, sco Lobbywatch, è ina colliaziun da referenza; ti na pos betg consultar quella funtauna via MCP. Cun `live_only: true` vesas ti mo funtaunas cun utensils u operaziuns disponiblas. Quai na di nagut davart la vegliadetgna da las datas.
3. Sche l’endataziun cuntegna `tools`, dovra l’utensil inditgà. Sch’ella cuntegna `operations`, transmetta sia `id` sco `source` a `swiss_describe_source` per vesair ils schemas dals parameters. Exequescha alura l’operaziun tschernida cun `swiss_query_source`:

{queryExample}

Per la medema acziun valan ils medems schemas e las medemas limitas sin Lite e sin `{fullUrl}`. La [pagina d’acziun]({docs}/actions/) mussa co la clamar; ils utensils principals vegnan clamads tuttina sin omadus.
