---
title: 'Instalación en tu agente'
description: 'Copia las instrucciones de la portada o añade el servidor con el comando MCP de tu agente.'
section: Primeros pasos
order: 2
---

## La vía rápida

En la [portada]({home}), elige tu agente y copia el prompt. El prompt pide a tu agente que intente la configuración documentada y te diga qué ha podido verificar. No tienes que editar JSON.

## Configuración manual

Usa `{liteUrl}` por Streamable HTTP, sin cabeceras ni credenciales. Elige [Full]({docs}/endpoints/) (`{fullUrl}`) en su lugar solo si tu cliente carga herramientas bajo demanda.

Si ya tienes un archivo JSON o YAML, añade solo la entrada `swiss-open-data`.

{agents}

## Comprueba la conexión

Prueba el [trayecto de Zürich HB a Winterthur]({docs}/swiss-trains/) y comprueba que tu agente cite la fuente de los horarios.
