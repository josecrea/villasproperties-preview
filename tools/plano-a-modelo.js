#!/usr/bin/env node
/* plano-a-modelo.js — Del plano 2D al modelo 3D del «vuelo» de «La vivienda por dentro».
 *
 * QUÉ HACE
 * --------
 * Lee el plano 2D de una vivienda (el JSON de la skill plano-2d-boceto: contorno, estancias,
 * puertas, aperturas, correderas; todo en metros) y escribe en tools/por-dentro/<slug>.json
 * la sección «modelo»:
 *   · muros   tramos rectos [x1, y1, x2, y2, exterior], ya sin los huecos de puertas y pasos
 *   · suelos  el polígono de cada estancia con su tipo
 *   · camara  la postura final de la cámara, ajustada para que el modelo caiga encima de la
 *             maqueta (se calcula con las zonas «maqueta» y «plano» de cada estancia)
 * Con eso, por-dentro.js levanta los muros y hace volar la cámara hasta la maqueta.
 *
 *   node tools/plano-a-modelo.js <plano-2d.json> <slug>           escribe
 *   node tools/plano-a-modelo.js <plano-2d.json> <slug> --ver     solo enseña el resultado
 *
 * El plano es orientativo: el modelo sirve para el movimiento, no para medir nada.
 * Solo entiende muros horizontales y verticales (como el generador del plano).
 */
'use strict';

const fs = require('fs');
const path = require('path');

const [rutaPlano, slug, ...resto] = process.argv.slice(2);
if (!rutaPlano || !slug) { console.error('uso: node tools/plano-a-modelo.js <plano-2d.json> <slug> [--ver]'); process.exit(2); }
const VER = resto.includes('--ver');
const rutaDatos = path.join(__dirname, 'por-dentro', `${slug}.json`);
const plano = JSON.parse(fs.readFileSync(rutaPlano, 'utf8'));
const datos = JSON.parse(fs.readFileSync(rutaDatos, 'utf8'));

const R = (n) => Math.round(n * 1000) / 1000;
const EPS = 1e-6;

/* ---------- Muros: aristas del contorno y de las estancias, unidas y con sus huecos ---------- */
const lineas = new Map(); // «h:5.71» → [[desde, hasta], …]
const exteriores = new Map();
function arista([x1, y1], [x2, y2], destino) {
  if (Math.abs(y1 - y2) < EPS && Math.abs(x1 - x2) > EPS) {
    const k = `h:${R(y1)}`; destino.set(k, [...(destino.get(k) || []), [Math.min(x1, x2), Math.max(x1, x2)]]);
  } else if (Math.abs(x1 - x2) < EPS && Math.abs(y1 - y2) > EPS) {
    const k = `v:${R(x1)}`; destino.set(k, [...(destino.get(k) || []), [Math.min(y1, y2), Math.max(y1, y2)]]);
  } else if (Math.abs(x1 - x2) > EPS) {
    console.error('[modelo] hay un muro en diagonal: este conversor solo entiende horizontales y verticales.'); process.exit(1);
  }
}
const aristas = (pol, destino) => pol.forEach((p, i) => arista(p, pol[(i + 1) % pol.length], destino));
aristas(plano.contorno, lineas);
aristas(plano.contorno, exteriores);
plano.estancias.forEach((e) => aristas(e.poligono, lineas));

const unir = (tramos) => {
  const orden = [...tramos].sort((a, b) => a[0] - b[0]);
  const fuera = [];
  orden.forEach(([a, b]) => {
    const ultimo = fuera[fuera.length - 1];
    if (ultimo && a <= ultimo[1] + EPS) ultimo[1] = Math.max(ultimo[1], b); else fuera.push([a, b]);
  });
  return fuera;
};
const quitar = (tramos, [ha, hb]) => tramos.flatMap(([a, b]) => {
  if (hb <= a + EPS || ha >= b - EPS) return [[a, b]];
  return [[a, Math.max(a, ha)], [Math.min(b, hb), b]].filter(([x, y]) => y - x > 0.02);
});
const huecos = [...(plano.puertas || []), ...(plano.aperturas || []), ...(plano.correderas || [])];
const solapa = (tramos, [a, b]) => tramos.some(([x, y]) => a >= x - EPS && b <= y + EPS);

const muros = [];
[...lineas.entries()].forEach(([k, tramos]) => {
  const [tipo, en] = [k[0], Number(k.slice(2))];
  let limpios = unir(tramos);
  huecos.filter((h) => h.muro === tipo && Math.abs(h.en - en) < EPS).forEach((h) => { limpios = quitar(limpios, [h.desde, h.hasta]); });
  const ext = unir(exteriores.get(k) || []);
  limpios.forEach(([a, b]) => {
    const exterior = solapa(ext, [a, b]) ? 1 : 0;
    muros.push(tipo === 'h' ? [R(a), en, R(b), en, exterior] : [en, R(a), en, R(b), exterior]);
  });
});

const suelos = plano.estancias.map((e) => ({ tipo: e.tipo || 'dia', puntos: e.poligono.map(([x, y]) => [R(x), R(y)]) }));
const xs = plano.contorno.map((p) => p[0]); const ys = plano.contorno.map((p) => p[1]);
const centro = [R((Math.min(...xs) + Math.max(...xs)) / 2), R((Math.min(...ys) + Math.max(...ys)) / 2)];

/* ---------- Cámara final: que el suelo del modelo caiga sobre el de la maqueta ---------- */
const M = 40;                               // píxeles del lienzo por metro, antes de la escala
const [LW, LH] = datos.maqueta.lienzo;      // lienzo de la maqueta (las zonas «maqueta» van en él)
const pares = datos.estancias.flatMap((e) => (e.plano.length === e.maqueta.length ? e.plano.map((p, i) => [p, e.maqueta[i]]) : []));
if (pares.length < 8) { console.error('[modelo] hacen falta al menos 8 esquinas emparejadas entre «plano» y «maqueta».'); process.exit(1); }

/* Misma cuenta que hace el navegador: translate · scale · rotateX, y después la perspectiva
   del contenedor con origen en su centro. */
const proyecta = ([tx, ty, s, rx, d, sy], [x, y]) => {
  const X = (x - centro[0]) * M * s; const Y = (y - centro[1]) * M * s * sy;
  const px = X + tx; const py = Y * Math.cos(rx) + ty; const pz = Y * Math.sin(rx);
  const f = d / (d - pz);
  return [LW / 2 + (px - LW / 2) * f, LH / 2 + (py - LH / 2) * f];
};
const error = (p) => {
  if (p[4] < 600 || p[2] < 0.2 || p[5] < 0.7 || p[5] > 1.4) return 1e12;
  return pares.reduce((t, [pl, mq]) => { const [u, v] = proyecta(p, pl); return t + (u - mq[0]) ** 2 + (v - mq[1]) ** 2; }, 0);
};
function nelderMead(f, inicio, pasos) {
  let s = [inicio, ...inicio.map((_, i) => inicio.map((v, j) => (i === j ? v + pasos[i] : v)))].map((p) => [p, f(p)]);
  for (let it = 0; it < 4000; it += 1) {
    s.sort((a, b) => a[1] - b[1]);
    const n = inicio.length; const peor = s[n];
    const c = inicio.map((_, j) => s.slice(0, n).reduce((t, [p]) => t + p[j], 0) / n);
    const hacia = (k) => c.map((v, j) => v + k * (peor[0][j] - v));
    const r = hacia(-1); const fr = f(r);
    if (fr < s[0][1]) { const e = hacia(-2); const fe = f(e); s[n] = fe < fr ? [e, fe] : [r, fr]; }
    else if (fr < s[n - 1][1]) s[n] = [r, fr];
    else {
      const k = hacia(0.5); const fk = f(k);
      if (fk < peor[1]) s[n] = [k, fk];
      else s = s.map(([p], i) => (i === 0 ? s[0] : [p.map((v, j) => s[0][0][j] + 0.5 * (v - s[0][0][j])), 0])).map(([p, v], i) => (i === 0 ? [p, v] : [p, f(p)]));
    }
  }
  s.sort((a, b) => a[1] - b[1]);
  return s[0];
}
const ajustar = () => {
  let m = null;
  [[0.1, 2500], [0.25, 1800], [0.05, 4000], [0.4, 1400]].forEach(([rx, d]) => {
    const r = nelderMead(error, [LW / 2, LH / 2, 1.5, rx, d, 1], [30, 30, 0.2, 0.08, 400, 0.08]);
    if (!m || r[1] < m[1]) m = r;
  });
  return m;
};
let mejor = ajustar();
const desvioPlano = Math.sqrt(mejor[1] / pares.length);

/* La maqueta es una ilustración: no guarda las proporciones exactas del plano (un tabique cae
   un poco más acá o más allá). Para que el modelo aterrice ENCIMA de ella, cada línea del plano
   (cada x y cada y donde hay muro) se lleva a donde la maqueta la dibuja: se devuelven las
   esquinas de la maqueta al suelo con la cámara ajustada y se promedia por línea. Entre líneas
   se interpola. El resultado son «metros de maqueta»: sirven para el vuelo, no para medir. */
const alSuelo = ([tx, ty, s, rx, d, sy], [u, v]) => {
  const Y = d * ((v - LH / 2) - (ty - LH / 2)) / (d * Math.cos(rx) + (v - LH / 2) * Math.sin(rx));
  const f = d / (d - Y * Math.sin(rx));
  const X = (u - LW / 2) / f - tx + LW / 2;
  return [X / (M * s) + centro[0], Y / (M * s * sy) + centro[1]];
};
const originales = pares.map(([pl]) => [...pl]);
let mapaX = null; let mapaY = null;
const construir = (eje) => {
  const grupos = new Map();
  pares.forEach(([, mq], i) => {
    const k = R(originales[i][eje]);
    grupos.set(k, [...(grupos.get(k) || []), alSuelo(mejor[0], mq)[eje]]);
  });
  const nudos = [...grupos.entries()].map(([k, vs]) => [k, vs.reduce((a, b) => a + b, 0) / vs.length]).sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < nudos.length; i += 1) if (nudos[i][1] <= nudos[i - 1][1]) nudos[i][1] = nudos[i - 1][1] + 0.05; // sin cruces
  return nudos;
};
const llevar = (nudos, v) => {
  let i = nudos.findIndex(([k]) => k >= v);
  if (i <= 0) i = i === 0 ? 1 : nudos.length - 1;
  const [k0, v0] = nudos[i - 1]; const [k1, v1] = nudos[i];
  return v0 + (v - k0) * (v1 - v0) / (k1 - k0);
};
for (let vuelta = 0; vuelta < 3; vuelta += 1) {
  mapaX = construir(0); mapaY = construir(1);
  pares.forEach((par, i) => { par[0] = [llevar(mapaX, originales[i][0]), llevar(mapaY, originales[i][1])]; });
  mejor = ajustar();
}
const aMaqueta = ([x, y]) => [R(llevar(mapaX, x)), R(llevar(mapaY, y))];
muros.forEach((m) => { [m[0], m[1]] = aMaqueta([m[0], m[1]]); [m[2], m[3]] = aMaqueta([m[2], m[3]]); });
suelos.forEach((s) => { s.puntos = s.puntos.map(aMaqueta); });
const [tx, ty, s, rx, d, sy] = mejor[0];
const desvio = Math.sqrt(mejor[1] / pares.length);

const modelo = {
  '//': 'Generado por tools/plano-a-modelo.js desde el plano 2D. No editar a mano: volver a generarlo. Las coordenadas están ajustadas a la maqueta: valen para el vuelo, no para medir.',
  pxPorMetro: M,
  centro,
  altura: 1.7,
  grosor: 0.16,
  muros,
  suelos,
  /* estirarY: la maqueta es una ilustración y no guarda las proporciones exactas del plano. */
  camara: { tx: R(tx), ty: R(ty), escala: R(s), estirarY: R(sy), giroX: R(rx * 180 / Math.PI), perspectiva: Math.round(d) },
};

console.log(`[modelo] ${muros.length} tramos de muro · ${suelos.length} suelos · cámara: giro ${modelo.camara.giroX}°, `
  + `perspectiva ${modelo.camara.perspectiva}px, escala ${modelo.camara.escala} · desvío medio ${desvio.toFixed(1)} px sobre ${LW} × ${LH} `
  + `(con las medidas del plano sin ajustar: ${desvioPlano.toFixed(1)} px)`);
if (desvio > 12) console.warn('[modelo] AVISO: el ajuste con la maqueta es flojo; revisa las zonas «maqueta» de las estancias.');
if (VER) {
  datos.estancias.forEach((e) => {
    const r = e.plano.map((pl, i) => { const [u, v] = proyecta(mejor[0], aMaqueta(pl)); return `${Math.round(u - e.maqueta[i][0])},${Math.round(v - e.maqueta[i][1])}`; });
    console.log(`  ${e.id.padEnd(13)} desvío por esquina (px): ${r.join('  ')}`);
  }); console.log(JSON.stringify(modelo, null, 1)); process.exit(0); }
datos.modelo = modelo;
fs.writeFileSync(rutaDatos, `${JSON.stringify(datos, null, 2)}\n`, 'utf8');
console.log(`[modelo] escrito en tools/por-dentro/${slug}.json → ejecuta node tools/build-por-dentro.js`);
