---
title: 'Installation dans votre agent'
description: 'Copiez les instructions depuis la page d’accueil ou ajoutez le serveur avec la commande MCP de votre agent.'
section: Premiers pas
order: 2
---

## Méthode rapide

Sur la [page d’accueil]({home}), choisissez votre agent et copiez le prompt. Le prompt demande à votre agent d’essayer la configuration documentée et d’indiquer ce qu’il a pu vérifier. Vous n’avez pas à modifier le JSON.

## Configuration manuelle

Utilisez `{liteUrl}` via Streamable HTTP, sans en-tête ni identifiant. Vous pouvez choisir [Full]({docs}/endpoints/) (`{fullUrl}`) à la place uniquement si votre client charge les outils à la demande.

Si vous avez déjà un fichier JSON ou YAML, ajoutez uniquement l’entrée `swiss-open-data`.

{agents}

## Vérifier la connexion

Essayez le [trajet de Zürich HB à Winterthour]({docs}/swiss-trains/) et vérifiez que votre agent cite la source des horaires.
