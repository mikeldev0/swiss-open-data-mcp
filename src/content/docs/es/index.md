---
title: 'Introducción'
description: 'Un servidor MCP gratuito para consultar datos públicos suizos. Encuentra la acción que necesitas y consulta su fuente. El envío de comentarios es opcional.'
section: Primeros pasos
order: 1
---

Swiss Open Data MCP es un servidor del [Model Context Protocol](https://modelcontextprotocol.io). Conéctalo una vez para consultar horarios, lugares, el tiempo, ríos, estadísticas del Banco Nacional Suizo, legislación federal y catálogos de datos abiertos. No necesitas cuenta ni clave de API.

## Qué ofrece

- **{actions} acciones** probadas con sus proveedores públicos. Consulta [todas las acciones]({docs}/actions/).
- **Lite y Full** comparten catálogo: `{liteUrl}` ofrece {tools} herramientas de lectura y `{fullUrl}`, {fullTools}. [Cómo elegir]({docs}/endpoints/).
- **Cómo citar un resultado.** Cuando consultes datos de un proveedor, usa la información de fuente, cobertura y actualidad que acompañe al resultado. Una ficha del catálogo describe una acción o una fuente; no es una medición. Más sobre [actualidad y citas]({docs}/freshness/).

## Inicio rápido

- **Aplicación de chat:** abre la guía de [Claude]({docs}/install/#claude), [ChatGPT]({docs}/install/#chatgpt) o [Meta Muse]({docs}/install/#meta-muse). No necesitas usar la terminal.
- **Agente de programación:** sigue los pasos para conectar [Claude Code]({docs}/install/#claude-code) o [Codex]({docs}/install/#codex) desde la terminal. La [guía de instalación]({docs}/install/) incluye los demás clientes.

Una vez conectado, prueba con «¿Qué trenes salen de Zürich HB en los próximos minutos?».

## Para agentes

Cambia la barra final de cualquier página por `.md` para obtener su versión Markdown, por ejemplo, [{docs}/actions/swiss_departures.md]({docs}/actions/swiss_departures.md). [/llms.txt](/llms.txt) ofrece un índice en inglés y [{llmsFull}]({llmsFull}) reúne todas las páginas en español.
