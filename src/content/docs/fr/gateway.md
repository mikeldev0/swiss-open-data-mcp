---
title: 'La passerelle : trouver, décrire, interroger'
description: 'Accédez à toutes les actions depuis Lite sans charger tous les schémas.'
section: Concepts
order: 4
---

Si l’outil figure sur `{liteUrl}` et que vous connaissez ses arguments, appelez-le directement. Si vous connaissez déjà l’opération de la passerelle, appelez `{queryTool}` avec `source`, `operation` et `params`. Aucune recherche préalable n’est nécessaire.

## Vous connaissez la tâche, mais pas l’action ?

Cherchez avec `{findActionsTool}`. Cet exemple utilise « Firmenregister », le terme allemand pour le registre du commerce :

{findExample}

La recherche renvoie jusqu’à {defaultActionMatches} fiches d’action par défaut (jusqu’à {maxActionMatches} avec `limit`). Consultez le champ `call.tool` de la fiche retenue :

- **Outil direct** (par exemple `{departuresTool}`) : si vous ne connaissez pas ses arguments, consultez le champ `inputSchema` de cet outil dans `tools/list`. Appelez ensuite l’outil directement.
- **Passerelle** (`{queryTool}`) : reprenez `call.source` et `call.operation`. Si vous avez besoin du schéma des paramètres, transmettez d’abord ces deux valeurs à `{describeTool}`. Exécutez l’opération en passant ses arguments dans `params`.

La fiche indique comment appeler une action ; ce n’est pas une fiche d’entreprise du registre.

## Quelles sources sont disponibles ?

1. Cherchez par thème avec `{findTool}`. L’outil renvoie jusqu’à {maxSourceMatches} résultats ; `browse: true` renvoie tous ceux qui correspondent à vos filtres.
2. Vérifiez `status`. Une entrée `catalogue_only`, comme Lobbywatch, offre un lien de référence ; elle ne peut pas être interrogée via le MCP. Avec `live_only: true`, vous ne retenez que les sources dotées d’un outil ou d’une opération, quelle que soit l’ancienneté des données.
3. Si l’entrée contient `tools`, utilisez l’outil indiqué. Si elle contient `operations`, transmettez son `id` comme `source` à `{describeTool}` pour obtenir les schémas des paramètres. Exécutez ensuite l’opération choisie avec `{queryTool}` :

{queryExample}

Une action utilise le même schéma et les mêmes limites sur Lite et `{fullUrl}`. Sa [fiche]({docs}/actions/) indique comment l’appeler ; l’appel d’un outil principal est identique sur les deux points d’accès.
