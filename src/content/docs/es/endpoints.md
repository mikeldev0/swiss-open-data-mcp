---
title: 'Lite y Full'
description: 'Dos direcciones, un catálogo. Lite ofrece una lista breve de herramientas y Full expone cada acción por separado.'
section: Primeros pasos
order: 3
---

Ambas usan Streamable HTTP (`POST` y respuestas JSON) y permiten las mismas {actions} acciones. Solo cambia el resultado de `tools/list`.

| Dirección   | Herramientas | Cuándo usarla                                                                         |
| ----------- | ------------ | ------------------------------------------------------------------------------------- |
| `{liteUrl}` | {tools}      | Con cualquier cliente. Incluye herramientas básicas y una pasarela para el resto.     |
| `{fullUrl}` | {fullTools}  | Con clientes que cargan herramientas MCP bajo demanda, por ejemplo mediante búsqueda. |

La tabla cuenta solo las herramientas de lectura. Con `swiss_send_feedback` activado, `tools/list` devuelve {toolsWithFeedback} herramientas en Lite y {fullToolsWithFeedback} en Full.

Puedes consultar {live} de las {sources} fuentes del catálogo. Las demás solo figuran como referencia.

## Lite

El agente solo carga el esquema que necesita y ahorra contexto. Las herramientas básicas responden directamente a las preguntas frecuentes:

{coreTools}

Para el resto, consulta [cómo usar la pasarela]({docs}/gateway/).

| Herramienta             | Función                                                          |
| ----------------------- | ---------------------------------------------------------------- |
| `swiss_find_actions`    | Encuentra acciones que responden a una pregunta.                 |
| `swiss_find_sources`    | Ordena las fuentes por relevancia.                               |
| `swiss_describe_source` | Muestra las condiciones, operaciones y parámetros de una fuente. |
| `swiss_query_source`    | Ejecuta una operación de una fuente activa.                      |

## Full

Cada acción tiene su propia herramienta y esquema. Si el cliente no aplaza la carga hasta que haga falta, todos los esquemas ocupan contexto desde el inicio. El prompt de instalación lo comprueba y elige por ti.
