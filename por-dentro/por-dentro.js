// La vivienda por dentro — villasproperties.es
// Foto → maqueta amueblada → estancias (rótulo sobre la maqueta, foto a pantalla completa)
// → plano → día/noche → pedir visita. Debajo de todo, el pie con el mapa de la zona.
// Sin maqueta (viviendas sin boceto): foto → recorrido por las estancias → foto a pantalla completa.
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
  const RECORRIDO = DATOS.recorrido || null; // solo en la versión sin maqueta
  const MODELO = DATOS.modelo; // muros y suelos en 3D para el vuelo de entrada; puede no venir

  // Plano: metros del plano orientativo → píxeles de la imagen del plano.
  const aPlano = ([x, y]) => [PLANO.x0 + x * PLANO.pxPorMetro, PLANO.y0 + (y - PLANO.yMin) * PLANO.pxPorMetro];

  const raiz = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const porId = (id) => ESTANCIAS.find((e) => e.id === id) || null;

  const estado = { vista: 'fuera', modo: RECORRIDO ? 'recorrido' : 'maqueta', luz: 'dia', activa: null, sala: null };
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
    // El velo que apaga lo no elegido cubre también el entorno, que desborda la lámina.
    const todo = { x: -ancho * 1.5, y: -alto * 1.5, width: ancho * 4, height: alto * 4 };
    const mascara = nodo('mask', { id: idMascara, maskUnits: 'userSpaceOnUse', ...todo });
    mascara.append(nodo('rect', { ...todo, fill: '#fff' }));
    const hueco = nodo('polygon', { points: '', fill: '#000' });
    mascara.append(hueco);
    defs.append(mascara);
    svg.append(defs);
    svg.append(nodo('rect', { class: 'velo', ...todo, mask: `url(#${idMascara})` }));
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
      const [cx, cy] = e.punto ? aPlano(e.punto) : centro(e.plano.map(aPlano));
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
      const [cx, cy] = e.rotulo || centro(e.maqueta);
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
      if (!RECORRIDO) {
        b.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse') elegir(e.id); });
        b.addEventListener('focus', () => elegir(e.id));
      }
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
    if (RECORRIDO || estado.activa === id) return;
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
    if ($('sala-ampliar')) $('sala-ampliar').addEventListener('click', () => { if (estado.activa) abrirSala(estado.activa); });
    sala.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowLeft') paso(-1);
      if (ev.key === 'ArrowRight') paso(1);
    });
    sala.addEventListener('close', () => {
      const anterior = estado.sala;
      estado.sala = null;
      if (RECORRIDO && anterior) { recorrer.ir(porId(anterior)); recorrer.seguir(); }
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
    if (RECORRIDO) recorrer.parar();
    const foto = $('sala-foto');
    foto.src = e.fotoGrande;
    foto.alt = e.alt;
    $('sala-cuenta').textContent = `${String(ESTANCIAS.indexOf(e) + 1).padStart(2, '0')} / ${String(ESTANCIAS.length).padStart(2, '0')}`;
    $('sala-nombre').textContent = e.nombre;
    $('sala-texto').textContent = e.texto;
    if (!sala.open) sala.showModal(); // antes de centrar la barra: cerrada no se puede desplazar
    enSala.forEach((b, clave) => {
      if (clave === id) {
        b.setAttribute('aria-current', 'true');
        b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: movimientoReducido ? 'auto' : 'smooth' });
      } else b.removeAttribute('aria-current');
    });
  }

  // ── El recorrido (sin maqueta): las estancias pasan una tras otra, a toda la escena ──
  // Con vídeo, manda su reloj: cada estancia empieza en su «segundo». Sin vídeo —o si no se
  // puede cargar, hay ahorro de datos o se pide menos movimiento— pasan las fotos.
  const recorrer = (() => {
    const PASO = 5000;
    let conVideo = false; let pausado = movimientoReducido; let actual = null; let reloj = 0;

    const senalar = (e) => {
      if (!e || e === actual) return;
      actual = e;
      botones.forEach((b, id) => {
        const es = id === e.id;
        b.classList.toggle('activa', es);
        if (es) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
        // en móvil la lista es una fila que se desplaza de lado: sin mover la página
        if (es) { const ol = $('estancias'); ol.scrollTo({ left: b.parentNode.offsetLeft - (ol.clientWidth - b.offsetWidth) / 2, behavior: movimientoReducido ? 'auto' : 'smooth' }); }
      });
      if (estado.vista === 'dentro') marcarVista(e);
    };
    const mostrar = (e) => {
      const foto = $('rec-foto');
      delete foto.dataset.src;
      foto.src = e.fotoGrande;
      foto.alt = e.alt;
      foto.classList.remove('avanza');
      void foto.offsetWidth; // reinicia el acercamiento
      foto.classList.add('avanza');
      senalar(e);
    };
    const programar = () => {
      clearTimeout(reloj);
      if (conVideo || pausado) return;
      reloj = setTimeout(() => {
        mostrar(ESTANCIAS[(ESTANCIAS.indexOf(actual) + 1) % ESTANCIAS.length]);
        programar();
      }, PASO);
    };
    const boton = () => { $('rec-pausa').textContent = pausado ? 'Reproducir' : 'Pausar'; raiz.toggleAttribute('data-pausado', pausado); };

    const ir = (e) => {
      if (conVideo) { $('rec-video').currentTime = e.segundo + 0.05; senalar(e); } else { mostrar(e); programar(); }
    };
    const parar = () => { clearTimeout(reloj); if (conVideo) $('rec-video').pause(); };
    const seguir = () => {
      if (estado.vista !== 'dentro' || $('sala').open || pausado) return;
      if (conVideo) $('rec-video').play().catch(() => { pausado = true; boton(); }); else programar();
    };
    const aFotos = () => { conVideo = false; raiz.removeAttribute('data-con-video'); mostrar(actual || ESTANCIAS[0]); programar(); };

    const empezar = () => {
      boton();
      const v = $('rec-video');
      const red = navigator.connection || {};
      const justo = red.saveData === true || /(^|-)2g/.test(red.effectiveType || '');
      if (!v || movimientoReducido || justo) { mostrar(actual || ESTANCIAS[0]); programar(); return; }
      if (v.dataset.src) {
        v.muted = true;
        v.addEventListener('error', aFotos, { once: true });
        v.addEventListener('timeupdate', () => {
          const t = v.currentTime;
          senalar([...ESTANCIAS].reverse().find((e) => t >= e.segundo) || ESTANCIAS[0]);
        });
        v.src = v.dataset.src;
        delete v.dataset.src;
      }
      conVideo = true;
      raiz.setAttribute('data-con-video', '');
      senalar(actual || ESTANCIAS[0]);
      marcarVista(actual);
      seguir();
    };
    const montar = () => {
      $('rec-pausa').addEventListener('click', () => { pausado = !pausado; boton(); if (pausado) parar(); else seguir(); });
      document.addEventListener('visibilitychange', () => { if (document.hidden) parar(); else seguir(); });
    };
    return { montar, empezar, ir, parar, seguir };
  })();

  // ── El vuelo: un modelo 3D de la vivienda, levantado desde el plano ───────
  // Suelos y muros son planos de HTML colocados en el espacio (CSS 3D). La cámara empieza baja
  // y de lado, sube girando y acaba justo en la postura de la maqueta, que aparece encima.
  let vuelo = null;
  let sueloVuelo = null;

  // Homografía: la transformación que lleva cuatro puntos de un plano a otros cuatro.
  function homografia(origen, destino) {
    const A = []; const b = [];
    origen.forEach(([x, y], i) => {
      const [u, v] = destino[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    });
    for (let c = 0; c < 8; c += 1) { // eliminación de Gauss con pivote
      let p = c;
      for (let r = c + 1; r < 8; r += 1) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
      for (let r = 0; r < 8; r += 1) {
        if (r === c) continue;
        const f = A[r][c] / A[c][c];
        for (let k = c; k < 8; k += 1) A[r][k] -= f * A[c][k];
        b[r] -= f * b[c];
      }
    }
    const h = b.map((v, i) => v / A[i][i]);
    return [[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1]];
  }
  const aplicar = (h, [x, y]) => {
    const w = h[2][0] * x + h[2][1] * y + h[2][2];
    return [(h[0][0] * x + h[0][1] * y + h[0][2]) / w, (h[1][0] * x + h[1][1] * y + h[1][2]) / w];
  };

  // La imagen del entorno, tendida en el plano del suelo del modelo de modo que, vista desde la
  // postura final de la cámara, caiga exactamente donde está la imagen fija de la lámina.
  function montarSuelo(ancho, alto) {
    const ent = DATOS.entorno;
    if (!ent) return;
    const c = MODELO.camara;
    const fin = new DOMMatrix(postura(c.tx, c.ty, c.giroX, 0, 1, c));
    const d = c.perspectiva;
    const aLienzo = ([X, Y]) => { // punto del suelo → dónde se ve en el lienzo con la cámara final
      const p = fin.transformPoint(new DOMPoint(X, Y, 0));
      const f = d / (d - p.z);
      return [ancho / 2 + (p.x - ancho / 2) * f, alto / 2 + (p.y - alto / 2) * f];
    };
    const enSuelo = [[-300, -500], [300, -500], [300, 500], [-300, 500]];
    const lienzoASuelo = homografia(enSuelo.map(aLienzo), enSuelo);
    // rectángulo de la imagen con entorno, en unidades del lienzo
    const mc = ent.marco;
    const L = -(mc.x / mc.w) * ancho; const T = -(mc.y / mc.h) * alto;
    const W = ancho / mc.w; const H = alto / mc.h;
    const esquinas = [[0, 0], [W, 0], [W, H], [0, H]];
    const h = homografia(esquinas, esquinas.map(([x, y]) => aplicar(lienzoASuelo, [x + L, y + T])));
    const img = crear('img', 'suelo-entorno');
    img.alt = '';
    img.width = Math.round(W); img.height = Math.round(H);
    img.style.width = `${W}px`; img.style.height = `${H}px`;
    img.style.transform = `matrix3d(${h[0][0]}, ${h[1][0]}, 0, ${h[2][0]}, ${h[0][1]}, ${h[1][1]}, 0, ${h[2][1]}, 0, 0, 1, 0, ${h[0][2]}, ${h[1][2]}, 0, ${h[2][2]})`;
    $('mundo-suelo').append(img);
    sueloVuelo = img;
  }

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
    lienzo.querySelectorAll('.capa3d').forEach((capa) => { capa.style.perspective = `${MODELO.camara.perspectiva}px`; });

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

    montarSuelo(ancho, alto);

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

  // El suelo del vuelo se pide y se descodifica ANTES de despegar: si no, el primer medio
  // segundo del vuelo se queda clavado esperando a la imagen.
  function prepararSuelo() {
    if (!sueloVuelo) return;
    const src = estado.luz === 'noche' ? DATOS.entorno.noche : DATOS.entorno.dia;
    if (sueloVuelo.getAttribute('src') === src) return;
    sueloVuelo.src = src;
    if (sueloVuelo.decode) sueloVuelo.decode().catch(() => {});
  }

  function volar() {
    const c = MODELO.camara;
    const [ancho, alto] = MODELO.lienzo;
    const camino = [
      { transform: postura(ancho * 0.5, alto * 0.62, 62, -34, 1.4, c), offset: 0 },
      { transform: postura(ancho * 0.5, alto * 0.56, 46, -15, 1.15, c), offset: 0.55 },
      { transform: postura(c.tx, c.ty, c.giroX, 0, 1, c), offset: 1 },
    ];
    const opciones = { duration: 2600, easing: 'cubic-bezier(.45, 0, .2, 1)', fill: 'forwards' };
    prepararSuelo();
    raiz.dataset.volando = '';
    const mundos = [$('mundo'), $('mundo-suelo')];
    mundos.forEach((m) => m.getAnimations().forEach((a) => a.cancel())); // un vuelo anterior no deja rastro
    mundos[1].animate(camino, opciones);
    vuelo = mundos[0].animate(camino, opciones);
    vuelo.finished.then(aterrizar, () => {});
  }

  function aterrizar() {
    raiz.dataset.aterrizando = '';
    delete raiz.dataset.volando;
    vuelo = null;
    setTimeout(() => { delete raiz.dataset.aterrizando; }, 800);
  }

  // ── Encuadre: la vivienda ocupa todo el sitio que deja la pantalla ────────
  // El panel (o, en móvil, el título y las estancias) y las barras dejan un hueco; la lámina
  // se mete en él lo más grande que quepa. SIEMPRE de pie (orden de Jose, 1-ene-2027): la
  // terraza arriba, tal como está dibujado el plano, también en pantallas apaisadas.
  function encuadrar() {
    if (RECORRIDO) return; // ahí la escena es la propia imagen, a sangre
    const escena = $('escena');
    const W = escena.clientWidth; const H = escena.clientHeight;
    if (!W || !H) return;
    const movil = window.matchMedia('(max-width: 760px)').matches;
    const panel = $('panel').getBoundingClientRect();
    const hueco = movil
      ? { izq: 10, der: 10, arriba: 158, abajo: 172 }
      : { izq: Math.round(panel.right - escena.getBoundingClientRect().left) + 26, der: 26, arriba: 70, abajo: 84 };
    const ancho = Math.max(140, W - hueco.izq - hueco.der);
    const alto = Math.max(180, H - hueco.arriba - hueco.abajo);
    const proporcion = DATOS.lienzo[0] / DATOS.lienzo[1]; // ancho / alto de la lámina
    escena.style.setProperty('--cx', `${Math.round(hueco.izq + ancho / 2)}px`);
    escena.style.setProperty('--cy', `${Math.round(hueco.arriba + alto / 2)}px`);
    escena.style.setProperty('--lw', `${Math.round(Math.min(ancho, alto * proporcion))}px`);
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
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (conVuelo === true && MODELO && !movimientoReducido) volar();
    pintar();
    $('titulo-dentro').focus({ preventScroll: true });
    cargar('.maqueta-dia, .plano, .sala-mini');
    if (RECORRIDO) recorrer.empezar();
  }

  function salir() {
    if (vuelo) { $('mundo-suelo').getAnimations().forEach((a) => a.cancel()); vuelo.cancel(); aterrizar(); }
    if (RECORRIDO) recorrer.parar();
    estado.vista = 'fuera';
    elegir(null);
    window.scrollTo({ top: 0, behavior: 'instant' });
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
    prepararSuelo();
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

  // El pie pasa por debajo de las piezas fijas: la barra se aparta y el logotipo de arriba deja paso al del pie.
  function montarPie() {
    const pie = $('donde');
    const mirar = () => {
      const y = pie.getBoundingClientRect().top;
      raiz.toggleAttribute('data-pie', y < window.innerHeight - 90);
      raiz.toggleAttribute('data-pie-arriba', y < 76);
      raiz.toggleAttribute('data-bajando', window.scrollY > 24);
    };
    window.addEventListener('scroll', mirar, { passive: true });
    window.addEventListener('resize', mirar);
    mirar();
  }

  function iniciar() {
    montarLista();
    if (RECORRIDO) recorrer.montar();
    else {
      const maqueta = montarCapa($('zonas-maqueta'), 'maqueta', (p) => p);
      const plano = montarCapa($('zonas-plano'), 'plano', aPlano);
      montarRotulos(maqueta.ancho, maqueta.alto);
      montarPuntos($('zonas-plano'), plano.ancho);
    }
    montarSala();
    montarVisita();
    montarModelo();
    montarPie();
    encuadrar();
    new ResizeObserver(encuadrar).observe($('escena'));
    $('vistas').textContent = `Has visto 0 de ${ESTANCIAS.length} estancias`;

    // La maqueta no compite con la foto de entrada: se pide cuando la página ya ha cargado
    // (o antes, si alguien se acerca al botón).
    const precarga = () => { cargar('.maqueta-dia, .rec-foto'); prepararSuelo(); };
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
    if (!RECORRIDO) [$('lamina'), $('estancias')].forEach((n) => n.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') elegir(null); }));
    document.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape' || $('visita').open || $('sala').open || estado.vista !== 'dentro') return;
      if (estado.activa) elegir(null); else salir();
    });

    // Enlace directo a un estado: #dentro, #plano, #noche, #estancia=salon, #sala=salon (sin vuelo)
    const claves = location.hash.slice(1).split('&').filter(Boolean);
    const valor = (k) => (claves.map((c) => c.split('=')).find(([clave]) => clave === k) || [])[1];
    if (claves.includes('noche') && !RECORRIDO) ponerLuz('noche');
    if (claves.includes('plano') && !RECORRIDO) ponerModo('plano');
    if (claves.includes('dentro') || claves.includes('plano') || valor('estancia') || valor('sala')) entrar();
    if (porId(valor('estancia'))) elegir(valor('estancia'));
    if (porId(valor('sala'))) abrirSala(valor('sala'));
    pintar();
  }

  iniciar();
})();
