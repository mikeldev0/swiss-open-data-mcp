---
title: 'Points d’accès MCP'
description: 'Comparez Lite, Full et les profils en lecture seule de Claude et ChatGPT.'
section: Premiers pas
order: 3
---

Lite et Full utilisent Streamable HTTP (`POST`, réponses JSON). Ils donnent accès aux mêmes {actions} actions, mais `tools/list` les présente différemment.

| Adresse     | Outils de lecture | Usage                                                                    |
| ----------- | ----------------- | ------------------------------------------------------------------------ |
| `{liteUrl}` | {tools}           | Tous les clients. Outils de base et passerelle vers les autres actions.  |
| `{fullUrl}` | {fullTools}       | Clients qui chargent les outils à la demande, par exemple par recherche. |

- **Full** : {actions} actions du catalogue + {fullUtilities} utilitaires = **{fullTools} outils de lecture**.
- **Lite** inclut les mêmes utilitaires, mais seules les actions principales ont leur propre outil. La [passerelle]({docs}/gateway/) permet d’exécuter les autres.

Les deux proposent `swiss_find_actions` pour trouver une action, `swiss_catalog_search` pour rechercher des jeux de données et `swiss_open_dataset_records` pour lire les enregistrements des portails compatibles.

**Retour facultatif.** Les deux points d’accès proposent en plus `swiss_send_feedback`, qui envoie un rapport et n’est pas en lecture seule. Le tableau ne compte que les outils de lecture : avec le retour activé, `tools/list` renvoie {fullToolsWithFeedback} outils pour Full ({fullTools} outils de lecture plus l’outil de retour) et {toolsWithFeedback} pour Lite ({tools} outils de lecture plus l’outil de retour).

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

## Profils des connecteurs et plugins

`tools/list` décrit les outils du serveur, pas la version approuvée par un répertoire. [Choisissez une installation]({docs}/install/) et vérifiez les outils activés dans votre application.

- **Claude** : `{claudeUrl}` propose {claudeTools} outils en lecture seule.
- **ChatGPT** : `{chatgptUrl}` propose {chatgptTools} outils en lecture seule. Contrairement à Claude, ce profil exclut `swiss_zurich_toilets`.

Ces deux profils excluent la passerelle, `swiss_find_actions` et l’envoi de commentaires. Pour les départs, utilisez l’identifiant publié de l’arrêt (`station_id` : `8503000` pour Zürich HB), pas son nom. Les outils en test ne sont pas inclus.

**Meta Muse** : le [connecteur personnalisé]({docs}/install/#meta-muse) testé utilise Lite en lecture seule. Laissez l’envoi de commentaires désactivé.

## Pour les clients HTTP

Ouvrir un point d’accès dans le navigateur envoie une requête `GET`. Une réponse **405** est normale, pas le signe d’une panne : ces quatre points d’accès acceptent les messages MCP par `POST`, répondent aux requêtes en JSON et ne conservent ni session persistante ni flux d’événements `GET`. Les applications de chat et les SDK MCP gèrent cette initialisation pour vous.

Pour un test en lecture seule, envoyez chaque ligne ci-dessous dans un **POST distinct** à `{liteUrl}`, avec `Content-Type: application/json` et `Accept: {acceptedMcpMedia}` :

{handshakeMessages}

1. `initialize` renvoie `result.protocolVersion`. Versions acceptées : {supportedProtocols}. Si la version demandée n’est pas prise en charge, le serveur propose `{preferredProtocol}`. Ne continuez que si votre client prend en charge la version renvoyée.
2. À partir du deuxième POST, renseignez `MCP-Protocol-Version` avec cette version. `notifications/initialized` n’a pas d’`id` ; la réponse attendue est HTTP 202 sans corps.
3. `tools/list` renvoie les outils du point d’accès choisi dans `result.tools`, sans en appeler aucun.
