---
title: 'La pasarela: buscar, describir y consultar'
description: 'Cómo acceder a cualquier acción desde Lite sin cargar todos los esquemas.'
section: Conceptos
order: 4
---

Si la herramienta aparece en `{liteUrl}` y conoces sus argumentos, llámala directamente. Si ya conoces la operación de la pasarela, llama a `{queryTool}` con `source`, `operation` y `params`. No hace falta buscarla antes.

## ¿Sabes qué necesitas, pero no qué acción usar?

Busca con `{findActionsTool}`. Este ejemplo usa «Firmenregister», el término alemán para registro mercantil:

{findExample}

La búsqueda devuelve hasta {defaultActionMatches} fichas de acciones por defecto (hasta {maxActionMatches} con `limit`). Mira el campo `call.tool` de la ficha elegida:

- **Herramienta directa** (por ejemplo, `{departuresTool}`): si no conoces sus argumentos, consulta el campo `inputSchema` de esa herramienta en `tools/list`. Después, llámala directamente.
- **Pasarela** (`{queryTool}`): reutiliza `call.source` y `call.operation`. Si necesitas el esquema de parámetros, pasa primero esos dos valores a `{describeTool}`. Ejecuta la operación con sus argumentos en `params`.

La ficha indica cómo ejecutar una acción; todavía no has consultado ninguna empresa.

## ¿No sabes qué fuentes hay?

1. Busca por tema con `{findTool}`. Devuelve hasta {maxSourceMatches} coincidencias; con `browse: true` obtienes todas las que cumplen tus filtros.
2. Comprueba `status`. Una entrada `catalogue_only`, como Lobbywatch, es un enlace de referencia: no se puede consultar desde el MCP. Con `live_only: true` solo verás fuentes con herramientas u operaciones disponibles. No significa que los datos sean recientes.
3. Si la entrada incluye `tools`, usa la herramienta indicada. Si incluye `operations`, pasa el campo `id` como `source` a `{describeTool}` para ver los esquemas de parámetros. Después ejecuta la operación elegida con `{queryTool}`:

{queryExample}

Una misma acción tiene el mismo esquema y los mismos límites en Lite y en `{fullUrl}`. Su [ficha]({docs}/actions/) muestra cómo llamarla; las herramientas principales se invocan igual en ambos.
