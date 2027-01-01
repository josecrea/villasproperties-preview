// La vivienda por dentro — villasproperties.es
// Foto → maqueta amueblada → estancias (rótulo sobre la maqueta, foto a pantalla completa)
// → plano → día/noche → pedir visita.
// Sin dependencias. Los datos llegan en <script type="application/json" id="por-dentro-datos">,
// que escribe tools/build-por-dentro.js desde properties-data.js y tools/por-dentro/<slug>.json.
(() => {
  'use strict';

  const SVG = 'http://www.w3.org/2000/svg';

  const bloque = document.getElementById('por-dentro-datos');
  if (!bloque) return;
  let DATOS;
  try { DATOS = JSON.parse(bloque.textContent); } catch (e) { return; }
  const VIVIENDA = DATOS.vivienda;
  const PLANO = DATOS.plano;
  const ESTANCIAS = DATOS.estancias;
  const MODELO = DATOS.modelo; // muros y suelos en 3D para el vuelo de entrada; puede no venir

  // Plano: metros del plano orientativo → píxeles de la imagen del plano.
  const aPlano = ([x, y]) => [PLANO.x0 + x * PLANO.pxPorMetro, PLANO.y0 + (y - PLANO.yMin) * PLANO.pxPorMetro];

  const raiz = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const porId = (id) => ESTANCIAS.find((e) => e.id === id) || null;

  const estado = { vista: 'fuera', modo: 'maqueta', luz: 'dia', activa: null, sala: null };
  const capas = [];            // { svg, hueco, contorno, clave, convertir }
  const botones = new Map();   // id → botón de la lista
  const rotulos = new Map();   // id → rótulo sobre la maqueta
  const puntos = new Map();    // id → punto sobre el plano
  const enSala = new Map();    // id → botón de la barra de la sala
  const vistas = new Set();    // estancias que el visitante ya ha visto

  const cadena = (lista) => lista.map((p) => p.map((n) => Math.round(n * 10) / 10).join(',')).join(' ');
  const nodo = (nombre, atributos) => {
    const n = document.createElementNS(SVG, nombre);
    Object.entries(atributos).forEach(([k, v]) => n.setAttribute(k, v));
    return n;
  };
  const crear = (etiqueta, clase, texto) => {
    const n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto) n.textContent = texto;
    return n;
  };

  // Centro de una zona (centroide por áreas): ahí va su rótulo o su punto.
  const centro = (pts) => {
    let a = 0; let cx = 0; let cy = 0;
    pts.forEach(([x1, y1], i) => {
      const [x2, y2] = pts[(i + 1) % pts.length];
      const f = x1 * y2 - x2 * y1;
      a += f; cx += (x1 + x2) * f; cy += (y1 + y2) * f;
    });
    return a ? [cx / (3 * a), cy / (3 * a)] : pts[0];
  };

  // Las imágenes que no se ven al entrar se piden solo cuando hacen falta.
  function cargar(selector) {
    document.querySelectorAll(selector).forEach((img) => {
      if (img.dataset.srcset) { img.srcset = img.dataset.srcset; delete img.dataset.srcset; }
      if (img.dataset.src) { img.src = img.dataset.src; delete img.dataset.src; }
    });
  }

  // ── Zonas sobre la maqueta y sobre el plano ───────────────────────────────
  // Con ratón, pasar por encima enseña la estancia en el panel; pulsar la abre a pantalla completa.
  function montarCapa(svg, clave, convertir) {
    const [, , ancho, alto] = svg.getAttribute('viewBox').split(' ').map(Number);
    const idMascara = `hueco-${clave}`;
    const defs = nodo('defs', {});
    const mascara = nodo('mask', { id: idMascara, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: ancho, height: alto });
    mascara.append(nodo('rect', { x: 0, y: 0, width: ancho, height: alto, fill: '#fff' }));
    const hueco = nodo('polygon', { points: '', fill: '#000' });
    mascara.append(hueco);
    defs.append(mascara);
    svg.append(defs);
    svg.append(nodo('rect', { class: 'velo', x: 0, y: 0, width: ancho, height: alto, mask: `url(#${idMascara})` }));
    const contorno = nodo('polygon', { class: 'contorno', points: '' });
    svg.append(contorno);
    ESTANCIAS.forEach((e) => {
      const zona = nodo('polygon', { class: 'zona', points: cadena(e[clave].map(convertir)) });
      zona.addEventListener('click', () => abrirSala(e.id));
      zona.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse') elegir(e.id); });
      svg.append(zona);
    });
    capas.push({ svg, hueco, contorno, clave, convertir });
    return { ancho, alto };
  }

  // El plano ya lleva los nombres escritos: ahí basta un punto por estancia.
  function montarPuntos(svg, ancho) {
    ESTANCIAS.forEach((e) => {
      const [cx, cy] = centro(e.plano.map(aPlano));
      const punto = nodo('circle', { class: 'punto', cx: Math.round(cx), cy: Math.round(cy), r: (ancho * 0.022).toFixed(1) });
      svg.append(punto);
      puntos.set(e.id, punto);
    });
  }

  // Sobre la maqueta, el nombre de cada estancia. La lista de la izquierda es la vía de teclado:
  // estos rótulos son para el ratón y el dedo y no añaden paradas de tabulación.
  function montarRotulos(ancho, alto) {
    const capa = $('rotulos');
    ESTANCIAS.forEach((e) => {
      const [cx, cy] = centro(e.maqueta);
      const b = crear('button', 'rotulo', e.nombre);
      b.type = 'button';
      b.tabIndex = -1;
      b.setAttribute('aria-hidden', 'true');
      b.style.left = `${(cx / ancho * 100).toFixed(2)}%`;
      b.style.top = `${(cy / alto * 100).toFixed(2)}%`;
      b.addEventListener('click', () => abrirSala(e.id));
      b.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse') elegir(e.id); });
      capa.append(b);
      rotulos.set(e.id, b);
    });
  }

  function montarLista() {
    const lista = $('estancias');
    ESTANCIAS.forEach((e, i) => {
      const li = crear('li');
      const b = crear('button');
      b.type = 'button';
      b.append(crear('span', 'num', String(i + 1).padStart(2, '0')), crear('span', 'nom', e.nombre));
      b.addEventListener('click', () => abrirSala(e.id));
      b.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse') elegir(e.id); });
      b.addEventListener('focus', () => elegir(e.id));
      li.append(b);
      lista.append(li);
      botones.set(e.id, b);
    });
  }

  function marcarVista(e) {
    if (vistas.has(e.id)) return;
    vistas.add(e.id);
    [botones, rotulos, puntos, enSala].forEach((m) => { const n = m.get(e.id); if (n) n.classList.add('vista'); });
    $('vistas').textContent = `Has visto ${vistas.size} de ${ESTANCIAS.length} estancias`;
    if (vistas.size === ESTANCIAS.length) $('todo-visto').hidden = false;
  }

  // Estancia señalada: se ilumina en la maqueta y en el plano, y su foto sale en el panel.
  function elegir(id) {
    if (estado.activa === id) return;
    estado.activa = id;
    const e = porId(id);

    botones.forEach((b, clave) => b.classList.toggle('activa', clave === id));
    rotulos.forEach((b, clave) => b.classList.toggle('activa', clave === id));
    $('lamina').classList.toggle('con-seleccion', Boolean(e));
    capas.forEach((c) => {
      c.svg.classList.toggle('con-seleccion', Boolean(e));
      if (e) {
        const p = cadena(e[c.clave].map(c.convertir));
        c.hueco.setAttribute('points', p);
        c.contorno.setAttribute('points', p);
      }
    });

    const ficha = $('estancia');
    $('resumen').hidden = Boolean(e);
    ficha.hidden = !e;
    if (!e) return;
    marcarVista(e);
    const foto = $('estancia-foto');
    foto.loading = 'eager'; // la ficha ya está a la vista: que no espere al desplazamiento
    foto.src = e.foto;
    foto.alt = e.alt;
    $('estancia-nombre').textContent = e.nombre;
    $('estancia-texto').textContent = e.texto;
    ficha.classList.remove('entra');
    void ficha.offsetWidth; // reinicia la animación de entrada
    ficha.classList.add('entra');
  }

  // ── La sala: la foto de la estancia a pantalla completa ───────────────────
  function montarSala() {
    const sala = $('sala');
    const lista = $('sala-lista');
    ESTANCIAS.forEach((e) => {
      const li = crear('li');
      const b = crear('button', '', e.nombre);
      b.type = 'button';
      b.addEventListener('click', () => abrirSala(e.id));
      li.append(b);
      lista.append(li);
      enSala.set(e.id, b);
    });
    const paso = (d) => {
      const i = ESTANCIAS.findIndex((e) => e.id === estado.sala);
      abrirSala(ESTANCIAS[(i + d + ESTANCIAS.length) % ESTANCIAS.length].id);
    };
    $('sala-ant').addEventListener('click', () => paso(-1));
    $('sala-sig').addEventListener('click', () => paso(1));
    $('sala-volver').addEventListener('click', () => sala.close());
    $('sala-ampliar').addEventListener('click', () => { if (estado.activa) abrirSala(estado.activa); });
    sala.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowLeft') paso(-1);
      if (ev.key === 'ArrowRight') paso(1);
    });
    sala.addEventListener('close', () => {
      const anterior = estado.sala;
      estado.sala = null;
      if (anterior && botones.get(anterior)) botones.get(anterior).focus({ preventScroll: true });
    });
  }

  function abrirSala(id) {
    const e = porId(id);
    if (!e) return;
    const sala = $('sala');
    estado.sala = id;
    elegir(id);
    marcarVista(e);
    const foto = $('sala-foto');
    foto.src = e.fotoGrande;
    foto.alt = e.alt;
    $('sala-cuenta').textContent = `${String(ESTANCIAS.indexOf(e) + 1).padStart(2, '0')} / ${String(ESTANCIAS.length).padStart(2, '0')}`;
    $('sala-nombre').textContent = e.nombre;
    $('sala-texto').textContent = e.texto;
    enSala.forEach((b, clave) => {
      if (clave === id) {
        b.setAttribute('aria-current', 'true');
        b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: movimientoReducido ? 'auto' : 'smooth' });
      } else b.removeAttribute('aria-current');
    });
    if (!sala.open) sala.showModal();
  }

  // ── El vuelo: un modelo 3D de la vivienda, levantado desde el plano ───────
  // Suelos y muros son planos de HTML colocados en el espacio (CSS 3D). La cámara empieza baja
  // y de lado, sube girando y acaba justo en la postura de la maqueta, que aparece encima.
  let vuelo = null;

  function montarModelo() {
    if (!MODELO) return;
    raiz.classList.add('con-modelo');
    const m = MODELO.pxPorMetro;
    const [cx, cy] = MODELO.centro;
    const px = ([x, y]) => [(x - cx) * m, (y - cy) * m];
    const mundo = $('mundo');
    const lienzo = $('vuelo-lienzo');
    const [ancho, alto] = MODELO.lienzo;
    lienzo.style.width = `${ancho}px`;
    lienzo.style.height = `${alto}px`;
    lienzo.style.perspective = `${MODELO.camara.perspectiva}px`;

    // Suelos: un solo plano con el polígono de cada estancia.
    const todos = MODELO.suelos.flatMap((s) => s.puntos.map(px));
    const x0 = Math.min(...todos.map((p) => p[0])); const y0 = Math.min(...todos.map((p) => p[1]));
    const w = Math.max(...todos.map((p) => p[0])) - x0; const h = Math.max(...todos.map((p) => p[1])) - y0;
    const suelo = nodo('svg', { class: 'suelo', viewBox: `${x0} ${y0} ${w} ${h}`, width: w, height: h });
    suelo.style.left = `${x0}px`;
    suelo.style.top = `${y0}px`;
    MODELO.suelos.forEach((s) => suelo.append(nodo('polygon', { class: `suelo-${s.tipo}`, points: cadena(s.puntos.map(px)) })));
    mundo.append(suelo);

    // Muros: cada tramo es un plano de pie, con su tapa arriba.
    const H = MODELO.altura * m;
    const g = MODELO.grosor * m;
    MODELO.muros.forEach(([xa, ya, xb, yb]) => {
      const [x1, y1] = px([xa, ya]); const [x2, y2] = px([xb, yb]);
      const largo = Math.hypot(x2 - x1, y2 - y1);
      const giro = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
      const muro = crear('div', `muro ${Math.abs(y2 - y1) < 0.01 ? 'muro-h' : 'muro-v'}`);
      muro.style.width = `${largo.toFixed(1)}px`;
      muro.style.height = `${H}px`;
      muro.style.transform = `translate3d(${x1.toFixed(1)}px, ${y1.toFixed(1)}px, 0) rotateZ(${giro}deg) rotateX(90deg)`;
      const tapa = crear('div', 'tapa');
      tapa.style.width = `${(largo + g).toFixed(1)}px`;
      tapa.style.height = `${g}px`;
      tapa.style.transform = `translate3d(${x1.toFixed(1)}px, ${y1.toFixed(1)}px, ${H}px) rotateZ(${giro}deg) translate(${-g / 2}px, ${-g / 2}px)`;
      mundo.append(muro, tapa);
    });

    // El lienzo del modelo mide lo que el de la maqueta; se encoge o crece con la lámina.
    const ajustar = () => { lienzo.style.transform = `scale(${$('lamina').clientWidth / ancho})`; };
    new ResizeObserver(ajustar).observe($('lamina'));
    ajustar();
  }

  // Las zonas de la maqueta con las que se ajustó la cámara están trazadas a la altura de la
  // coronación de los muros, no del suelo: por eso el modelo se baja una altura de muro, para
  // que sean sus tapas las que aterricen sobre los muros de la maqueta.
  const postura = (tx, ty, giroX, giroZ, e, c) => `translate3d(${tx}px, ${ty}px, 0) rotateX(${giroX}deg) rotateZ(${giroZ}deg) `
    + `scale3d(${e * c.escala}, ${e * c.escala * c.estirarY}, ${e * c.escala}) translateZ(${-MODELO.altura * MODELO.pxPorMetro}px)`;

  function volar() {
    const c = MODELO.camara;
    const [ancho, alto] = MODELO.lienzo;
    raiz.dataset.volando = '';
    $('mundo').getAnimations().forEach((a) => a.cancel()); // un vuelo anterior no deja rastro
    vuelo = $('mundo').animate([
      { transform: postura(ancho * 0.5, alto * 0.66, 70, -38, 1.55, c), offset: 0 },
      { transform: postura(ancho * 0.5, alto * 0.58, 50, -16, 1.18, c), offset: 0.55 },
      { transform: postura(c.tx, c.ty, c.giroX, 0, 1, c), offset: 1 },
    ], { duration: 2400, easing: 'cubic-bezier(.45, 0, .2, 1)', fill: 'forwards' });
    vuelo.finished.then(aterrizar, () => {});
  }

  function aterrizar() {
    delete raiz.dataset.volando;
    vuelo = null;
  }

  // ── Estados de la página ──────────────────────────────────────────────────
  function pintar() {
    raiz.dataset.vista = estado.vista;
    raiz.dataset.modo = estado.modo;
    raiz.dataset.luz = estado.luz;
    $('fuera').inert = estado.vista !== 'fuera';
    $('dentro').inert = estado.vista !== 'dentro';
    document.querySelectorAll('#par-modo button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === estado.modo)));
    document.querySelectorAll('#par-luz button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.luz === estado.luz)));
  }

  function entrar(conVuelo) {
    estado.vista = 'dentro';
    window.scrollTo(0, 0);
    if (conVuelo === true && MODELO && !movimientoReducido) volar();
    pintar();
    $('titulo-dentro').focus({ preventScroll: true });
    cargar('.maqueta-dia, .plano, .sala-mini');
  }

  function salir() {
    if (vuelo) { vuelo.cancel(); aterrizar(); }
    estado.vista = 'fuera';
    elegir(null);
    window.scrollTo(0, 0);
    pintar();
    $('entrar').focus({ preventScroll: true });
  }

  function ponerModo(modo) {
    if (modo === 'plano') cargar('.plano');
    estado.modo = modo;
    pintar();
  }

  function ponerLuz(luz) {
    if (luz === 'noche') cargar('.fuera-noche, .maqueta-noche');
    estado.luz = luz;
    pintar();
  }

  // ── Pedir visita: compone un mensaje de WhatsApp, no guarda ni envía datos a ningún servidor.
  function hoyISO() {
    const h = new Date();
    return [h.getFullYear(), String(h.getMonth() + 1).padStart(2, '0'), String(h.getDate()).padStart(2, '0')].join('-');
  }

  function enlaceVisita(dia, momento, nombre) {
    const [a, m, d] = dia.split('-').map(Number);
    const fecha = new Date(a, m - 1, d).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const cuando = momento === 'por la tarde' ? 'por la tarde' : 'por la mañana';
    const firma = nombre ? ` Soy ${nombre}.` : '';
    const texto = `Hola, me gustaría visitar la referencia ${VIVIENDA.ref} — ${VIVIENDA.titulo} `
      + `(${VIVIENDA.zona}, ${VIVIENDA.precio}). Me vendría bien el ${fecha}, ${cuando}.${firma}`;
    return `https://wa.me/${VIVIENDA.whatsapp}?text=${encodeURIComponent(texto)}`;
  }

  function montarVisita() {
    const dialogo = $('visita');
    const dia = $('visita-dia');
    const abrir = () => { dia.min = hoyISO(); dialogo.showModal(); };
    ['abrir-visita', 'visita-final', 'sala-visita'].forEach((id) => $(id).addEventListener('click', abrir));
    $('cerrar-visita').addEventListener('click', () => dialogo.close());
    dialogo.addEventListener('click', (ev) => { if (ev.target === dialogo) dialogo.close(); });
    $('visita-form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const datos = new FormData(ev.currentTarget);
      const fecha = String(datos.get('dia') || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return;
      const nombre = String(datos.get('nombre') || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      window.open(enlaceVisita(fecha, String(datos.get('momento')), nombre), '_blank', 'noopener');
      dialogo.close();
    });
  }

  function iniciar() {
    montarLista();
    const maqueta = montarCapa($('zonas-maqueta'), 'maqueta', (p) => p);
    const plano = montarCapa($('zonas-plano'), 'plano', aPlano);
    montarRotulos(maqueta.ancho, maqueta.alto);
    montarPuntos($('zonas-plano'), plano.ancho);
    montarSala();
    montarVisita();
    montarModelo();
    $('vistas').textContent = `Has visto 0 de ${ESTANCIAS.length} estancias`;

    // La maqueta no compite con la foto de entrada: se pide cuando la página ya ha cargado
    // (o antes, si alguien se acerca al botón).
    const precarga = () => cargar('.maqueta-dia');
    if (document.readyState === 'complete') setTimeout(precarga, 300);
    else window.addEventListener('load', () => setTimeout(precarga, 300), { once: true });
    ['pointerenter', 'focus', 'touchstart'].forEach((ev) => $('entrar').addEventListener(ev, precarga, { once: true, passive: true }));

    $('entrar').addEventListener('click', () => entrar(true));
    $('salir').addEventListener('click', salir);
    document.querySelectorAll('#par-modo button').forEach((b) => b.addEventListener('click', () => ponerModo(b.dataset.modo)));
    document.querySelectorAll('#par-luz button').forEach((b) => {
      b.addEventListener('click', () => ponerLuz(b.dataset.luz));
      b.addEventListener('pointerenter', () => { if (b.dataset.luz === 'noche') cargar('.fuera-noche, .maqueta-noche'); }, { once: true });
    });
    // Al salir con el ratón de la maqueta o de la lista, se suelta la estancia señalada.
    [$('lamina'), $('estancias')].forEach((n) => n.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') elegir(null); }));
    document.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape' || $('visita').open || $('sala').open || estado.vista !== 'dentro') return;
      if (estado.activa) elegir(null); else salir();
    });

    // Enlace directo a un estado: #dentro, #plano, #noche, #estancia=salon, #sala=salon (sin vuelo)
    const claves = location.hash.slice(1).split('&').filter(Boolean);
    const valor = (k) => (claves.map((c) => c.split('=')).find(([clave]) => clave === k) || [])[1];
    if (claves.includes('noche')) ponerLuz('noche');
    if (claves.includes('plano')) ponerModo('plano');
    if (claves.includes('dentro') || claves.includes('plano') || valor('estancia') || valor('sala')) entrar();
    if (porId(valor('estancia'))) elegir(valor('estancia'));
    if (porId(valor('sala'))) abrirSala(valor('sala'));
    pintar();
  }

  iniciar();
})();
