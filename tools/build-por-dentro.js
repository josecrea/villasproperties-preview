#!/usr/bin/env node
/* build-por-dentro.js — «La vivienda por dentro»: por-dentro/<slug>.html
 *
 * QUÉ ES
 * ------
 * Una página de una sola pantalla por vivienda: foto a sangre → maqueta amueblada sin
 * techo → estancias con su nombre sobre la maqueta, que se iluminan y se abren a pantalla
 * completa → plano → día/noche → pedir visita.
 * A ella se llega desde el botón «Ver la vivienda por dentro» de la ficha
 * (tools/build-fichas.js lo pinta en el HTML y property.js en la ficha interactiva,
 * los dos solo si existe tools/por-dentro/<slug>.json).
 *
 * DE DÓNDE SALE CADA COSA
 * -----------------------
 *   · precio, metros, título, zona, referencia → properties-data.js (FUENTE ÚNICA)
 *   · estancias, zonas, fotos, textos          → tools/por-dentro/<slug>.json
 *   · imágenes                                 → assets/por-dentro/<slug>/
 *   · mapa de la isla (en el pie)              → `coords` de properties-data.js (la ZONA, no el
 *     portal) sobre la silueta real de la isla (tools/mapa-zona.js). Sin coords no hay mapa.
 *   · modelo 3D del vuelo de entrada (opcional) → sección «modelo» de ese mismo JSON, que
 *     escribe tools/plano-a-modelo.js a partir del plano 2D de la vivienda
 *
 * DOS VERSIONES
 * -------------
 *   · con maqueta: hace falta el boceto de la distribución. Es la completa.
 *   · sin maqueta («recorrido»): solo fotos de la ficha. En lugar de la maqueta, las estancias
 *     pasan una tras otra a pantalla completa, con el vídeo hecho desde esas mismas fotos
 *     (sección «recorrido») o, si no lo hay, con las fotos y un acercamiento lento.
 *     La prepara tools/preparar-por-dentro.js. El día que llegue el boceto, se añaden
 *     «maqueta» y «plano» al JSON y la página pasa sola a la versión completa.
 * En el JSON no va ninguna cifra de la vivienda: el plano es orientativo y sin escala,
 * y por eso tampoco se enseñan metros por estancia.
 *
 * POR QUÉ EN UNA SUBCARPETA Y CON NOINDEX
 * ---------------------------------------
 *   · build-fichas.js BORRA todo vivienda-*.html que no tenga vivienda en los datos.
 *   · build-seo.js reescribe el <head> de todo *.html de la raíz y lo mete en el sitemap.
 * Aquí no queremos ninguna de las dos cosas: la página repite el título de la ficha, así
 * que va con canonical a la ficha y noindex,follow. La que posiciona es la ficha.
 *
 * SE REGENERA, NO SE EDITA
 * ------------------------
 *   node tools/build-por-dentro.js           escribe
 *   node tools/build-por-dentro.js --check   no escribe; sale con 1 si algo está desfasado
 * Orden tras tocar datos:  build-por-dentro → build-fichas → build-seo → sellar.sh
 * Una vivienda que deja de estar «En venta» pierde su página (y la ficha, el botón).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ZONA = require('./mapa-zona.js');

const RAIZ = path.join(__dirname, '..');
const BASE = 'https://villasproperties.es';
const DATOS = path.join(__dirname, 'por-dentro');
const SALIDA = 'por-dentro';
const CHECK = process.argv.includes('--check');
const WA = '34667384965';

global.window = {};
require(path.join(RAIZ, 'properties-data.js'));
const props = global.window.VP_PROPERTIES || [];
if (!props.length) { console.error('[por-dentro] properties-data.js vacío: no se toca nada.'); process.exit(1); }

const E = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const miles = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const euro = (v) => `${miles(v)} €`;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const enVenta = (p) => p.status === 'En venta';

/* El CSP se lee de property.html, como hace build-fichas: si cambia allí, esta página lo hereda. */
const plantilla = fs.readFileSync(path.join(RAIZ, 'property.html'), 'utf8');
const csp = (plantilla.match(/<meta http-equiv="Content-Security-Policy"[^>]*>/) || [''])[0];
if (!csp) { console.error('[por-dentro] property.html no trae el CSP esperado.'); process.exit(1); }

/* El sello de caché sale del contenido: mismo fichero, mismo sello (y --check es estable). */
const sello = (rel) => crypto.createHash('sha1').update(fs.readFileSync(path.join(RAIZ, rel))).digest('hex').slice(0, 10);

const fallo = (slug, msg) => { console.error(`[por-dentro] ${slug}: ${msg}`); process.exit(1); };

function validar(slug, d) {
  const dir = path.join(RAIZ, 'assets', 'por-dentro', slug);
  const hay = (f) => fs.existsSync(path.join(dir, f));
  const conMaqueta = Boolean(d.maqueta);
  if (conMaqueta && (!d.plano || !d.fuera.noche)) fallo(slug, 'con maqueta hacen falta también «plano» y la foto de noche');
  const falta = [
    `${d.fuera.dia.base}-800.webp`, `${d.fuera.dia.base}-1500.webp`,
    ...(conMaqueta ? [`${d.fuera.noche.base}-800.webp`, `${d.fuera.noche.base}-1500.webp`, d.maqueta.dia, d.maqueta.noche, d.plano.archivo] : []),
    ...(d.recorrido ? [d.recorrido.video, d.recorrido.cartel] : []),
    ...d.estancias.flatMap((e) => [e.foto, e.fotoGrande]),
  ].filter((f) => !hay(f));
  if (falta.length) fallo(slug, `faltan imágenes en assets/por-dentro/${slug}/: ${falta.join(', ')}`);
  const ids = new Set();
  d.estancias.forEach((e) => {
    if (!/^[a-z0-9-]+$/.test(e.id) || ids.has(e.id)) fallo(slug, `id de estancia repetido o no válido: ${e.id}`);
    ids.add(e.id);
    if (!e.nombre || !e.texto || !e.alt || !e.foto || !e.fotoGrande) fallo(slug, `a la estancia ${e.id} le falta nombre, texto, alt o alguna de sus dos fotos`);
    if (/\d\s*m²|\d\s*m2/.test(e.texto)) fallo(slug, `la estancia ${e.id} lleva metros en el texto: el plano es orientativo, no se publican`);
    if (d.recorrido && !Number.isFinite(e.segundo)) fallo(slug, `la estancia ${e.id} no dice en qué «segundo» del vídeo empieza`);
    if (conMaqueta) ['maqueta', 'plano'].forEach((k) => {
      if (!Array.isArray(e[k]) || e[k].length < 3) fallo(slug, `la estancia ${e.id} no tiene zona «${k}»`);
    });
  });
}

/* ---------- El pie: dónde está (los mapas, en tools/mapa-zona.js) ---------- */
function pie(p) {
  const marca = `<p class="pie-marca"><img src="../assets/brand/logo-disc.webp" width="72" height="72" loading="lazy" alt=""><span>Villa’s Properties</span></p>`;
  if (!ZONA.hayMapa(p)) return `<footer class="pie" id="donde">${marca}</footer>`;
  return `<footer class="pie" id="donde" aria-labelledby="titulo-donde">
  <div class="pie-texto">
    ${marca}
    <h2 id="titulo-donde">Dónde está</h2>
    <p class="pie-zona">${E(p.zone)}, ${E(p.town)}. Sur de Tenerife.</p>
    <p class="pie-nota">Ubicación aproximada: la zona, no el portal.</p>
    <p><a class="enlace" href="${ZONA.enlaceMaps(p)}" target="_blank" rel="noopener">Ver la zona en Google Maps</a></p>
    <p class="pie-nota">Contorno © OpenStreetMap</p>
  </div>
  ${ZONA.mapas(p)}
</footer>`;
}

/* Lo que cambia entre las dos versiones: la escena, la barra, el panel y el aviso. */
function piezasSinMaqueta(p, d, img) {
  const primera = d.estancias[0];
  const video = d.recorrido ? `
      <video class="rec-video" id="rec-video" data-src="${img}/${E(d.recorrido.video)}" poster="${img}/${E(d.recorrido.cartel)}" width="${d.recorrido.ancho}" height="${d.recorrido.alto}" muted playsinline loop preload="none" aria-hidden="true" tabindex="-1"></video>` : '';
  return {
    escena: `    <div class="escena recorrido" id="escena">
      <img class="rec-foto" id="rec-foto" data-src="${img}/${E(primera.fotoGrande)}" width="1500" height="1125" decoding="async" alt="${E(primera.alt)}">${video}
    </div>`,
    pista: 'Las estancias van pasando solas. Pulsa una para verla a pantalla completa.',
    estancia: '',
    aviso: `${d.recorrido ? 'Recorrido animado a partir de las fotos de la ficha: el movimiento de cámara es un efecto.' : 'Recorrido hecho con las fotos de la ficha.'}${d.decoracionVirtual ? ' Parte de la decoración es virtual.' : ''}`,
    barra: `<div class="barra" role="group" aria-label="Recorrido">
  <div class="par"><button type="button" id="rec-pausa">Pausar</button></div>
</div>`,
    volver: '<span>← Volver al recorrido</span>',
  };
}

function pagina(p, d) {
  const conMaqueta = Boolean(d.maqueta);
  const img = `../assets/por-dentro/${p.slug}`;
  const ficha = `../vivienda-${p.slug}.html`;
  const cifras = [euro(p.price), `${p.built} m² construidos`, plural(p.beds, 'habitación', 'habitaciones'), plural(p.baths, 'baño', 'baños')].join(' · ');
  const resumen = [
    ['Precio', euro(p.price)],
    ['Superficie', `${p.built} m² construidos · ${p.useful} m² útiles`],
    ['Distribución', `${plural(p.beds, 'habitación', 'habitaciones')} · ${plural(p.baths, 'baño', 'baños')}`],
  ]; /* el resto de la ficha técnica está en la ficha: aquí, lo justo para no tapar la vivienda */
  /* Si la maqueta trae su entorno, la imagen es más grande que el encuadre de la lámina: se
     coloca de modo que la vivienda caiga exactamente donde caía la maqueta sola. */
  const mc = conMaqueta ? d.maqueta.marco : null;
  const pct = (v) => `${(v * 100).toFixed(3)}%`;
  const encaje = mc ? ` style="left:-${pct(mc.x / mc.w)};top:-${pct(mc.y / mc.h)};width:${pct(1 / mc.w)};height:${pct(1 / mc.h)}"` : '';
  const claseMaqueta = mc ? 'capa maqueta con-entorno' : 'capa maqueta';
  const srcset = (base) => `${img}/${base}-800.webp 800w, ${img}/${base}-1500.webp 1500w`;
  const datos = {
    vivienda: { ref: p.ref, titulo: p.title, zona: p.zone, precio: euro(p.price), whatsapp: WA },
    lienzo: conMaqueta ? d.maqueta.lienzo : undefined,
    /* Sin maqueta: el recorrido. «video» puede no venir; entonces pasan las fotos. */
    recorrido: conMaqueta ? undefined : { video: Boolean(d.recorrido) },
    /* La imagen con entorno también hace de suelo durante el vuelo. */
    entorno: mc ? { marco: mc, dia: `${img}/${d.maqueta.dia}`, noche: `${img}/${d.maqueta.noche}` } : null,
    plano: !conMaqueta ? undefined : { pxPorMetro: d.plano.pxPorMetro, x0: d.plano.x0, y0: d.plano.y0, yMin: d.plano.yMin },
    /* El modelo 3D del vuelo (tools/plano-a-modelo.js). Si la vivienda no lo tiene, la página
       entra con el movimiento sencillo de la lámina. */
    modelo: conMaqueta && d.modelo ? { ...d.modelo, '//': undefined, lienzo: d.maqueta.lienzo } : null,
    estancias: d.estancias.map((e) => ({ id: e.id, nombre: e.nombre, texto: e.texto, foto: `${img}/${e.foto}`, fotoGrande: `${img}/${e.fotoGrande}`, alt: e.alt, maqueta: e.maqueta, plano: e.plano,
      /* Opcionales: dónde va el rótulo (lienzo de la maqueta) y el punto (metros del plano), si en el centro estorban. */
      rotulo: e.rotulo, punto: e.punto, segundo: conMaqueta ? undefined : e.segundo })),
  };
  /* «</» no puede aparecer dentro de un <script>: se escapa al volcar el JSON. */
  const json = JSON.stringify(datos).replace(/</g, '\\u003c');
  const t = `${p.titleShort}, por dentro | Villa’s`;
  const desc = `${p.titleShort} (${p.zone}), estancia por estancia: ${conMaqueta ? 'maqueta amueblada, plano orientativo y fotos' : 'recorrido y fotos'}. Ref. ${p.ref}.`;
  const sin = conMaqueta ? null : piezasSinMaqueta(p, d, img);

  return `<!doctype html>
<html lang="es" data-vista="fuera" data-modo="${conMaqueta ? 'maqueta' : 'recorrido'}" data-luz="dia">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${E(t)}</title>
<!-- por-dentro (generado por tools/build-por-dentro.js desde properties-data.js y tools/por-dentro/${p.slug}.json: no editar a mano) -->
<meta name="description" content="${E(desc)}">
<link rel="canonical" href="${BASE}/vivienda-${p.slug}.html">
<meta name="robots" content="noindex,follow">
<meta name="theme-color" content="#5f8075">
<link rel="icon" type="image/webp" href="../assets/brand/logo-placeholder.webp">
${csp}
<meta name="referrer" content="strict-origin-when-cross-origin">
<link rel="preload" as="image" href="${img}/${d.fuera.dia.base}-1500.webp" imagesrcset="${srcset(d.fuera.dia.base)}" imagesizes="100vw" fetchpriority="high">
<link rel="stylesheet" href="por-dentro.css?v=${sello('por-dentro/por-dentro.css')}">
</head>
<body>

<header class="cabecera">
  <a class="marca" href="../index.html"><img src="../assets/brand/logo-disc.webp" width="44" height="44" alt=""><span>Villa’s Properties</span></a>
  <button class="pildora accion" type="button" id="abrir-visita">Pedir visita</button>
</header>

<main class="vi" id="vi">

  <section class="fuera" id="fuera" aria-labelledby="titulo">
    <img class="fuera-foto fuera-dia" src="${img}/${d.fuera.dia.base}-1500.webp"
         srcset="${srcset(d.fuera.dia.base)}" sizes="100vw"
         width="${d.fuera.dia.ancho}" height="${d.fuera.dia.alto}" fetchpriority="high" decoding="async"
         alt="${E(d.fuera.dia.alt)}">${sin ? '' : `
    <img class="fuera-foto fuera-noche" data-src="${img}/${d.fuera.noche.base}-1500.webp"
         data-srcset="${srcset(d.fuera.noche.base)}" sizes="100vw"
         width="${d.fuera.noche.ancho}" height="${d.fuera.noche.alto}" decoding="async"
         alt="${E(d.fuera.noche.alt)}">`}
    <div class="fuera-texto">
      <p class="ref">Ref. ${E(p.ref)} · ${E(p.zone)}, ${E(p.town)}</p>
      <h1 id="titulo">${E(p.title)}</h1>
      <p class="cifras">${E(cifras)}</p>
      <p class="fuera-botones">
        <button class="pildora clara" type="button" id="entrar">Ver la vivienda por dentro</button>
        <a class="enlace" href="${ficha}">Ficha completa</a>
        <a class="enlace" href="#donde">Dónde está</a>
      </p>
    </div>
  </section>

  <section class="dentro" id="dentro" aria-labelledby="titulo-dentro" inert>
${sin ? sin.escena : `    <div class="escena" id="escena">
      <div class="lamina" id="lamina">
        <div class="vuelo" id="vuelo" aria-hidden="true"><div class="vuelo-lienzo" id="vuelo-lienzo"><div class="capa3d"><div class="mundo" id="mundo-suelo"></div></div><div class="capa3d"><div class="mundo" id="mundo"></div></div></div></div>
        <img class="${claseMaqueta} maqueta-dia"${encaje} data-src="${img}/${E(d.maqueta.dia)}" width="${d.maqueta.ancho}" height="${d.maqueta.alto}" decoding="async"
             alt="${E(d.maqueta.alt)}">
        <img class="${claseMaqueta} maqueta-noche"${encaje} data-src="${img}/${E(d.maqueta.noche)}" width="${d.maqueta.ancho}" height="${d.maqueta.alto}" decoding="async" alt="">
        <img class="capa plano" data-src="${img}/${E(d.plano.archivo)}" width="${d.plano.ancho}" height="${d.plano.alto}" decoding="async"
             alt="${E(d.plano.alt)}">
        <svg class="zonas zonas-maqueta" id="zonas-maqueta" viewBox="0 0 ${d.maqueta.lienzo[0]} ${d.maqueta.lienzo[1]}" aria-hidden="true"></svg>
        <svg class="zonas zonas-plano" id="zonas-plano" viewBox="0 0 ${d.plano.lienzo[0]} ${d.plano.lienzo[1]}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"></svg>
        <div class="rotulos" id="rotulos"></div>
      </div>
    </div>`}

    <aside class="panel" id="panel">
      <div class="indice-cab">
        <button class="enlace" type="button" id="salir">← Volver a la foto</button>
        <p class="ref">Ref. ${E(p.ref)} · ${E(p.zone)}</p>
        <h2 id="titulo-dentro" tabindex="-1">La vivienda, estancia por estancia</h2>
      </div>
      <ol class="estancias" id="estancias" aria-label="Estancias"></ol>
      <p class="vistas" id="vistas" aria-live="polite"></p>
      <p class="todo-visto" id="todo-visto" hidden>Ya la conoces por dentro. <button class="enlace" type="button" id="visita-final">¿La vemos en persona?</button></p>
      <div class="detalle" aria-live="polite">
        <div class="resumen" id="resumen">
          <p class="pista">${sin ? sin.pista : 'Pulsa una estancia para verla por dentro.'}</p>
          <dl class="datos">
  ${resumen.map(([k, v]) => `          <div><dt>${E(k)}</dt><dd>${E(v)}</dd></div>`).join('\n')}
          </dl>
          <p class="a-ficha"><a class="enlace" href="${ficha}">Ver la ficha completa</a></p>
          <p class="a-ficha"><a class="enlace" href="#donde">Dónde está</a></p>
        </div>${sin ? sin.estancia : `
        <figure class="estancia" id="estancia" hidden>
          <button class="ampliar" type="button" id="sala-ampliar" aria-label="Ver la foto a pantalla completa">
            <img id="estancia-foto" src="${img}/${E(d.estancias[0].foto)}" width="900" height="675" loading="lazy" decoding="async" alt="${E(d.estancias[0].alt)}">
          </button>
          <figcaption>
            <h3 id="estancia-nombre"></h3>
            <p id="estancia-texto"></p>
            <p class="fuente">Foto de la ficha. Púlsala para verla a pantalla completa.</p>
          </figcaption>
        </figure>`}
      </div>
    </aside>
    <p class="aviso">${sin ? sin.aviso : `${mc ? 'Maqueta y jardín ilustrativos, y plano orientativo, sin escala: la distribución, las medidas y la posición dentro de la urbanización pueden variar. No se representan las viviendas colindantes.' : 'Maqueta ilustrativa y plano orientativo, sin escala: la distribución y las medidas pueden variar.'} Los muebles se han tomado de las fotos de la ficha.`}</p>
  </section>
</main>

${pie(p)}

${sin ? sin.barra : `<div class="barra" role="group" aria-label="Cómo ver la vivienda">
  <div class="par" id="par-modo" role="group" aria-label="Vista">
    <button type="button" data-modo="maqueta" aria-pressed="true">Maqueta</button>
    <button type="button" data-modo="plano" aria-pressed="false">Plano</button>
  </div>
  <div class="par" id="par-luz" role="group" aria-label="Luz">
    <button type="button" data-luz="dia" aria-pressed="true">Día</button>
    <button type="button" data-luz="noche" aria-pressed="false">Noche</button>
  </div>
</div>`}

<dialog class="sala" id="sala" aria-labelledby="sala-nombre">
  <img class="sala-foto" id="sala-foto" src="${img}/${E(d.estancias[0].fotoGrande)}" width="1500" height="1000" loading="lazy" decoding="async" alt="${E(d.estancias[0].alt)}">
  <button class="sala-volver" type="button" id="sala-volver">
    ${sin ? sin.volver : `<img class="sala-mini" data-src="${img}/${E(d.maqueta.dia)}" width="${d.maqueta.ancho}" height="${d.maqueta.alto}" decoding="async" alt="">
    <span>Volver a la maqueta</span>`}
  </button>
  <button class="pildora accion sala-visita" type="button" id="sala-visita">Pedir visita</button>
  <div class="sala-pie">
    <p class="ref" id="sala-cuenta"></p>
    <h2 id="sala-nombre"></h2>
    <p id="sala-texto"></p>
  </div>
  <nav class="sala-nav" aria-label="Estancias">
    <button type="button" class="sala-paso" id="sala-ant" aria-label="Estancia anterior">‹</button>
    <ol id="sala-lista"></ol>
    <button type="button" class="sala-paso" id="sala-sig" aria-label="Estancia siguiente">›</button>
  </nav>
</dialog>

<dialog class="visita" id="visita" aria-labelledby="visita-titulo">
  <form id="visita-form" method="dialog">
    <h2 id="visita-titulo">Pedir visita</h2>
    <p class="visita-sub">Ref. ${E(p.ref)} · ${E(p.titleShort)}. Elige un día y te confirmamos la hora por WhatsApp.</p>
    <label for="visita-dia">Día</label>
    <input type="date" id="visita-dia" name="dia" required>
    <fieldset>
      <legend>Cuándo te viene mejor</legend>
      <label class="radio"><input type="radio" name="momento" value="por la mañana" checked> Por la mañana</label>
      <label class="radio"><input type="radio" name="momento" value="por la tarde"> Por la tarde</label>
    </fieldset>
    <label for="visita-nombre">Tu nombre <span class="opcional">(opcional)</span></label>
    <input type="text" id="visita-nombre" name="nombre" maxlength="60" autocomplete="given-name">
    <div class="visita-botones">
      <button class="pildora accion" type="submit" value="enviar">Enviar por WhatsApp</button>
      <button class="enlace" type="button" id="cerrar-visita">Cancelar</button>
    </div>
  </form>
</dialog>

<script type="application/json" id="por-dentro-datos">${json}</script>
<script src="por-dentro.js?v=${sello('por-dentro/por-dentro.js')}" defer></script>
</body>
</html>
`;
}

/* ---------- Escritura (o comprobación) ---------- */
let desfasados = 0;
const escribe = (rel, contenido) => {
  const abs = path.join(RAIZ, rel);
  const actual = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null;
  if (actual === contenido) return;
  desfasados += 1;
  if (CHECK) { console.error(`[por-dentro] DESFASADO: ${rel}`); return; }
  fs.writeFileSync(abs, contenido, 'utf8');
};

/* <slug>.plano-2d.json es el plano del que sale el modelo 3D (tools/plano-a-modelo.js): no es una vivienda. */
const fuentes = fs.existsSync(DATOS) ? fs.readdirSync(DATOS).filter((f) => f.endsWith('.json') && !f.endsWith('.plano-2d.json')).sort() : [];
const vigentes = new Set();
fuentes.forEach((f) => {
  const slug = f.replace(/\.json$/, '');
  const d = JSON.parse(fs.readFileSync(path.join(DATOS, f), 'utf8'));
  if (d.slug !== slug) fallo(slug, `el «slug» del JSON (${d.slug}) no coincide con el nombre del fichero`);
  const p = props.find((x) => x.slug === slug);
  if (!p) { console.warn(`[por-dentro] ${slug}: ya no está en properties-data.js; no se genera página`); return; }
  if (!enVenta(p)) { console.warn(`[por-dentro] ${slug}: estado «${p.status}»; no se genera página`); return; }
  validar(slug, d);
  vigentes.add(`${slug}.html`);
  escribe(`${SALIDA}/${slug}.html`, pagina(p, d));
});

/* Huérfanas: por-dentro/*.html cuya vivienda ya no está en venta o ya no tiene datos. */
const dirSalida = path.join(RAIZ, SALIDA);
(fs.existsSync(dirSalida) ? fs.readdirSync(dirSalida) : []).filter((f) => f.endsWith('.html') && !vigentes.has(f)).forEach((f) => {
  desfasados += 1;
  if (CHECK) { console.error(`[por-dentro] HUÉRFANA: ${SALIDA}/${f}`); return; }
  fs.unlinkSync(path.join(dirSalida, f));
  console.warn(`[por-dentro] borrada ${SALIDA}/${f}: añade en _redirects  /${SALIDA}/${f}  /properties.html  301`);
});

if (CHECK) {
  if (desfasados) { console.error(`[por-dentro] ${desfasados} fichero(s) desfasado(s): ejecuta node tools/build-por-dentro.js`); process.exit(1); }
  console.log('[por-dentro] al día');
} else {
  console.log(`[por-dentro] ${vigentes.size} página(s) · ${desfasados} fichero(s) escritos`);
}
