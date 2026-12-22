---
title: Privacidad y condiciones de uso
description: 'Qué procesa el servicio, qué contienen las métricas privadas y cómo utilizar los datos públicos.'
searchTerms: cookies telemetría analítica seguimiento
section: Conceptos
order: 6.5
---

Swiss Open Data MCP es un servicio independiente de consulta de datos públicos suizos, operado por Mikel Echeverria. No es un servicio gubernamental y no requiere cuenta. Consulta lugares y organizaciones públicas en vez de direcciones privadas, datos personales o secretos.

## Consultas y proveedores

Las consultas son de solo lectura. Por ejemplo, al buscar un horario, el proveedor de transporte recibe el nombre de la parada solicitada; el horario no se modifica.

El servicio no guarda un historial de consultas ni registra su contenido. Cloudflare procesa metadatos de conexión, incluida la IP de conexión para prevenir abusos. Cada proveedor recibe solo los datos que su operación necesita. Tu cliente MCP, Cloudflare y los proveedores pueden procesar o conservar información por separado según sus propias políticas; las restricciones de nuestras métricas técnicas no cambian esas prácticas.

Por ejemplo, [Opendata.ch](https://transport.opendata.ch/privacy.html) conserva durante 30 días las URL completas de las consultas y sus parámetros y publica durante 35 días los paneles y trayectos consultados sin asociarlos con sus autores. Usa paradas públicas y evita viajes sensibles.

## Métricas técnicas privadas

Los cuatro puntos de acceso MCP públicos Lite, Full, Claude y OpenAI registran únicamente los eventos técnicos necesarios para diagnosticar fallos, medir la latencia y calcular tasas de error. No registran las visitas a la web ni las peticiones al Worker aislado de revisión de Muse. Un ejemplo en directo de la web o una conexión personal de Muse sí cuenta como llamada si utiliza un endpoint MCP público.

Una métrica solo puede contener:

- El nombre de la herramienta registrada y, cuando se resuelve una acción registrada, el identificador de la fuente del catálogo definido por el servidor.
- El perfil MCP, el tipo de evento (herramienta o rechazo HTTP), el estado del resultado y una categoría de error predefinida.
- La duración en milisegundos, el estado HTTP del endpoint y, si corresponde, el estado HTTP del proveedor.

Cloudflare añade una marca temporal. Estas métricas **no** contienen argumentos de peticiones, texto de búsquedas, coordenadas, URL, contenido de resultados, direcciones IP, cabeceras, identificadores de usuarios o peticiones, etiquetas de intención, textos de error ni trazas de pila.

Solo pueden consultar este conjunto de datos no público las personas con acceso autorizado a la analítica de la cuenta de Cloudflare. [Cloudflare Workers Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/) conserva estos eventos durante tres meses y puede muestrearlos. Los datos se utilizan para diagnosticar fallos y mejorar la fiabilidad del servicio, no para reconstruir las actividades individuales de los usuarios.

## Envío opcional de informes

Cuando está disponible en Lite o Full, `swiss_send_feedback` crea un informe en Braintrust. Tu cliente debe pedirte permiso explícito antes de enviarlo y no debe reintentar el envío automáticamente: una segunda llamada puede crear otro informe. Claude y OpenAI no ofrecen esta herramienta. Las consultas ordinarias del servicio alojado no envían trazas a Braintrust.

El informe indica la herramienta y el tipo de problema. Puede incluir un síntoma o una intención de uso de una lista cerrada, pero no admite texto libre, conversaciones ni tu dirección de correo. El servidor genera un identificador de informe. Si los avisos están activados, el responsable puede recibir por correo las categorías, la hora y ese identificador.

## Preferencias de la web

El navegador recuerda en este dispositivo el tema, el idioma y qué herramientas nuevas has visto. Estas preferencias no sirven para identificar visitantes.

Las estadísticas propias de red y zona de Cloudflare son independientes de estas métricas de la aplicación. La web no instala ningún script de analítica ni utiliza cookies para contar las visitas. Según el plan, Cloudflare puede mostrar al operador estadísticas de tráfico agregadas; estas no equivalen a un recuento de personas únicas.

## Condiciones de uso

Respeta las normas de atribución y reutilización de las fuentes originales. La [licencia MIT del software](https://github.com/mikeldev0/swiss-open-data-mcp/blob/main/LICENSE) no concede derechos sobre datos de terceros. El servicio limita la frecuencia de peticiones; los resultados pueden sufrir retrasos, estar incompletos o no estar disponibles. Comprueba las marcas temporales y consulta a los proveedores originales para obtener información autorizada y alertas oficiales. Consulta [actualidad y citas](/es/docs/freshness/) y [límites y errores](/es/docs/limits/).

Los documentos existentes de los conectores describen su ámbito específico:

- [Política de privacidad de Claude](/claude-privacy.txt)
- [Política de privacidad de OpenAI](/plugin-privacy.txt) y [condiciones de uso](/plugin-terms.txt)
- [Política de privacidad de la revisión aislada de Muse](/muse-privacy.txt) y [condiciones de uso](/muse-terms.txt)

Para preguntas generales, usa el [registro público de incidencias](https://github.com/mikeldev0/swiss-open-data-mcp/issues) sin incluir datos privados. Si has detectado un problema de seguridad, comunícalo en privado con **Report a vulnerability**, en [Security → Advisories](https://github.com/mikeldev0/swiss-open-data-mcp/security/advisories).
