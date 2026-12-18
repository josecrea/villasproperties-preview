---
version: "1.0"
name: Villa's Properties — sistema de diseño
description: >
  Inmobiliaria del sur de Tenerife. La casa y el paisaje son los protagonistas;
  la interfaz se aparta. Serif elegante para titulares, sans del sistema para
  todo lo demás, un solo color de acento (verde Atlántico) y mucho aire.
  Escrito por VILLVERG a partir de la marca ya publicada en este repositorio
  (site.css, assets/brand, assets/fonts, tools/creativos.js). Inspirado en el
  enfoque «la foto manda» de las casas de moda de lujo, con palabras propias.

colors:
  ink: "#20242a"          # texto principal
  ink-deep: "#101416"     # fondos oscuros, hero sin vídeo
  paper: "#fbfaf7"        # lienzo de página
  paper-2: "#f2eee8"      # bloque alterno, fondo de foto mientras carga
  sand: "#c9ad95"         # detalle cálido (líneas finas sobre oscuro), nunca botón
  accent: "#587a6e"       # verde Atlántico — ÚNICO color de acción
  accent-hover: "#46645a"
  muted: "#686c66"        # texto secundario
  line: "rgba(32,36,42,.16)"  # filetes de 1 px
  on-dark: "#f2efe9"      # texto sobre foto o sobre ink-deep

typography:
  display:   { family: "EB Garamond", weight: 500, size: "clamp(46px, 7.2vw, 112px)", lineHeight: 1.0,  letterSpacing: "-0.012em" }
  h2:        { family: "EB Garamond", weight: 500, size: "clamp(36px, 4.6vw, 68px)",  lineHeight: 1.04, letterSpacing: "-0.01em" }
  h3-card:   { family: "EB Garamond", weight: 500, size: "clamp(24px, 2.1vw, 30px)",  lineHeight: 1.15, letterSpacing: "0" }
  price:     { family: "EB Garamond", weight: 500, size: "22px", lineHeight: 1.2, numeric: "lining-nums" }
  body:      { family: "system-ui (pila de site.css)", weight: 400, size: "17px", lineHeight: 1.55 }
  lead:      { family: "system-ui", weight: 400, size: "clamp(17px, 1.5vw, 21px)", lineHeight: 1.5 }
  label:     { family: "system-ui", weight: 600, size: "11px", lineHeight: 1.3, letterSpacing: "0.18em", transform: uppercase }
  meta:      { family: "system-ui", weight: 400, size: "12px", lineHeight: 1.4, letterSpacing: "0.06em" }

rounded:
  none: 0px            # fotos, tarjetas y botones de la portada
  pill: 999px          # SOLO selector de idioma y botón flotante de WhatsApp (heredados)

spacing:
  base: 8px
  xs: 8px
  sm: 16px
  md: 24px
  lg: 40px
  xl: 64px
  xxl: 96px
  section: "clamp(96px, 12vw, 176px)"
  gutter: "var(--pad) = clamp(20px, 4.7vw, 74px)"
  max: 1500px
---

# Villa's Properties — DESIGN.md

> Este fichero describe **cómo debe verse** la web de Villa's. Cualquier persona
> o agente que cambie la parte visual lo lee antes. Hoy se aplica **solo a la
> portada** (`index.html` + `portada-lujo.css`); el resto de páginas lo irá
> adoptando por partes, nunca todo de golpe.

## 1. La idea en una frase

**Vendemos casas en el sur de Tenerife: la foto manda, la interfaz casi no se ve.**
El visitante tiene que sentir luz, mar y calma antes de leer una sola cifra.
El criterio y los datos (lo que nos diferencia) aparecen después, ordenados y
sin ruido.

## 2. Principios

1. **Foto a sangre.** La primera pantalla es imagen o vídeo de borde a borde,
   con un velo oscuro solo donde va el texto. Sin marcos, sin esquinas redondas.
2. **Mucho aire.** Entre bloques, como mínimo `spacing.section`. Si dudas entre
   meter algo o dejar hueco, deja hueco.
3. **Titulares en serif, todo lo demás en sans.** EB Garamond (ya está en
   `assets/fonts/`) para h1/h2/títulos de tarjeta y precios. El resto, la pila
   del sistema: no añade peso a la carga.
4. **Un solo acento.** El verde Atlántico `#587a6e` marca la acción principal.
   No hay segundo color de botón. El arena `#c9ad95` es un matiz de fondo o de
   filete, nunca una llamada a la acción.
5. **Interfaz casi invisible.** Botones finos, rectos y en versalitas pequeñas;
   enlaces con subrayado de 1 px. Nada de degradados de colores, brillos,
   círculos girando ni sombras grandes.
6. **El dato real, nunca adornado.** Precio, metros, habitaciones y zona salen
   del catálogo (`properties-data.js`). No se inventan reseñas, ventas ni cifras.

## 3. Color

| Token | Hex | Uso |
|---|---|---|
| `ink` | `#20242a` | Texto, filetes fuertes |
| `ink-deep` | `#101416` | Fondo del hero mientras carga el vídeo, secciones oscuras |
| `paper` | `#fbfaf7` | Lienzo de todas las páginas |
| `paper-2` | `#f2eee8` | Bloque alterno; fondo de la foto mientras carga |
| `accent` | `#587a6e` | **Única** acción principal (botón «Ver ficha», CTA) y `theme-color` |
| `accent-hover` | `#46645a` | Hover/foco del acento |
| `sand` | `#c9ad95` | Filetes finos sobre oscuro, detalles |
| `muted` | `#686c66` | Texto secundario, zona, metadatos |
| `on-dark` | `#f2efe9` | Texto sobre foto o fondo oscuro |

Contraste: `ink` sobre `paper` ≈ 15:1; blanco sobre `accent` ≈ 4,7:1 (AA en
texto normal). Sobre foto, el texto siempre lleva velo (degradado a negro
82 % abajo), nunca solo sombra.

## 4. Tipografía

- **Serif de marca: EB Garamond** (`assets/fonts/EBGaramond-500.woff2`, 44 KB,
  variable 400–700). Elegida el 22-sep-2026 porque pone bien los acentos
  («habitación», «Cuál»); Cormorant se descartó por eso. Se usa en **peso 500**,
  en caja normal (nada de mayúsculas en serif) y con interletraje casi neutro.
- **Sans: la pila del sistema** (`-apple-system, Segoe UI, Roboto…`). Jost
  existe en el repo para las piezas de redes; en la web no se carga para no
  sumar otra descarga.
- `font-display: swap` en la web: si la fuente tarda, se lee el texto igual.

| Rol | Fuente | Tamaño | Peso | Notas |
|---|---|---|---|---|
| Display (h1 hero) | EB Garamond | `clamp(46px, 7.2vw, 112px)` | 500 | line-height 1.0 |
| H2 de sección | EB Garamond | `clamp(36px, 4.6vw, 68px)` | 500 | máx. 2 líneas |
| Título de tarjeta | EB Garamond | `clamp(24px, 2.1vw, 30px)` | 500 | máx. 2 líneas |
| Precio | EB Garamond | 22 px | 500 | cifras alineadas |
| Entradilla | sans | `clamp(17px, 1.5vw, 21px)` | 400 | máx. 56 caracteres por línea |
| Cuerpo | sans | 17 px | 400 | |
| Etiqueta / ojo | sans | 11 px | 600 | MAYÚSCULAS, `letter-spacing .18em` |
| Meta (zona, ref.) | sans | 12 px | 400 | `muted` |

Jerarquía por **tamaño y familia**, no por color. Nunca más de dos tamaños de
serif en la misma pantalla.

## 5. Espaciado y retícula

- Unidad 8 px. Escala: 8 · 16 · 24 · 40 · 64 · 96.
- Separación entre secciones: `clamp(96px, 12vw, 176px)`.
- Contenedor `.wrap`: máx. 1500 px con `--pad` lateral (`clamp(20px, 4.7vw, 74px)`).
- Rejilla de propiedades: 2 columnas en escritorio con hueco de 64 px en
  horizontal y 96 px en vertical; 1 columna por debajo de 900 px.

## 6. Componentes

### Botones

| Variante | Aspecto |
|---|---|
| **Principal** | Fondo `accent`, texto blanco, esquinas a 0, 11 px versalitas `.16em`, alto mínimo 44 px. Hover: `accent-hover`. Uno por bloque. |
| **Secundario** | Sin fondo, borde 1 px `ink` (o blanco sobre foto), mismo texto. |
| **Enlace** | Texto 11 px versalitas con subrayado de 1 px separado 6 px. Para «Financiar», «WhatsApp», «Ver propiedades». |

Prohibido: botones en píldora en la portada, verdes de WhatsApp a pantalla
completa dentro de las tarjetas, más de un botón relleno por tarjeta.

### Tarjeta de propiedad

1. **Foto** 4:3 a todo el ancho de la tarjeta, esquinas a 0, fondo `paper-2`
   mientras carga. Zoom suave (≤3 %) al pasar el ratón, sin círculos encima.
2. **Etiqueta de estado** (En venta · tipo) en blanco sobre la foto, sin
   cápsula, abajo a la izquierda.
3. **Título** en serif (2 líneas máx.).
4. **Zona** en `meta`, mayúsculas espaciadas.
5. **Precio** en serif, a la derecha del título en escritorio.
6. **Características** (m², hab., baños…) en una línea fina con filete arriba.
7. **Acciones**: «Ver ficha» (principal) + «Financiar» y «WhatsApp» como
   enlaces. Se conservan los tres: «Financiar» genera comisión y WhatsApp
   desde la ficha crea lead (ver `ANTIRETROCESO.md` §3quinquies y §3sexies).
8. La fila técnica (Ref., €/m², nº de fotos) **no va en la portada**: vive en
   el catálogo y en la ficha.

### Hero de portada

- Vídeo propio (`hero-*.mp4`, póster `hero-poster.webp`) a sangre.
- Velo obligatorio (ver `ANTIRETROCESO.md` §3).
- Ojo (etiqueta) → titular serif en blanco → entradilla → dos enlaces:
  «Ver propiedades» (principal) y «Valoración gratis» (secundario).
- Sin anillos, orbes ni titular multicolor letra a letra.

### Cabecera y menú

Se mantienen las de `shell.js` (6 entradas, transparente sobre el hero, sólida
al bajar). Cambiarlas exige tocar `shell.js` y `app.js` a la vez (ANTIRETROCESO §3ter).

## 7. Fotografía

- **Las fotos de las viviendas son siempre reales**, del anuncio
  (`assets/img/<slug>/`). La imagen IA `portada-costa-sur-ia.jpg` es solo fondo
  de marca y **nunca** puede ilustrar un inmueble.
- Luz natural, horizonte recto, nada de filtros de color fuertes.
- Formatos: webp, ancho máximo 1600 px; `loading="lazy"` y `decoding="async"`
  fuera de la primera pantalla; `width`/`height` o `aspect-ratio` siempre
  reservado para que no salte la maquetación.
- Idealista prohíbe marca de agua, logo o texto encima de sus fotos: no se
  rotula sobre fotos de anuncio.

## 8. Movimiento

- Fundidos y desplazamientos cortos (≤ 1 s), con `--mo-ease`.
- Todo movimiento se apaga con `prefers-reduced-motion`.
- El preloader y su red de seguridad de 9 s no se tocan (ANTIRETROCESO §2).

## 9. Tono de voz (español)

Cercano y premium: hablamos de **tú**, frases cortas, verbos concretos.

| Sí | No |
|---|---|
| «Te decimos cuánto vale tu casa con datos de tu calle.» | «¡¡Valoración GRATIS ya!!» |
| «Apartamento reformado con terraza y vistas a la piscina.» | «Espectacular oportunidad única.» |
| «Ver ficha» · «Valoración gratis» · «Hablemos» | «Haz clic aquí» · «Descubre más» |

- Nada de superlativos vacíos («exclusivo», «único», «de ensueño») si no hay
  un dato que lo respalde.
- Cifras con formato español: `395.000 €`, `88 m²`.
- No inventar reseñas, número de ventas, años de experiencia ni premios.

## 10. Qué NO hacer

- No añadir un segundo color de acento ni degradados de colores en texto.
- No poner texto en mayúsculas en serif ni serif en párrafos largos.
- No redondear fotos ni tarjetas en la portada.
- No meter librerías de animación o carruseles nuevos: la portada tiene que
  cargar rápido en móvil.
- No editar a mano lo que sale de un generador (tarjetas entre
  `<!--prerender:propertyGrid-->`, landings, feeds): se cambia la plantilla o
  el CSS y se regenera.
- No quitar el velo del hero, el `min-width: 0` de `.head`, ni nada listado en
  `ANTIRETROCESO.md`.
- No publicar sin el sí de Jose: este repo **es producción** (fusionar = publicar).

## 11. Dónde vive cada cosa

| Pieza | Fichero |
|---|---|
| Tokens base de toda la web | `site.css` (`:root`) |
| Portada de lujo (este sistema aplicado) | `portada-lujo.css`, activado con `<body class="lux">` en `index.html` |
| Fuentes | `assets/fonts/` |
| Logo | `assets/brand/logo-placeholder.webp`, `logo-disc.*`, `logo-mark.png` |
| Reglas que no se pueden romper | `ANTIRETROCESO.md` |
