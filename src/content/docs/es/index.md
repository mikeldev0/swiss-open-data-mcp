---
title: 'Introducción'
description: 'Un servidor MCP gratuito para consultar datos públicos suizos. Encuentra la acción que necesitas y consulta su fuente. El envío de comentarios es opcional.'
section: Primeros pasos
order: 1
---

{siteName} es un servidor del [Model Context Protocol](https://modelcontextprotocol.io). Conéctalo una vez para consultar horarios, lugares, el tiempo, ríos, estadísticas del Banco Nacional Suizo, legislación federal y catálogos de datos abiertos. No necesitas cuenta ni clave de API.

## Qué ofrece

- **{actions} acciones** probadas con sus proveedores públicos. Consulta [todas las acciones]({docs}/actions/).
- **Lite y Full** comparten catálogo: `{liteUrl}` ofrece {tools} herramientas de lectura y `{fullUrl}`, {fullTools}. [Cómo elegir]({docs}/endpoints/).
- **Cómo citar un resultado.** Cuando consultes datos de un proveedor, usa la información de fuente, cobertura y actualidad que acompañe al resultado. Una ficha del catálogo describe una acción o una fuente; no es una medición. Más sobre [actualidad y citas]({docs}/freshness/).

## Inicio rápido

- **Aplicación de chat:** abre la guía de [Claude]({docs}/install/#claude), [ChatGPT]({docs}/install/#chatgpt) o [Meta Muse]({docs}/install/#meta-muse). No necesitas usar la terminal.
- **Agente de programación:** sigue los pasos para conectar [Claude Code]({docs}/install/#claude-code) o [Codex]({docs}/install/#codex) desde la terminal. La [guía de instalación]({docs}/install/) incluye los demás clientes.

Una vez conectado, prueba con esta pregunta:

<!-- agent-prompt -->

> ¿Qué trenes salen de Zürich HB en los próximos minutos?

<!-- /agent-prompt -->

## Para agentes

Para leer una página en Markdown, sustituye la barra final de su dirección por `.md`. Puedes probar con la [ficha de salidas en Markdown]({docs}/actions/{departuresTool}.md). El [índice para agentes](/llms.txt) está en inglés; la [documentación completa en español]({llmsFull}) reúne todas las páginas en un archivo.
