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

Ajoutez le serveur avec la commande MCP de votre agent. Pour Claude Code :

{quickStart}

Demandez par exemple « Quels trains partent de Zürich HB dans les prochaines minutes ? ». Le [guide d’installation]({docs}/install/) couvre les autres agents.

## Pour les agents

Remplacez la barre oblique finale d’une adresse par `.md` pour accéder au Markdown, par exemple [{docs}/actions/swiss_departures.md]({docs}/actions/swiss_departures.md). [/llms.txt](/llms.txt) contient l’index en anglais et [{llmsFull}]({llmsFull}) toutes les pages en français.
