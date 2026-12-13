---
title: 'La passerelle : trouver, décrire, interroger'
description: 'Accédez à toutes les actions depuis Lite sans charger tous les schémas.'
section: Concepts
order: 4
---

Sur `{liteUrl}`, seuls les outils de base disposent de leur propre schéma. Pour les autres, passez par la passerelle.

## Chemin court

Appelez `swiss_find_actions` avec une question en langage naturel. Chaque fiche présente l’action, son rôle, sa couverture, l’actualité des données, leur source et la façon de l’appeler :

{findExample}

Pour les actions hors outils de base, la fiche indique comment appeler `swiss_query_source` avec `source` et `operation`.

## Chemin détaillé

1. `swiss_find_sources` classe les sources par sujet. Ajoutez `browse: true` pour voir toutes les correspondances.
2. `swiss_describe_source` affiche le lien, les conditions et le schéma de chaque opération.
3. `swiss_query_source` exécute l’opération :

{queryExample}

Les paramètres respectent le même schéma et les mêmes limites que sur `{fullUrl}`. Chaque [fiche d’action]({docs}/actions/) présente les deux méthodes.
