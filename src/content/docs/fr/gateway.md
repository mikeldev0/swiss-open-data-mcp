---
title: 'La passerelle : trouver, décrire, interroger'
description: 'Accédez à toutes les actions depuis Lite sans charger tous les schémas.'
section: Concepts
order: 4
---

Si l’outil figure sur `{liteUrl}` et que vous connaissez ses arguments, appelez-le directement. Si vous connaissez déjà l’opération de la passerelle, appelez `swiss_query_source` avec `source`, `operation` et `params`. Aucune recherche préalable n’est nécessaire.

## Vous connaissez la tâche, mais pas l’action ?

Cherchez avec `swiss_find_actions`. Cet exemple utilise « Firmenregister », le terme allemand pour le registre du commerce :

{findExample}

La recherche renvoie jusqu’à trois fiches d’action par défaut (jusqu’à dix avec `limit`). Consultez le champ `call.tool` de la fiche retenue. S’il désigne un outil direct, appelez-le avec ses arguments. S’il indique `swiss_query_source`, reprenez `call.source` et `call.operation` et passez les arguments dans `params`. Si vous ne connaissez pas les paramètres attendus, interrogez d’abord `swiss_describe_source` pour cette source et cette opération. La fiche décrit une action, pas une entreprise du registre.

## Quelles sources sont disponibles ?

1. Cherchez par thème avec `swiss_find_sources`. L’outil renvoie jusqu’à cinq résultats ; `browse: true` renvoie tous ceux qui correspondent à vos filtres.
2. Vérifiez `status`. Une entrée `catalogue_only`, comme Lobbywatch, offre un lien de référence ; elle ne peut pas être interrogée via le MCP. Avec `live_only: true`, vous ne retenez que les sources dotées d’un outil ou d’une opération, quelle que soit l’ancienneté des données.
3. Si l’entrée contient `tools`, utilisez l’outil indiqué. Si elle contient `operations`, transmettez son `id` comme `source` à `swiss_describe_source` pour obtenir les schémas des paramètres. Exécutez ensuite l’opération choisie avec `swiss_query_source` :

{queryExample}

Une action utilise le même schéma et les mêmes limites sur Lite et `{fullUrl}`. Sa [fiche]({docs}/actions/) indique comment l’appeler ; l’appel d’un outil principal est identique sur les deux points d’accès.
