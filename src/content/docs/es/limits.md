---
title: 'Límites y errores'
description: 'Qué límites protegen el servicio y qué recibe un agente cuando falla una llamada.'
section: Conceptos
order: 6
---

## Límites

| Límite                            | Valor                                                        |
| --------------------------------- | ------------------------------------------------------------ |
| Solicitudes por IP                | {rateLimit} por minuto; después, `429` con `Retry-After: 60` |
| Cuerpo de la solicitud            | {requestKiB} KiB; después, `413`                             |
| Tiempo de respuesta del proveedor | {providerSeconds} s                                          |
| Respuesta del proveedor           | {providerMB} MB                                              |
| Tamaño del resultado              | {resultChars} caracteres                                     |

El parámetro `limit` de cada acción indica cuántos elementos puede devolver.

## Errores HTTP

| Estado | Motivo                                                |
| ------ | ----------------------------------------------------- |
| `403`  | La cabecera `Origin` indica otro sitio.               |
| `405`  | El método no es `POST`.                               |
| `413`  | El cuerpo supera el límite.                           |
| `429`  | Demasiadas solicitudes desde tu IP. Espera un minuto. |

## Errores de herramienta

Una llamada fallida devuelve `isError: true` y uno de estos mensajes:

- Si los argumentos no cumplen el esquema, corrígelos según el mensaje de validación y repite la llamada.
- `Provider HTTP <status>`: el proveedor ha devuelto un error.
- `Result too large; lower the limit`: el resultado es demasiado grande.
- `The upstream data could not be retrieved. Retry later or visit the source directly.`: otros fallos, como un tiempo de espera agotado.

El servidor nunca sustituye una respuesta fallida por datos inventados.
