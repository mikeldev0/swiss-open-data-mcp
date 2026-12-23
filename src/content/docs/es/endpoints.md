---
title: 'Puntos de acceso MCP'
description: 'Compara Lite, Full y los perfiles de solo lectura para Claude y ChatGPT.'
section: Primeros pasos
order: 3
searchTerms: initialize notifications/initialized tools/list {mcpProtocolHeader}
---

Lite y Full usan Streamable HTTP (`POST` con respuestas JSON). Permiten las mismas {actions} acciones, pero la lista de herramientas que devuelve `tools/list` es distinta.

| Dirección   | Herramientas de lectura | Cuándo usarla                                                                         |
| ----------- | ----------------------- | ------------------------------------------------------------------------------------- |
| `{liteUrl}` | {tools}                 | Con cualquier cliente. Incluye herramientas básicas y una pasarela para el resto.     |
| `{fullUrl}` | {fullTools}             | Con clientes que cargan herramientas MCP bajo demanda, por ejemplo mediante búsqueda. |

- **Full**: {actions} acciones del catálogo + {fullUtilities} utilidades = **{fullTools} herramientas de lectura**.
- **Lite** ofrece las mismas utilidades, pero solo muestra las acciones principales como herramientas individuales. La [pasarela]({docs}/gateway/) permite ejecutar las demás.

Ambos incluyen `{findActionsTool}` para encontrar una acción, `{catalogSearchTool}` para buscar conjuntos de datos y `{datasetRecordsTool}` para leer sus registros en los portales compatibles.

**Feedback opcional.** Ambos puntos de acceso ofrecen además `{feedbackTool}`, que envía un informe y no es de solo lectura. La tabla solo cuenta herramientas de lectura: con el feedback activado, `tools/list` devuelve {fullToolsWithFeedback} herramientas en Full ({fullTools} de lectura más la herramienta de feedback) y {toolsWithFeedback} en Lite ({tools} de lectura más la herramienta de feedback).

**Fuentes.** Puedes consultar {live} de las {sources} fuentes del catálogo. Las demás solo figuran como referencia.

## Lite

El agente solo carga el esquema que necesita y ahorra contexto. Las herramientas básicas responden directamente a las preguntas frecuentes:

{coreTools}

Para el resto, consulta [cómo usar la pasarela]({docs}/gateway/).

| Herramienta      | Función                                                          |
| ---------------- | ---------------------------------------------------------------- |
| `{findTool}`     | Ordena las fuentes por relevancia.                               |
| `{describeTool}` | Muestra las condiciones, operaciones y parámetros de una fuente. |
| `{queryTool}`    | Ejecuta una operación de una fuente activa.                      |

## Full

Cada acción tiene su propia herramienta y esquema. Si el cliente no aplaza la carga hasta que haga falta, todos los esquemas ocupan contexto desde el inicio. El prompt de instalación lo comprueba y elige por ti.

## Perfiles de conectores y plugins

`tools/list` indica qué ofrece el servidor, no qué versión ha aprobado un directorio. [Elige cómo instalarlo]({docs}/install/) y comprueba qué herramientas habilita tu aplicación.

- **Claude**: `{claudeUrl}` ofrece {claudeTools} herramientas de solo lectura. Solo en Claude: {claudeOnly}.
- **ChatGPT**: `{chatgptUrl}` ofrece {chatgptTools} herramientas de solo lectura. Solo en ChatGPT: {chatgptOnly}.

Ninguno de los dos incluye la pasarela, `{findActionsTool}` ni el envío de comentarios. Para las salidas usa el ID publicado de la parada (`station_id`: `8503000` para Zürich HB), no el nombre. Las herramientas en pruebas quedan fuera.

**Meta Muse**: el [conector personalizado]({docs}/install/#meta-muse) que se probó usa Lite en modo de solo lectura. Mantén desactivado el envío de comentarios.

## Para clientes HTTP

Si usas Claude u otro cliente MCP, la aplicación inicia la conexión por ti. Puedes hacer tu pregunta sin enviar ninguno de los mensajes de abajo. Abrir el punto de acceso en un navegador no sirve para probar la conexión: el navegador envía un `GET` y es normal recibir un **405**.

<details class="doc-disclosure">
<summary>

### Integración HTTP avanzada

</summary>

Para comprobar la conexión por tu cuenta, envía los tres mensajes JSON siguientes en orden. Cada uno va en un **POST independiente** a `{liteUrl}`, con las cabeceras `Content-Type: application/json` y `Accept: {acceptedMcpMedia}`. El servidor responde en JSON a las peticiones y no mantiene una sesión persistente ni un flujo de eventos por `GET`.

1. **Acuerda la versión del protocolo.** `initialize` devuelve `result.protocolVersion`. Versiones compatibles: {supportedProtocols}. Si el servidor no admite la versión solicitada, propone `{preferredProtocol}`. Continúa solo si tu cliente admite la versión que has recibido.

   {initializeRequest}

2. **Confirma que el cliente está listo.** A partir del segundo POST, usa esa versión en `{mcpProtocolHeader}`. `notifications/initialized` no lleva `id`; la respuesta esperada es HTTP 202 sin cuerpo.

   {initializedNotification}

3. **Consulta las herramientas.** `tools/list` devuelve en `result.tools` las herramientas del punto de acceso elegido sin ejecutar ninguna.

   {listToolsRequest}

</details>
