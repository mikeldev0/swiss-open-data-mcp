---
title: 'Actualidad y citas'
description: 'Cómo saber cuándo se observó un dato y citar la fuente que lo publicó.'
section: Conceptos
order: 5
---

Las herramientas que consultan una fuente devuelven los datos junto con su procedencia, como en este ejemplo. Las herramientas de descubrimiento describen el catálogo y no tienen por qué devolver esos campos.

{envelope}

## Actualidad

| Etiqueta    | Significado                                                                                                            |
| ----------- | ---------------------------------------------------------------------------------------------------------------------- |
| `live`      | Fuente pensada para informar de la situación actual; algunas lecturas pueden ser antiguas.                             |
| `published` | Valor publicado o última lectura disponible cuando una fuente en directo avisa de que sus datos están desactualizados. |
| `estimated` | Cálculo o estimación, como la hora del amanecer o una tarifa orientativa.                                              |

Fíjate en cuándo se hizo la medición, no en cuándo hiciste la consulta. En la caché, `fetched_at` indica cuándo recuperó los datos el servidor. Si no consta cuándo se midió un dato, se desconoce su antigüedad. Ten en cuenta `stale_reason` si aparece: cada fuente tiene su propio umbral.

{observationGuide}

### Aparcamientos de Zúrich: ejemplo ficticio, no son datos en directo

Imagina que consultas a las 10:00 UTC. El aparcamiento A notificó 8 plazas a las 09:55 (`published_utc`, `stale: false`); el último dato de B fue de 2 plazas a las 05:00 (`stale: true`). Puedes decir: «A notificó 8 plazas a las 09:55; no sabemos cuántas quedan ahora en B». Aunque el resultado indique `live`, una página puede contener solo lecturas antiguas: la lectura reciente puede estar en otra parte de la fuente.

## Cobertura

Los datos municipales solo cubren su ámbito local, como Basilea-Ciudad o la ciudad de Zúrich. No los presentes como datos nacionales.

El portal oficial de datos abiertos de Basilea-Ciudad ha publicado [una ficha de Swiss Open Data MCP](https://data.bs.ch/explore/assets/swiss-open-data-mcp/) como ejemplo de reutilización de sus datos sobre aseos públicos. El proyecto es independiente del cantón.

Open Data Zürich incluye Swiss Open Data MCP en su [página sobre servidores MCP para el catálogo de datos abiertos de la ciudad](https://www.stadt-zuerich.ch/de/politik-und-verwaltung/statistik-und-daten/open-government-data/anwendungen/anwendungen-2026/ckan-mcp-server.html). El proyecto es independiente de la ciudad.

## Cómo citar

Incluye `source` y la actualidad en cada respuesta. Cada proveedor conserva su licencia y sus condiciones. Comprueba las salidas en la fuente original antes de viajar.

Si se incluye `attribution`, conserva su contenido tal cual.
