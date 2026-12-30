---
title: 'Installation dans votre agent'
description: 'Choisissez un connecteur pour Claude, ChatGPT ou Meta Muse, ou configurez Lite ou Full dans votre agent de programmation.'
searchTerms: installer configurer connecter
section: Premiers pas
order: 2
---

## Méthode rapide

Pour [Claude](#claude) et [ChatGPT](#chatgpt), suivez les étapes ci-dessous, pas les prompts de Claude Code ou Codex. Si votre agent figure dans le sélecteur de la [page d’accueil]({home}), collez-y le prompt correspondant. L’agent essaiera la configuration et vous indiquera ce qu’il a pu vérifier.

## Applications de chat

Utilisez une seule connexion par application. Si {siteName} est déjà connecté, vérifiez les outils disponibles avant d’ajouter une connexion. [Comparer les profils]({docs}/endpoints/).

### Claude

Ouvrez le [connecteur communautaire {siteName}]({claudeListing}) dans Claude. Vérifiez les outils et choisissez **Connecter** ou **Installer**. Votre équipe devra peut-être d’abord autoriser le connecteur. Aucun prompt ni aucune URL à coller.

Si la fiche est inaccessible et que votre espace de travail autorise les connecteurs personnalisés, ajoutez plutôt `{claudeUrl}` manuellement. Pour le terminal, consultez [Claude Code](#claude-code).

**Répertoire ({directoryCheck}) :** la fiche publique affichait {claudeListed} outils. Le serveur `{claudeUrl}` annonce {claudeTools} outils en lecture seule, mais votre chat peut en afficher moins.

### ChatGPT

Ouvrez [Swiss Open Data dans le répertoire de ChatGPT]({chatgptListing}) pour le connecter à votre chat. La version publiée du plugin est la {chatgptListedVersion}.

**Configuration manuelle (alternative)**

Si votre espace de travail [autorise les serveurs MCP personnalisés]({chatgptSetup}), ouvrez **Plugins → + → Add custom MCP server** dans ChatGPT sur le web. Nommez le serveur **{siteName}** et entrez cette URL sans authentification :

```text
{chatgptUrl}
```

1. Lisez l’avertissement. Si vous acceptez, choisissez **Create as a plugin** et vérifiez les outils détectés. Ce point d’accès annonce {chatgptTools} outils en lecture seule.
2. Choisissez **Install**. Installer ce plugin personnalisé ne le publie pas dans le répertoire public.
3. Ouvrez un nouveau chat, tapez `@`, sélectionnez **{siteName}** et [vérifiez la connexion en recherchant Berne](#vérifier-la-connexion).

{chatApps}

## Agents de programmation

Utilisez `{liteUrl}` via Streamable HTTP, sans clé API ni en-têtes HTTP personnalisés. Vous pouvez choisir [Full]({docs}/endpoints/) (`{fullUrl}`) à la place uniquement si votre client charge les outils à la demande.

Si vous avez déjà un fichier JSON ou YAML, ajoutez uniquement l’entrée `swiss-open-data`.

{agents}

## Vérifier la connexion

Dans un nouveau chat, demandez :

<!-- agent-prompt -->

> Cherche la localité de Bern avec {siteName} et cite la source, sans recherche web.

<!-- /agent-prompt -->

Vérifiez que l’application a appelé `{geoSearchTool}`. Une panne du fournisseur ne justifie pas l’ajout d’un deuxième connecteur.
