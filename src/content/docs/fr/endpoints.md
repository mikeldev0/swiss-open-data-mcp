---
title: 'Points d’accès Lite et Full'
description: 'Deux adresses, un catalogue. Lite limite la liste des outils, tandis que Full présente chaque action comme un outil distinct.'
section: Premiers pas
order: 3
---

Les deux points d’accès utilisent Streamable HTTP (`POST`, réponses JSON). Ils donnent accès aux mêmes {actions} actions, mais `tools/list` les présente différemment.

| Adresse     | Outils de lecture | Usage                                                                    |
| ----------- | ----------------- | ------------------------------------------------------------------------ |
| `{liteUrl}` | {tools}           | Tous les clients. Outils de base et passerelle vers les autres actions.  |
| `{fullUrl}` | {fullTools}       | Clients qui chargent les outils à la demande, par exemple par recherche. |

- **Full** : {actions} actions du catalogue + {fullUtilities} utilitaires = **{fullTools} outils de lecture**.
- **Lite** inclut les mêmes utilitaires, mais seules les actions principales ont leur propre outil. La [passerelle]({docs}/gateway/) permet d’exécuter les autres.

Les deux proposent `swiss_find_actions` pour trouver une action, `swiss_catalog_search` pour rechercher des jeux de données et `swiss_open_dataset_records` pour lire les enregistrements des portails compatibles.

**Retour facultatif.** `swiss_send_feedback` ajoute un outil à chaque liste : {toolsWithFeedback} pour Lite et {fullToolsWithFeedback} pour Full. Cet outil envoie un rapport et ne compte donc ni comme action du catalogue ni comme outil de lecture.

**Sources.** Sur les {sources} sources répertoriées, {live} sont consultables directement. Les autres figurent au catalogue à titre indicatif.

## Lite

L’agent ne charge que le schéma nécessaire et préserve son contexte. Les outils de base répondent directement aux questions courantes :

{coreTools}

Pour les autres actions, consultez [la passerelle]({docs}/gateway/).

| Outil                   | Fonction                                                        |
| ----------------------- | --------------------------------------------------------------- |
| `swiss_find_sources`    | Classe les sources par pertinence.                              |
| `swiss_describe_source` | Présente les conditions, opérations et paramètres d’une source. |
| `swiss_query_source`    | Exécute une opération d’une source active.                      |

## Full

Chaque action dispose de son propre outil et de son schéma. Si le client ne diffère pas leur chargement, tous les schémas occupent le contexte de l’agent dès le départ. Le prompt d’installation le vérifie et choisit pour vous.
