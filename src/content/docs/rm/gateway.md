---
title: 'La porta d’access: tschertgar, descriver e consultar'
description: 'Co acceder a mintga acziun cun Lite senza chargiar tut ils schemas.'
section: Noziuns da basa
order: 4
---

Sin `{liteUrl}` han mo ils utensils principals in agen schema. Per ils auters dovra la porta d’access.

## La via curta

Cloma `swiss_find_actions` cun ina dumonda en lingua natirala. Mintga carta inditgescha l’acziun, il resultat, il territori, l’actualitad, la funtauna e co clamar l’acziun:

{findExample}

Sche l’acziun n’è betg in utensil principal, mussa la carta co duvrar `swiss_query_source` cun `source` ed `operation`.

## Pass per pass

1. `swiss_find_sources` ordinescha las funtaunas tenor tema. Dovra `browse: true` per vesair tut ils resultats.
2. `swiss_describe_source` mussa la colliaziun, las cundiziuns ed ils schemas dals parameters da mintga operaziun.
3. `swiss_query_source` exequescha l’operaziun:

{queryExample}

I valan ils medems schemas e las medemas limitas sco sin `{fullUrl}`. Mintga [pagina d’acziun]({docs}/actions/) mussa omaduas variantas.
