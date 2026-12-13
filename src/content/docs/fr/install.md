---
title: 'Installation dans votre agent'
description: 'Copiez les instructions depuis la page d’accueil ou ajoutez le serveur avec la commande MCP de votre agent.'
section: Premiers pas
order: 2
---

## Méthode rapide

Sur la [page d’accueil]({home}), choisissez votre agent et copiez le prompt. Il vérifie sa version, ajoute le serveur et vous indique comment le recharger. Vous n’avez pas à modifier le JSON.

## Configuration manuelle

Ajoutez `{liteUrl}` comme serveur MCP distant via Streamable HTTP. Aucun en-tête personnalisé ni identifiant requis.

{agents}

Connectez un seul point d’accès. N’utilisez `{fullUrl}` que si votre client charge les outils à la demande. Voir [Lite et Full]({docs}/endpoints/).

## Vérifier la connexion

Demandez à votre agent quels outils il trouve sur `swiss-open-data`, puis posez une question qui en dépend, par exemple les prochains départs de votre gare.
