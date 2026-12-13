---
title: 'Points d’accès Lite et Full'
description: 'Deux adresses, un catalogue. Lite limite la liste des outils, tandis que Full présente chaque action comme un outil distinct.'
section: Premiers pas
order: 3
---

Les deux utilisent Streamable HTTP (`POST`, réponses JSON) et donnent accès aux mêmes {actions} actions. Seul le résultat de `tools/list` change.

| Adresse     | Outils      | Usage                                                                    |
| ----------- | ----------- | ------------------------------------------------------------------------ |
| `{liteUrl}` | {tools}     | Tous les clients. Outils de base et passerelle vers les autres actions.  |
| `{fullUrl}` | {fullTools} | Clients qui chargent les outils à la demande, par exemple par recherche. |

Le tableau compte uniquement les outils de lecture. Si `swiss_send_feedback` est activé, `tools/list` renvoie {toolsWithFeedback} outils sur Lite et {fullToolsWithFeedback} sur Full.

Sur les {sources} sources répertoriées, {live} sont consultables directement. Les autres figurent au catalogue à titre indicatif.

## Lite

L’agent ne charge que le schéma nécessaire et préserve son contexte. Les outils de base répondent directement aux questions courantes :

{coreTools}

Pour les autres actions, consultez [la passerelle]({docs}/gateway/).

| Outil                   | Fonction                                                        |
| ----------------------- | --------------------------------------------------------------- |
| `swiss_find_actions`    | Trouve les actions qui répondent à une question.                |
| `swiss_find_sources`    | Classe les sources par pertinence.                              |
| `swiss_describe_source` | Présente les conditions, opérations et paramètres d’une source. |
| `swiss_query_source`    | Exécute une opération d’une source active.                      |

## Full

Chaque action dispose de son propre outil et de son schéma. Si le client ne diffère pas leur chargement, tous les schémas occupent le contexte de l’agent dès le départ. Le prompt d’installation le vérifie et choisit pour vous.
