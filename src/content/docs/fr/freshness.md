---
title: 'Actualité et citations'
description: 'Comment dater une observation et citer la source qui l’a publiée.'
section: Concepts
order: 5
---

Les actions qui consultent une source renvoient les données et leur provenance, comme dans cet exemple. Les outils de découverte décrivent le catalogue et ne renvoient pas nécessairement ces champs.

{envelope}

## Actualité

| Mention     | Signification                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------------- |
| `live`      | Flux destiné à décrire la situation actuelle ; certains relevés peuvent être anciens.                               |
| `published` | Valeur publiée ou dernier relevé disponible lorsqu’une source en temps réel signale que ses données sont anciennes. |
| `estimated` | Calcul ou modélisation, comme l’heure du lever du soleil ou une estimation du prix d’un billet.                     |

Consultez l’heure de l’observation, et non celle de votre requête. Dans le cache, `fetched_at` indique quand le serveur a récupéré les données. Sans heure d’observation, leur ancienneté est inconnue. Tenez compte de `stale_reason` si ce champ est présent ; le seuil dépend de la source.

{observationGuide}

### Parkings à Zurich : exemple fictif, pas de données en direct

Supposons une requête à 10:00 UTC. Le parking A a signalé 8 places à 09:55 (`published_utc`, `stale: false`) ; le dernier relevé du parking B indiquait 2 places à 05:00 (`stale: true`). Dites : « A a signalé 8 places à 09:55 ; le nombre actuel de places dans B est inconnu. » Même si le résultat indique `live`, une page peut ne contenir que des relevés anciens : le relevé récent peut se trouver ailleurs dans le flux.

## Couverture

Les données communales concernent uniquement leur territoire, par exemple Bâle-Ville ou la ville de Zurich. Ne les présentez pas comme des données nationales.

Le portail officiel des données ouvertes de Bâle-Ville [présente Swiss Open Data MCP](https://data.bs.ch/explore/assets/swiss-open-data-mcp/) comme exemple de réutilisation de son jeu de données sur les toilettes publiques. Le projet est indépendant du canton.

Open Data Zürich mentionne Swiss Open Data MCP sur sa [page consacrée aux serveurs MCP pour le catalogue de données ouvertes de la ville](https://www.stadt-zuerich.ch/de/politik-und-verwaltung/statistik-und-daten/open-government-data/anwendungen/anwendungen-2026/ckan-mcp-server.html). Le projet est indépendant de la ville.

## Citation

Citez `source` et précisez l’actualité des données. Chaque fournisseur conserve sa licence et ses conditions. Vérifiez les départs auprès de la source avant de voyager.

Si `attribution` est présent, reproduisez sa valeur sans la modifier.
