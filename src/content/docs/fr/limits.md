---
title: 'Limites et erreurs'
description: 'Limites de fonctionnement du service et messages reçus par un agent en cas d’échec.'
searchTerms: HTTP 200 400 403 405 413 429 503 Retry-After
section: Concepts
order: 6
---

## Limites

| Limite                          | Valeur                                                                      |
| ------------------------------- | --------------------------------------------------------------------------- |
| Requêtes par IP                 | {rateLimit} par minute, puis `429` avec `Retry-After: {retryAfterSeconds}`  |
| Corps de la requête             | {requestKiB} Kio, puis `413`                                                |
| Délai de réponse du fournisseur | {providerSeconds} s (requêtes de tableaux STAT-TAB : {tableQuerySeconds} s) |
| Réponse du fournisseur          | {providerMB} Mo (fichiers des votations fédérales : {voteFileMB} Mo)        |
| Taille du résultat              | {resultChars} caractères                                                    |

Le délai s’applique à chaque requête au fournisseur, pas à l’appel complet. En cas d’échec temporaire, la recherche d’itinéraires peut être relancée, mais jamais la demande de tarif.

Le paramètre `limit` de chaque action indique le nombre d’éléments autorisé.

- Si `total_matching_records` ou `total_count` vaut `null`, la source ne donne pas de total fiable : si l’action accepte `offset`, paginez jusqu’à recevoir moins de lignes que `limit`.

## Erreurs HTTP

| État  | Motif                                                                                  |
| ----- | -------------------------------------------------------------------------------------- |
| `400` | Requête non valide, par exemple un lot de messages JSON-RPC.                           |
| `403` | L’en-tête `Origin` indique un autre site.                                              |
| `405` | La méthode n’est pas `POST`.                                                           |
| `413` | Le corps dépasse la limite.                                                            |
| `429` | Trop de requêtes depuis votre IP. Attendez une minute.                                 |
| `503` | Le limiteur de requêtes du serveur MCP est indisponible ; l’outil n’a pas été exécuté. |

## Erreurs des outils

HTTP 200 signifie que le serveur MCP a répondu à la requête, pas que l’outil a obtenu les données. En revanche, si la requête est rejetée au niveau HTTP, par exemple avec un code 429 pour excès de requêtes, l’outil n’est pas exécuté.

Dans la réponse JSON-RPC, un champ `error` à la racine indique une erreur de protocole. Si la réponse contient plutôt un `result`, `result.isError: true` indique que l’outil a échoué. Par exemple, si le fournisseur de données renvoie HTTP 503, le serveur MCP peut répondre avec HTTP 200 et une erreur d’outil. Le statut 503 vient du fournisseur, pas du serveur MCP.

Exemples d’erreurs des outils :

- Si les arguments ne respectent pas le schéma, corrigez-les selon le message de validation puis réessayez.
- `Provider HTTP <status>` : le fournisseur a renvoyé une erreur.
- `Result too large; lower the limit` : le résultat est trop volumineux.
- `The upstream data could not be retrieved. Retry later or visit the source directly.` : autre panne, par exemple un délai dépassé.

Le serveur ne remplace jamais une réponse manquante par des données inventées.
