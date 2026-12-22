---
title: 'Límites y errores'
description: 'Qué límites protegen el servicio y qué recibe un agente cuando falla una llamada.'
searchTerms: HTTP 200 400 403 405 413 429 503 Retry-After
section: Conceptos
order: 6
---

## Límites

| Límite                            | Valor                                                                         |
| --------------------------------- | ----------------------------------------------------------------------------- |
| Solicitudes por IP                | {rateLimit} por minuto; después, `429` con `Retry-After: {retryAfterSeconds}` |
| Cuerpo de la solicitud            | {requestKiB} KiB; después, `413`                                              |
| Tiempo de respuesta del proveedor | {providerSeconds} s (consultas de tablas STAT-TAB: {tableQuerySeconds} s)     |
| Respuesta del proveedor           | {providerMB} MB (archivos de votaciones federales: {voteFileMB} MB)           |
| Tamaño del resultado              | {resultChars} caracteres                                                      |

El tiempo máximo se aplica a cada petición al proveedor, no a toda la llamada. La búsqueda de trayectos puede reintentarse ante fallos transitorios, pero nunca se repite la petición de tarifa.

El parámetro `limit` de cada acción indica cuántos elementos puede devolver.

- Si `total_matching_records` o `total_count` es `null`, la fuente no da un total fiable: si la acción admite `offset`, avanza de página hasta recibir menos filas que `limit`.

## Errores HTTP

| Estado | Motivo                                                                                     |
| ------ | ------------------------------------------------------------------------------------------ |
| `400`  | Petición no válida, por ejemplo un lote de mensajes JSON-RPC.                              |
| `403`  | La cabecera `Origin` indica otro sitio.                                                    |
| `405`  | El método no es `POST`.                                                                    |
| `413`  | El cuerpo supera el límite.                                                                |
| `429`  | Demasiadas solicitudes desde tu IP. Espera un minuto.                                      |
| `503`  | El limitador de solicitudes del MCP no está disponible; la herramienta no se ha ejecutado. |

## Errores de herramienta

HTTP 200 significa que el servidor MCP ha respondido a la petición, no que la herramienta haya obtenido los datos. En cambio, si la petición se rechaza en la capa HTTP, por ejemplo con un 429 por exceso de solicitudes, la herramienta ni siquiera se ejecuta.

En la respuesta JSON-RPC, un campo `error` en el nivel superior indica un error de protocolo. Si en su lugar hay un `result`, `result.isError: true` indica que la herramienta ha fallado. Por ejemplo, si el proveedor de datos devuelve HTTP 503, el servidor MCP puede responder con HTTP 200 y un error de herramienta. El 503 es del proveedor, no del servidor MCP.

Ejemplos de errores de herramienta:

- Si los argumentos no cumplen el esquema, corrígelos según el mensaje de validación y repite la llamada.
- `Provider HTTP <status>`: el proveedor ha devuelto un error.
- `Result too large; lower the limit`: el resultado es demasiado grande.
- `The upstream data could not be retrieved. Retry later or visit the source directly.`: otros fallos, como un tiempo de espera agotado.

El servidor nunca sustituye una respuesta fallida por datos inventados.
