---
title: Horaires des trains suisses avec Claude Code ou Codex
description: Trouvez les prochains trains de Zürich HB à Winterthour. Demandez la voie, les retards signalés et la source des horaires.
section: Exemples
order: 7
---

## Connecter Swiss Open Data MCP

Si le serveur est déjà connecté, passez à l’étape suivante. Sinon, lancez la commande de votre client dans un terminal et ouvrez une nouvelle session. Aucune clé API n’est nécessaire.

**Claude Code**

{quickStart}

**Codex**

{codexStart}

## Demander les trois prochaines liaisons

> Utilise Swiss Open Data MCP pour trouver les trois prochaines liaisons de Zürich HB à Winterthur. Indique les heures de départ et d’arrivée en heure suisse, la voie et les retards signalés. Ajoute un lien vers la source.

Pour un trajet entre deux gares, utilisez [`swiss_transport_connections`]({docs}/actions/swiss_transport_connections/). Pour le tableau des départs d’une seule gare, utilisez [`swiss_departures`]({docs}/actions/swiss_departures/).

Utilisez des noms ou des identifiants d’arrêts publics plutôt que des adresses privées ou des coordonnées. [Opendata.ch](https://transport.opendata.ch/privacy.html) conserve les URL complètes des requêtes, paramètres compris, pendant 30 jours. Le service publie pendant 35 jours la liste des tableaux horaires et des trajets demandés, sans les associer à leurs auteurs. La démo ferroviaire interroge toujours les mêmes arrêts publics : Zürich HB et Winterthur.

{trainRecording}

Une arrivée juste après minuit peut tomber le lendemain. Vérifiez aussi la date. Si le retard n’est pas indiqué, le fournisseur n’a pas transmis cette information. Cela ne garantit pas que le train est à l’heure.
