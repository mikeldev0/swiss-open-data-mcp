---
title: 'Introduction'
description: 'Un serveur MCP gratuit pour les données publiques suisses. Trouvez une action et interrogez sa source. L’envoi de commentaires reste facultatif.'
section: Premiers pas
order: 1
---

Swiss Open Data MCP est un serveur [Model Context Protocol](https://modelcontextprotocol.io). Une seule connexion permet à votre agent de consulter les horaires, les lieux, la météo, les cours d’eau, les statistiques de la BNS, le droit fédéral et les catalogues de données ouvertes. Aucun compte ni clé d’API nécessaire.

## Fonctionnalités

- **{actions} actions** testées auprès de leurs fournisseurs publics. Voir [toutes les actions]({docs}/actions/).
- **Lite et Full** partagent un catalogue : `{liteUrl}` propose {tools} outils de lecture, `{fullUrl}` en propose {fullTools}. [Comment choisir]({docs}/endpoints/).
- **Citer un résultat.** Pour les données d’un fournisseur, utilisez les indications de source, de couverture et d’actualité jointes au résultat. Une fiche du catalogue décrit une action ou une source, pas une mesure. Voir [actualité et citations]({docs}/freshness/).

## Démarrage rapide

- **Application de chat :** suivez le guide pour [Claude]({docs}/install/#claude), [ChatGPT]({docs}/install/#chatgpt) ou [Meta Muse]({docs}/install/#meta-muse). Pas besoin de terminal.
- **Agent de programmation :** suivez les instructions en ligne de commande pour [Claude Code]({docs}/install/#claude-code) ou [Codex]({docs}/install/#codex). Le [guide d’installation]({docs}/install/) présente les autres clients.

Une fois la connexion établie, demandez par exemple : « Quels trains partent de Zürich HB dans les prochaines minutes ? »

## Pour les agents

Remplacez la barre oblique finale d’une adresse par `.md` pour accéder au Markdown, par exemple [{docs}/actions/swiss_departures.md]({docs}/actions/swiss_departures.md). [/llms.txt](/llms.txt) contient l’index en anglais et [{llmsFull}]({llmsFull}) toutes les pages en français.
