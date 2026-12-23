---
title: Horaires des trains suisses avec Claude Code ou Codex
description: Trouvez les prochains trains de {trainOrigin} à {trainDestination}. Demandez la voie, les retards signalés et la source des horaires.
section: Exemples
order: 7
---

## Connecter {siteName}

Si le serveur est déjà connecté, passez à l’étape suivante. Sinon, lancez la commande de votre client dans un terminal et ouvrez une nouvelle session. Aucune clé API n’est nécessaire.

**Claude Code**

{quickStart}

**Codex**

{codexStart}

## Demander les {trainLimit} prochaines liaisons

<!-- agent-prompt -->

> Utilise {siteName} pour trouver les {trainLimit} prochaines liaisons de {trainOrigin} à {trainDestination}. Indique les heures de départ et d’arrivée en heure suisse, la voie et les retards signalés. Ajoute un lien vers la source.

<!-- /agent-prompt -->

Pour un trajet entre deux gares, utilisez [`{commuteTool}`]({docs}/actions/{commuteTool}/). Pour le tableau des départs d’une seule gare, utilisez [`{departuresTool}`]({docs}/actions/{departuresTool}/).

Utilisez des noms ou des identifiants d’arrêts publics plutôt que des adresses privées ou des coordonnées. [Opendata.ch]({transportPrivacyUrl}) conserve les URL complètes des requêtes, paramètres compris, pendant {transportRequestDays} jours. Le service publie pendant {transportPublicationDays} jours la liste des tableaux horaires et des trajets demandés, sans les associer à leurs auteurs. La démo ferroviaire interroge toujours les mêmes arrêts publics : {trainOrigin} et {trainDestination}.

{trainRecording}

Une arrivée juste après minuit peut tomber le lendemain. Vérifiez aussi la date. Si le retard n’est pas indiqué, le fournisseur n’a pas transmis cette information. Cela ne garantit pas que le train est à l’heure.
