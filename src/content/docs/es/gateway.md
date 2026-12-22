---
title: 'La pasarela: buscar, describir y consultar'
description: 'Cómo acceder a cualquier acción desde Lite sin cargar todos los esquemas.'
section: Conceptos
order: 4
---

Si la herramienta aparece en `{liteUrl}` y conoces sus argumentos, llámala directamente. Si ya conoces la operación de la pasarela, llama a `swiss_query_source` con `source`, `operation` y `params`. No hace falta buscarla antes.

## ¿Sabes qué necesitas, pero no qué acción usar?

Busca con `swiss_find_actions`. Este ejemplo usa «Firmenregister», el término alemán para registro mercantil:

{findExample}

La búsqueda devuelve hasta tres fichas de acciones por defecto (hasta diez con `limit`). Mira el campo `call.tool` de la ficha elegida. Si indica una herramienta directa, llámala con sus argumentos. Si indica `swiss_query_source`, reutiliza `call.source` y `call.operation` y pasa los argumentos en `params`. Si no sabes qué parámetros admite, consulta antes esa fuente y operación con `swiss_describe_source`. La ficha describe una acción; todavía no has consultado ninguna empresa.

## ¿No sabes qué fuentes hay?

1. Busca por tema con `swiss_find_sources`. Devuelve hasta cinco coincidencias; con `browse: true` obtienes todas las que cumplen tus filtros.
2. Comprueba `status`. Una entrada `catalogue_only`, como Lobbywatch, es un enlace de referencia: no se puede consultar desde el MCP. Con `live_only: true` solo verás fuentes con herramientas u operaciones disponibles. No significa que los datos sean recientes.
3. Si la entrada incluye `tools`, usa la herramienta indicada. Si incluye `operations`, pasa el campo `id` como `source` a `swiss_describe_source` para ver los esquemas de parámetros. Después ejecuta la operación elegida con `swiss_query_source`:

{queryExample}

Una misma acción tiene el mismo esquema y los mismos límites en Lite y en `{fullUrl}`. Su [ficha]({docs}/actions/) muestra cómo llamarla; las herramientas principales se invocan igual en ambos.
