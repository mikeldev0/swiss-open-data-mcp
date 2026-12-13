---
title: 'La pasarela: buscar, describir y consultar'
description: 'Cómo acceder a cualquier acción desde Lite sin cargar todos los esquemas.'
section: Conceptos
order: 4
---

En `{liteUrl}` solo las herramientas básicas tienen un esquema propio. Para las demás, usa la pasarela.

## Ruta corta

Llama a `swiss_find_actions` con una pregunta en lenguaje natural. Cada ficha incluye la acción, qué devuelve, su cobertura, actualidad y fuente, y cómo ejecutarla:

{findExample}

Si no es una herramienta básica, la ficha indica cómo usar `swiss_query_source` con `source` y `operation`.

## Ruta detallada

1. `swiss_find_sources` ordena las fuentes por tema. Pasa `browse: true` para ver todas las coincidencias.
2. `swiss_describe_source` muestra el enlace, las condiciones y los esquemas de cada operación.
3. `swiss_query_source` ejecuta la operación:

{queryExample}

Se aplican el mismo esquema y los mismos límites que en `{fullUrl}`. Cada [ficha de acción]({docs}/actions/) muestra ambas variantes.
