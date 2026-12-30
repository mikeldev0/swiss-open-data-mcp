---
title: 'Instalación en tu agente'
description: 'Elige un conector para Claude, ChatGPT o Meta Muse, o configura Lite o Full en tu agente de programación.'
searchTerms: instalar configurar conectar
section: Primeros pasos
order: 2
---

## La vía rápida

Para [Claude](#claude) y [ChatGPT](#chatgpt) sigue los pasos de abajo, no los prompts de Claude Code o Codex. Si tu agente aparece en el selector de la [portada]({home}), pega en él su prompt. Intentará configurarse y te dirá qué ha podido verificar.

## Aplicaciones de chat

Usa una sola conexión por aplicación. Si ya tienes {siteName}, comprueba sus herramientas antes de añadir otra conexión. [Compara los perfiles]({docs}/endpoints/).

### Claude

Abre el [conector de la comunidad {siteName}]({claudeListing}) en Claude. Revisa las herramientas y elige **Conectar** o **Instalar**. Es posible que tu equipo tenga que habilitarlo antes. No necesitas pegar un prompt ni una URL.

Si no ves la ficha y tu espacio de trabajo permite conectores personalizados, añade `{claudeUrl}` a mano como alternativa. Para la terminal, consulta [Claude Code](#claude-code).

**Directorio ({directoryCheck}):** la ficha pública mostraba {claudeListed} herramientas. El servidor `{claudeUrl}` anuncia {claudeTools} herramientas de solo lectura, pero en tu chat podrían aparecer menos.

### ChatGPT

Abre [Swiss Open Data en el directorio de ChatGPT]({chatgptListing}) para conectarlo a tu chat. La versión publicada del plugin es la {chatgptListedVersion}.

**Configuración manual (alternativa)**

Si tu espacio de trabajo [permite servidores MCP personalizados]({chatgptSetup}), abre **Plugins → + → Añadir servidor MCP personalizado** en la web de ChatGPT. Ponle el nombre **{siteName}** e introduce esta URL sin autenticación:

```text
{chatgptUrl}
```

1. Lee el aviso. Si estás de acuerdo, elige **Crear como plugin** y revisa las herramientas detectadas. Este endpoint anuncia {chatgptTools} herramientas de solo lectura.
2. Pulsa **Instalar**. Instalar el plugin personalizado no lo publica en el directorio público.
3. Abre un chat nuevo, escribe `@`, selecciona **{siteName}** y [comprueba la conexión buscando Berna](#comprueba-la-conexión).

{chatApps}

## Agentes de programación

Usa `{liteUrl}` por Streamable HTTP, sin clave de API ni cabeceras HTTP personalizadas. Elige [Full]({docs}/endpoints/) (`{fullUrl}`) en su lugar solo si tu cliente carga herramientas bajo demanda.

Si ya tienes un archivo JSON o YAML, añade solo la entrada `swiss-open-data`.

{agents}

## Comprueba la conexión

En un chat nuevo, pide:

<!-- agent-prompt -->

> Usa {siteName} para buscar la localidad de Bern y cita la fuente. No busques en la web

<!-- /agent-prompt -->

Comprueba que se haya llamado a `{geoSearchTool}`. Si falla el proveedor, no instales otro conector.
