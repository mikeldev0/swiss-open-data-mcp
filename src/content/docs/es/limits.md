---
title: 'Límites y errores'
description: 'Qué límites protegen el servicio y qué recibe un agente cuando falla una llamada.'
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

| Estado | Motivo                                                |
| ------ | ----------------------------------------------------- |
| `403`  | La cabecera `Origin` indica otro sitio.               |
| `405`  | El método no es `POST`.                               |
| `413`  | El cuerpo supera el límite.                           |
| `429`  | Demasiadas solicitudes desde tu IP. Espera un minuto. |

## Errores de herramienta

Incluso con HTTP 200, comprueba primero si hay un `error` de JSON-RPC. Si la respuesta incluye `result`, consulta `result.isError`. Ejemplos de errores de herramienta:

- Si los argumentos no cumplen el esquema, corrígelos según el mensaje de validación y repite la llamada.
- `Provider HTTP <status>`: el proveedor ha devuelto un error.
- `Result too large; lower the limit`: el resultado es demasiado grande.
- `The upstream data could not be retrieved. Retry later or visit the source directly.`: otros fallos, como un tiempo de espera agotado.

El servidor nunca sustituye una respuesta fallida por datos inventados.
