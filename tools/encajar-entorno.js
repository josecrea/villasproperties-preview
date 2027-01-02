#!/usr/bin/env node
/* encajar-entorno.js — ¿Dónde ha quedado la maqueta dentro de la imagen con entorno?
 *
 * La imagen con entorno (jardín, caminos, piscina alrededor de la vivienda) se genera a partir
 * de la maqueta sola, y el generador de imágenes no deja la vivienda exactamente donde se le
 * puso: la mueve y la agranda un poco. Este script lo mide comparando las dos imágenes
 * (correlación de grises, de grueso a fino) y devuelve el «marco»: el rectángulo que ocupa
 * el encuadre de la maqueta dentro de la imagen con entorno, en fracciones de esta.
 * Ese «marco» se copia en tools/por-dentro/<slug>.json → maqueta.marco.
 *
 *   node tools/encajar-entorno.js <maqueta-sola.png> <maqueta-con-entorno.png> [x y w h]
 *
 * [x y w h] (opcional) es dónde se colocó la maqueta en el lienzo que se envió a generar, en
 * fracciones de ese lienzo; es el punto de partida de la búsqueda. Sin él se supone centrada
 * ocupando el 63 % del ancho. Necesita ffmpeg. Fondo de la maqueta sola: claro (papel).
 */
'use strict';

const { execFileSync } = require('child_process');

const [rutaMaqueta, rutaEntorno, ...inicio] = process.argv.slice(2);
if (!rutaMaqueta || !rutaEntorno) { console.error('uso: node tools/encajar-entorno.js <maqueta-sola.png> <maqueta-con-entorno.png> [x y w h]'); process.exit(2); }

const medidas = (ruta) => execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', ruta], { encoding: 'utf8' }).trim().split(',').map(Number);
const grises = (ruta, w, h) => execFileSync('ffmpeg', ['-v', 'error', '-i', ruta, '-vf', `scale=${w}:${h}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 64 * 1024 * 1024 });

const [mW, mH] = medidas(rutaMaqueta); const [eW, eH] = medidas(rutaEntorno);
const mw = 311; const mh = Math.round(mw * mH / mW);        // maqueta, reducida
const ew = 872; const eh = Math.round(ew * eH / eW);        // entorno, reducido
const M = grises(rutaMaqueta, mw, mh); const E = grises(rutaEntorno, ew, eh);

/* Solo cuentan los píxeles de la vivienda: el fondo claro de la maqueta sola no dice nada. */
const pts = [];
for (let y = 4; y < mh - 4; y += 3) for (let x = 4; x < mw - 4; x += 3) { const v = M[y * mw + x]; if (v < 232) pts.push([x, y, v]); }
const muestra = (u, v) => {
  const x0 = Math.floor(u); const y0 = Math.floor(v);
  if (x0 < 0 || y0 < 0 || x0 >= ew - 1 || y0 >= eh - 1) return 128;
  const fx = u - x0; const fy = v - y0; const i = y0 * ew + x0;
  return E[i] * (1 - fx) * (1 - fy) + E[i + 1] * fx * (1 - fy) + E[i + ew] * (1 - fx) * fy + E[i + ew + 1] * fx * fy;
};
const coste = (a, b, tx, ty, paso) => {
  let s = 0; let n = 0;
  for (let i = 0; i < pts.length; i += paso) { const [x, y, v] = pts[i]; s += Math.abs(muestra(a * x + tx, b * y + ty) - v); n += 1; }
  return s / n;
};

const [ix, iy, iw, ih] = inicio.length === 4 ? inicio.map(Number) : [0.185, 0.13, 0.63, 0.84];
let mejor = { a: iw * ew / mw, b: ih * eh / mh, tx: ix * ew, ty: iy * eh };
mejor.c = coste(mejor.a, mejor.b, mejor.tx, mejor.ty, 1);
const partida = mejor.c;
[[0.012, 3, 6, 10, 4], [0.004, 1, 4, 5, 2], [0.001, 0.34, 4, 4, 1], [0.0003, 0.1, 3, 3, 1]].forEach(([da, dt, na, nt, paso]) => {
  const base = { ...mejor };
  for (let ia = -na; ia <= na; ia += 1) for (let ib = -na; ib <= na; ib += 1) for (let jx = -nt; jx <= nt; jx += 1) for (let jy = -nt; jy <= nt; jy += 1) {
    const a = base.a + ia * da; const b = base.b + ib * da; const tx = base.tx + jx * dt; const ty = base.ty + jy * dt;
    const c = coste(a, b, tx, ty, paso);
    if (c < mejor.c) mejor = { a, b, tx, ty, c };
  }
  mejor.c = coste(mejor.a, mejor.b, mejor.tx, mejor.ty, 1);
});

const R = (v) => Math.round(v * 100000) / 100000;
const marco = { x: R(mejor.tx / ew), y: R(mejor.ty / eh), w: R(mejor.a * mw / ew), h: R(mejor.b * mh / eh) };
console.log(`[encaje] diferencia media de gris: ${partida.toFixed(1)} de partida → ${mejor.c.toFixed(1)} ajustada (sobre 255)`);
if (mejor.c > 20) console.warn('[encaje] AVISO: el ajuste es flojo; puede que la vivienda haya cambiado demasiado en la imagen con entorno.');
console.log(`"marco": ${JSON.stringify(marco)}`);
