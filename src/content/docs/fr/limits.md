---
title: 'Limites et erreurs'
description: 'Limites de fonctionnement du service et messages reçus par un agent en cas d’échec.'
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

| État  | Motif                                                  |
| ----- | ------------------------------------------------------ |
| `403` | L’en-tête `Origin` indique un autre site.              |
| `405` | La méthode n’est pas `POST`.                           |
| `413` | Le corps dépasse la limite.                            |
| `429` | Trop de requêtes depuis votre IP. Attendez une minute. |

## Erreurs des outils

Même avec HTTP 200, vérifiez d’abord si la réponse contient une erreur JSON-RPC (`error`). Si elle contient un champ `result`, vérifiez `result.isError`. Exemples d’erreurs des outils :

- Si les arguments ne respectent pas le schéma, corrigez-les selon le message de validation puis réessayez.
- `Provider HTTP <status>` : le fournisseur a renvoyé une erreur.
- `Result too large; lower the limit` : le résultat est trop volumineux.
- `The upstream data could not be retrieved. Retry later or visit the source directly.` : autre panne, par exemple un délai dépassé.

Le serveur ne remplace jamais une réponse manquante par des données inventées.
