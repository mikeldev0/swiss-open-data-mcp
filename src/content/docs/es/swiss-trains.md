---
title: Horarios de trenes suizos con Claude Code o Codex
description: Consulta los próximos trenes de Zürich HB a Winterthur. Pide la vía, los retrasos comunicados y la fuente de los horarios.
section: Ejemplos
order: 7
---

## Conecta Swiss Open Data MCP

Si ya has conectado el servidor, sáltate este paso. Si no, ejecuta el comando de tu cliente en la terminal y abre una sesión nueva. No necesitas clave de API.

**Claude Code**

{quickStart}

**Codex**

{codexStart}

## Pide las tres próximas conexiones

> Busca con Swiss Open Data MCP las tres próximas conexiones de Zürich HB a Winterthur. Indica la salida y la llegada en hora local suiza, la vía y los retrasos comunicados. Incluye un enlace a la fuente.

Para un trayecto entre dos estaciones, usa [`swiss_transport_connections`]({docs}/actions/swiss_transport_connections/). Si solo quieres ver el panel de salidas de una estación, usa [`swiss_departures`]({docs}/actions/swiss_departures/).

Usa nombres o identificadores de paradas públicas en vez de direcciones privadas o coordenadas. [Opendata.ch](https://transport.opendata.ch/privacy.html) conserva durante 30 días las URL completas de las consultas, incluidos sus parámetros. Publica durante 35 días las listas de paneles y trayectos consultados sin asociarlas a quien hizo la consulta. La demo de trenes siempre consulta las mismas paradas públicas: Zürich HB y Winterthur.

{trainRecording}

Si el tren llega poco después de medianoche, la llegada puede ser al día siguiente. Fíjate también en la fecha. Que falte el dato del retraso significa que el proveedor no lo ha comunicado, no que el tren vaya puntual.
