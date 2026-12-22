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

La tschertga mussa per ordinari fin a trais cartas d’acziuns (fin a diesch cun `limit`). Guarda il champ `call.tool` da la carta tschernida. Sch’el inditgescha in utensil direct, cloma quel cun ses arguments. Sch’el inditgescha `swiss_query_source`, surpiglia `call.source` e `call.operation` e transmetta ils arguments en `params`. Sche ti na conuschas betg ils parameters, dumonda l’emprim `swiss_describe_source` per quella funtauna ed operaziun. La carta descriva in’acziun, betg in’interpresa dal register.

## Tge funtaunas datti?

1. Tschertga tenor tema cun `swiss_find_sources`. Ti survegns fin a tschintg resultats; cun `browse: true` survegns ti tut ils resultats che correspundan a tes filters.
2. Controllescha `status`. In’endataziun cun `catalogue_only`, sco Lobbywatch, è ina colliaziun da referenza; ti na pos betg consultar quella funtauna via MCP. Cun `live_only: true` vesas ti mo funtaunas cun utensils u operaziuns disponiblas. Quai na di nagut davart la vegliadetgna da las datas.
3. Sche l’endataziun cuntegna `tools`, dovra l’utensil inditgà. Sch’ella cuntegna `operations`, transmetta sia `id` sco `source` a `swiss_describe_source` per vesair ils schemas dals parameters. Exequescha alura l’operaziun tschernida cun `swiss_query_source`:

{queryExample}

Per la medema acziun valan ils medems schemas e las medemas limitas sin Lite e sin `{fullUrl}`. La [pagina d’acziun]({docs}/actions/) mussa co la clamar; ils utensils principals vegnan clamads tuttina sin omadus.
