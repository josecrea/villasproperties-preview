# SEO del valorador de Villa’s Properties para buscadores con IA

## Qué entrega este PR

Refuerza la página canónica [`/valuation.html`](https://villasproperties.es/valuation.html): respuesta directa antes del formulario y un bloque HTML enlazando a las guías existentes de Arona, Adeje y al método. El visitante puede entender qué calcula, qué no calcula y que no necesita un teléfono para ver la estimación inicial. No se crean URLs municipales duplicadas ni se cambia el motor, el formulario, el consentimiento, Odoo, las traducciones ni el rastreo del sitio.

## Punto de partida y despliegue

- En la rama base, el canonical de `valuation.html` apunta al dominio de Villa’s y el sitemap incluye el valorador y las guías de Arona/Adeje. El alias antiguo `/cuanto-vale-tu-piso-ahora-mismo/` lleva a `/valuation.html`; no renombrar ni recrear el alias como página indexable. El HTML del alias no prueba un 301 del servidor.
- El `robots.txt` de la rama base permite `OAI-SearchBot`; no equivale a verificar el host o el CDN en producción. La documentación antigua del preview puede describir otra configuración. No ejecutar el desbloqueo global ni abrir el dominio de preview.
- Este repositorio publica desde `main`. Revisar el borrador y **no fusionar sin aprobación de José**. Si tras publicar hay regresión, revertir el commit mediante otro PR.

## Siguiente fase: dar una fuente que merezca ser citada

1. **Rastreo en el dominio final**: confirmar que canonical, sitemap y alias son coherentes, que la canónica responde 200 sin `noindex` en HTML ni cabeceras, y que robots y CDN permiten al buscador. Inspeccionar la canónica en Google Search Console y enviar el sitemap en Google/Bing si no consta. `OAI-SearchBot` es para búsqueda; no es necesario permitir entrenamiento con GPTBot para aspirar a aparecer en ChatGPT.
2. **Datos locales reutilizables**: mejorar las guías existentes de Arona y Adeje con una tabla visible por microzona, métrica, periodo, fuente y tamaño de muestra cuando exista. Mantener precios de anuncio separados de compraventas cerradas; no presentar promedios municipales como cierres por barrio. Añadir un ejemplo de cálculo claramente identificado y explicar cuándo no hay datos suficientes. Enlazar cada guía al valorador. Las guías municipales se generan en `tools/build-landings.js`; extender el generador, no parchear su salida a mano.
3. **Consistencia**: revisar las cifras y fechas de las páginas, artículos y `llms.txt` al actualizar la fuente. Verificar los derechos de uso de cada fuente y publicar únicamente agregados autorizados. No tratar `llms.txt`, el marcado estructurado ni los atributos del formulario como un requisito, garantía de citación o sustituto de una app aprobada. No comprar ni lanzar anuncios como parte de este trabajo.

## Validación y medición

- Antes de fusionar: revisar texto y enlaces en móvil y escritorio; ejecutar el recorrido real del formulario en local, hasta ver la estimación sin nombre ni teléfono. No enviar el paso de contacto a producción. Comprobar canonical, sitemap, ausencia de enlaces rotos y que el HTML incluye la respuesta con JavaScript desactivado.
- Guardar una línea base y repetir semanalmente durante cuatro semanas, si se aprueba el piloto, en sesiones nuevas con búsqueda web y sin escribir la marca: «¿Cuánto vale mi piso en Los Cristianos?», «¿Dónde puedo valorar una vivienda en Adeje?» y «¿Cómo calcular el precio de salida de mi casa en Tenerife Sur?». Registrar fecha, motor, consulta y si enlaza la URL correcta. Una respuesta aislada no demuestra posicionamiento estable.
- Comparar visitas de búsqueda, estimaciones completadas y solicitudes voluntarias de revisión. Atribuir solo cuando haya referencia identificable (p. ej. procedencia de ChatGPT), sin registrar direcciones, teléfonos ni respuestas del valorador en analítica. La métrica comercial son las citas con propietarios, no las menciones.

## Referencias

- [OpenAI: búsqueda web y rastreo de sitios](https://help.openai.com/en/articles/9237897-searching-the-web-with-chatgpt)
- [OpenAI: bots de búsqueda y entrenamiento](https://developers.openai.com/api/docs/bots)
- [Google: optimización para las funciones de IA en la búsqueda](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)
