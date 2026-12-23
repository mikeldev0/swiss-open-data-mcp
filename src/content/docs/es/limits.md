---
title: 'Límites y errores'
description: 'Qué límites protegen el servicio y qué recibe un agente cuando falla una llamada.'
searchTerms: HTTP 200 400 403 405 413 429 503 Retry-After
section: Conceptos
order: 6
---

## Límites

| Límite                             | Valor                                                                     |
| ---------------------------------- | ------------------------------------------------------------------------- |
| Solicitudes configuradas por IP    | {rateLimit} cada {rateLimitPeriod} s                                      |
| Cuerpo de la solicitud             | {requestKiB} KiB; después, `413`                                          |
| Tiempo de respuesta del proveedor  | {providerSeconds} s (consultas de tablas STAT-TAB: {tableQuerySeconds} s) |
| Respuesta del proveedor            | {providerMB} MB (archivos de votaciones federales: {voteFileMB} MB)       |
| Resultado estructurado serializado | {resultChars} unidades de código UTF-16                                   |

Los perfiles MCP públicos comparten este límite. Las peticiones de varios clientes que salen por la misma IP se cuentan juntas. [Cloudflare](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) aplica el límite de forma aproximada en cada ubicación, no como una cuota mundial exacta por persona. Si recibes HTTP 429, espera el tiempo indicado en la cabecera de respuesta `Retry-After` (actualmente, {retryAfterSeconds} segundos).

El tiempo máximo se aplica a cada petición al proveedor, no a toda la llamada. La búsqueda de trayectos puede reintentarse ante fallos transitorios, pero nunca se repite la petición de tarifa.

El límite del resultado mide la longitud de `JSON.stringify(structuredContent)` en JavaScript, no los bytes transferidos por HTTP. El envoltorio JSON-RPC y la copia en texto también ocupan espacio.

## Paginación

Consulta el esquema de entrada de la acción elegida. Algunas acciones no admiten ni `limit` ni `offset`, otras solo admiten `limit` y los rangos permitidos varían. Si `total_matching_records` o `total_count` vale `null`, la fuente no da un total fiable.

Por ejemplo, [`{wikiTool}`]({docs}/actions/{wikiTool}/) admite `limit` de {wikiLimitMin} a {wikiLimitMax} y `offset` de {wikiOffsetMin} a {wikiOffsetMax}. Empieza en la posición {wikiOffsetMin}. Si una página trae menos resultados de los que has pedido, detente. Si está llena, suma `limit` a la posición actual y pide la siguiente página solo si la nueva posición sigue dentro del rango. Si la última página que puedes pedir está llena y no conoces el total, no des la lista por completa.

## Errores HTTP

| Estado | Motivo                                                                                     |
| ------ | ------------------------------------------------------------------------------------------ |
| `400`  | Petición no válida, por ejemplo un lote de mensajes JSON-RPC.                              |
| `403`  | La cabecera `Origin` indica otro sitio.                                                    |
| `405`  | El método no es `POST`.                                                                    |
| `413`  | El cuerpo supera el límite.                                                                |
| `429`  | Demasiadas solicitudes desde tu IP. Respeta `Retry-After`.                                 |
| `503`  | El limitador de solicitudes del MCP no está disponible; la herramienta no se ha ejecutado. |

## Errores de herramienta

HTTP 200 significa que el servidor MCP ha respondido a la petición, no que la herramienta haya obtenido los datos. En cambio, si la petición se rechaza en la capa HTTP, por ejemplo con un 429 por exceso de solicitudes, la herramienta ni siquiera se ejecuta.

En la respuesta JSON-RPC, un campo `error` en el nivel superior indica un error de protocolo. Si en su lugar hay un `result`, `result.isError: true` indica que la herramienta ha fallado. Por ejemplo, si el proveedor de datos devuelve HTTP 503, el servidor MCP puede responder con HTTP 200 y un error de herramienta. El 503 es del proveedor, no del servidor MCP.

Ejemplos de errores de herramienta:

- Si los argumentos no cumplen el esquema, corrígelos según el mensaje de validación y repite la llamada.
- `{providerErrorExample}`: el proveedor ha devuelto un error.
- `{resultTooLargeMessage}`: el resultado es demasiado grande.
- `{upstreamUnavailableMessage}`: otros fallos, como un tiempo de espera agotado.

El servidor nunca sustituye una respuesta fallida por datos inventados.
