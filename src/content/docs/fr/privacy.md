---
title: Confidentialité et conditions d’utilisation
description: 'Ce que le service traite, ce que contiennent les métriques privées et comment utiliser les données publiques.'
searchTerms: cookies télémétrie statistiques suivi
section: Concepts
order: 6.5
---

Swiss Open Data MCP est une interface indépendante en lecture seule vers les données publiques suisses, exploitée par Mikel Echeverria. Ce n’est pas un service gouvernemental et aucun compte n’est nécessaire. Consultez des lieux et des organisations publics, et non des adresses privées, des données personnelles ou des secrets.

## Métriques techniques privées

Les quatre points d’accès MCP publics Lite, Full, Claude et OpenAI enregistrent uniquement les événements techniques nécessaires pour diagnostiquer les pannes, mesurer la latence et calculer les taux d’erreur. Ils ne suivent ni les visites du site ni les requêtes vers le Worker de test isolé de Muse. Un exemple en direct sur le site ou une connexion personnelle de Muse compte cependant comme un appel s’il utilise un point d’accès MCP public. Les statistiques réseau et de zone propres à Cloudflare sont distinctes de ces métriques applicatives. Le site n’installe aucun script d’analyse et n’utilise aucun cookie pour compter les visites. Selon l’offre souscrite, Cloudflare peut afficher à l’opérateur des statistiques de trafic agrégées ; il ne s’agit pas d’un décompte de personnes uniques.

Une métrique ne peut contenir que :

- Le nom de l’outil enregistré et, lorsqu’une action enregistrée est identifiée, l’identifiant de la source du catalogue défini par le serveur.
- Le profil MCP, le type d’événement (outil ou rejet HTTP), l’état du résultat et une catégorie d’erreur prédéfinie.
- La durée en millisecondes, le statut HTTP du point d’accès et, le cas échéant, le statut HTTP du fournisseur.

Cloudflare ajoute un horodatage. Ces métriques ne contiennent **aucun** argument de requête, texte de recherche, coordonnée, URL, contenu de résultat, adresse IP, en-tête, identifiant d’utilisateur ou de requête, libellé d’intention, texte d’erreur ou trace de pile.

Seules les personnes disposant d’un accès autorisé aux analyses du compte Cloudflare peuvent consulter ce jeu de données non public. [Cloudflare Workers Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/) conserve ces événements trois mois et peut les échantillonner. Ces données servent à diagnostiquer les pannes et à améliorer la fiabilité du service, pas à reconstituer les activités individuelles des utilisateurs.

## Requêtes et fournisseurs

Le service ne conserve pas d’historique des requêtes ni de journal de leur contenu. Cloudflare traite les métadonnées de connexion, dont l’adresse IP de connexion pour prévenir les abus. Chaque fournisseur reçoit uniquement les données nécessaires à son opération. Votre client MCP, Cloudflare et les fournisseurs peuvent traiter ou conserver séparément des informations selon leurs propres politiques ; les restrictions imposées à nos métriques techniques n’y changent rien.

Par exemple, [Opendata.ch](https://transport.opendata.ch/privacy.html) conserve les URL complètes des requêtes et leurs paramètres pendant 30 jours et publie les tableaux horaires et trajets demandés, sans les associer à leurs auteurs, pendant 35 jours. Utilisez des arrêts publics et évitez les trajets sensibles.

Sur Lite et Full, l’outil distinct et facultatif `swiss_send_feedback` transmet un rapport à Braintrust uniquement avec l’autorisation explicite de l’utilisateur ; l’opérateur peut recevoir une notification par e-mail. Les requêtes hébergées ordinaires n’envoient pas de traces à Braintrust. Claude et OpenAI ne proposent pas d’outil de retour d’information.

## Conditions d’utilisation

Respectez les règles d’attribution et de réutilisation des sources originales. La [licence logicielle MIT](https://github.com/mikeldev0/swiss-open-data-mcp/blob/main/LICENSE) ne couvre pas les données de tiers. Le débit des requêtes est limité ; les résultats peuvent être retardés, incomplets ou indisponibles. Vérifiez les horodatages et consultez les fournisseurs d’origine pour obtenir des informations de référence et les alertes officielles. Voir [Actualité et citations](/fr/docs/freshness/) et [Limites et erreurs](/fr/docs/limits/).

Les documents existants des connecteurs décrivent leur périmètre respectif :

- [Politique de confidentialité de Claude](/claude-privacy.txt)
- [Politique de confidentialité d’OpenAI](/plugin-privacy.txt) et [conditions d’utilisation](/plugin-terms.txt)
- [Politique de confidentialité du test isolé de Muse](/muse-privacy.txt) et [conditions d’utilisation](/muse-terms.txt)

Pour toute question sur le service, contactez le responsable via [GitHub](https://github.com/mikeldev0/swiss-open-data-mcp/issues). Les tickets sont publics ; n’y communiquez pas d’informations privées.
