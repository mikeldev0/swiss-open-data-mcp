---
title: 'Puntos de acceso MCP'
description: 'Compara Lite, Full y los perfiles de solo lectura para Claude y ChatGPT.'
section: Primeros pasos
order: 3
---

Lite y Full usan Streamable HTTP (`POST` con respuestas JSON). Permiten las mismas {actions} acciones, pero la lista de herramientas que devuelve `tools/list` es distinta.

| Dirección   | Herramientas de lectura | Cuándo usarla                                                                         |
| ----------- | ----------------------- | ------------------------------------------------------------------------------------- |
| `{liteUrl}` | {tools}                 | Con cualquier cliente. Incluye herramientas básicas y una pasarela para el resto.     |
| `{fullUrl}` | {fullTools}             | Con clientes que cargan herramientas MCP bajo demanda, por ejemplo mediante búsqueda. |

- **Full**: {actions} acciones del catálogo + {fullUtilities} utilidades = **{fullTools} herramientas de lectura**.
- **Lite** ofrece las mismas utilidades, pero solo muestra las acciones principales como herramientas individuales. La [pasarela]({docs}/gateway/) permite ejecutar las demás.

Ambos incluyen `swiss_find_actions` para encontrar una acción, `swiss_catalog_search` para buscar conjuntos de datos y `swiss_open_dataset_records` para leer sus registros en los portales compatibles.

**Feedback opcional.** Ambos puntos de acceso ofrecen además `swiss_send_feedback`, que envía un informe y no es de solo lectura. La tabla solo cuenta herramientas de lectura: con el feedback activado, `tools/list` devuelve {fullToolsWithFeedback} herramientas en Full ({fullTools} de lectura más la herramienta de feedback) y {toolsWithFeedback} en Lite ({tools} de lectura más la herramienta de feedback).

**Fuentes.** Puedes consultar {live} de las {sources} fuentes del catálogo. Las demás solo figuran como referencia.

## Lite

El agente solo carga el esquema que necesita y ahorra contexto. Las herramientas básicas responden directamente a las preguntas frecuentes:

{coreTools}

Para el resto, consulta [cómo usar la pasarela]({docs}/gateway/).

| Herramienta             | Función                                                          |
| ----------------------- | ---------------------------------------------------------------- |
| `swiss_find_sources`    | Ordena las fuentes por relevancia.                               |
| `swiss_describe_source` | Muestra las condiciones, operaciones y parámetros de una fuente. |
| `swiss_query_source`    | Ejecuta una operación de una fuente activa.                      |

## Full

Cada acción tiene su propia herramienta y esquema. Si el cliente no aplaza la carga hasta que haga falta, todos los esquemas ocupan contexto desde el inicio. El prompt de instalación lo comprueba y elige por ti.

## Perfiles de conectores y plugins

`tools/list` indica qué ofrece el servidor, no qué versión ha aprobado un directorio. [Elige cómo instalarlo]({docs}/install/) y comprueba qué herramientas habilita tu aplicación.

- **Claude**: `{claudeUrl}` ofrece {claudeTools} herramientas de solo lectura.
- **ChatGPT**: `{chatgptUrl}` ofrece {chatgptTools} herramientas de solo lectura. A diferencia de Claude, este perfil no incluye `swiss_zurich_toilets`.

Ninguno de los dos incluye la pasarela, `swiss_find_actions` ni el envío de comentarios. Para las salidas usa el ID publicado de la parada (`station_id`: `8503000` para Zürich HB), no el nombre. Las herramientas en pruebas quedan fuera.

**Meta Muse**: el [conector personalizado]({docs}/install/#meta-muse) que se probó usa Lite en modo de solo lectura. Mantén desactivado el envío de comentarios.

## Para clientes HTTP

Al abrir un punto de acceso en el navegador se envía un `GET`. El **405** es normal, no indica una caída: estos cuatro puntos de acceso aceptan mensajes MCP por `POST`, responden a las peticiones con JSON y no mantienen sesiones persistentes ni un flujo de eventos por `GET`. Las aplicaciones de chat y los SDK de MCP se encargan de la conexión.

Para una prueba de solo lectura, envía cada línea como un **POST independiente** a `{liteUrl}`, con las cabeceras `Content-Type: application/json` y `Accept: {acceptedMcpMedia}`:

{handshakeMessages}

1. `initialize` devuelve `result.protocolVersion`. Versiones compatibles: {supportedProtocols}. Si el servidor no admite la versión solicitada, propone `{preferredProtocol}`. Continúa solo si tu cliente admite la versión que has recibido.
2. A partir del segundo POST, usa esa versión en `MCP-Protocol-Version`. `notifications/initialized` no lleva `id`; la respuesta esperada es HTTP 202 sin cuerpo.
3. `tools/list` devuelve en `result.tools` las herramientas del punto de acceso elegido sin ejecutar ninguna.
