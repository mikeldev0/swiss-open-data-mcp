---
title: Horarios de trenes suizos con Claude Code o Codex
description: Consulta los próximos trenes de {trainOrigin} a {trainDestination}. Pide la vía, los retrasos comunicados y la fuente de los horarios.
section: Ejemplos
order: 7
---

## Conecta {siteName}

Si ya has conectado el servidor, sáltate este paso. Si no, ejecuta el comando de tu cliente en la terminal y abre una sesión nueva. No necesitas clave de API.

**Claude Code**

{quickStart}

**Codex**

{codexStart}

## Pide las {trainLimit} próximas conexiones

<!-- agent-prompt -->

> Busca con {siteName} las {trainLimit} próximas conexiones de {trainOrigin} a {trainDestination}. Indica la salida y la llegada en hora local suiza, la vía y los retrasos comunicados. Incluye un enlace a la fuente.

<!-- /agent-prompt -->

Para un trayecto entre dos estaciones, usa [`{commuteTool}`]({docs}/actions/{commuteTool}/). Si solo quieres ver el panel de salidas de una estación, usa [`{departuresTool}`]({docs}/actions/{departuresTool}/).

Usa nombres o identificadores de paradas públicas en vez de direcciones privadas o coordenadas. [Opendata.ch]({transportPrivacyUrl}) conserva durante {transportRequestDays} días las URL completas de las consultas, incluidos sus parámetros. Publica durante {transportPublicationDays} días las listas de paneles y trayectos consultados sin asociarlas a quien hizo la consulta. La demo de trenes siempre consulta las mismas paradas públicas: {trainOrigin} y {trainDestination}.

{trainRecording}

Si el tren llega poco después de medianoche, la llegada puede ser al día siguiente. Fíjate también en la fecha. Que falte el dato del retraso significa que el proveedor no lo ha comunicado, no que el tren vaya puntual.
