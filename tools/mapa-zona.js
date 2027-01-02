/* mapa-zona.js — «Dónde está»: la isla entera y el sur ampliado, con la zona de la vivienda.
 *
 * Lo usa tools/build-por-dentro.js. En las fichas no va (Jose, 02-01-2027). Sale de `coords`
 * (properties-data.js), que es la ZONA y no el portal, sobre la silueta real de
 * tools/tenerife-mapa.js. Es SVG en la propia página: no pide nada a servidores de mapas.
 * Localidades de referencia: OpenStreetMap (Nominatim), 01-01-2027.
 */
'use strict';

const MAPA = require('./tenerife-mapa.js');

const ISLA = [ // nombre, lat, lon, sitios posibles del rótulo por orden de preferencia
  ['Santa Cruz', 28.4672, -16.2508, ['izquierda']],
  ['Puerto de la Cruz', 28.4159, -16.5533, ['abajo']],
  ['Teide', 28.2727, -16.6423, ['arriba']],
];
const SUR = [
  ['Adeje', 28.1219, -16.7242, ['derecha']],
  ['Los Cristianos', 28.0526, -16.717, ['abajo']],
  ['El Médano', 28.0462, -16.5382, ['arribaFin']],
  ['Aeropuerto Sur', 28.0461, -16.572, ['abajo', 'arriba']],
];
const SITIOS = { // desplazamiento y anclaje del texto respecto a su punto
  abajo: [0, 5.4, 'middle'], arriba: [0, -2.6, 'middle'], arribaFin: [4, -2.6, 'end'],
  derecha: [2.4, 1.2, 'start'], izquierda: [-2, 1.2, 'end'],
};
const VENTANA = { x: 15, y: 63, w: 35, h: 21 }; // trozo de la silueta que se amplía
const ESCALA = 100 / VENTANA.w;
const ALTO_SUR = VENTANA.h * ESCALA;

const E = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n2 = (v) => Number(v.toFixed(2));
const hayMapa = (p) => Array.isArray(p.coords) && p.coords.length === 2;
/* «Casco Urbano» a secas no dice de qué pueblo. */
const nombreZona = (p) => (/^casco/i.test(p.zone) ? `${p.zone} de ${p.town}` : p.zone);

/* Caja aproximada de un rótulo, para que ninguno pise a otro ni al punto de la vivienda. */
const caja = (texto, x, y, ancla, cuerpo) => {
  const w = texto.length * cuerpo * 0.56;
  const x0 = ancla === 'middle' ? x - w / 2 : ancla === 'end' ? x - w : x;
  return [x0, y - cuerpo * 0.8, x0 + w, y + cuerpo * 0.25];
};
const chocan = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

const sitio = (r, aXY, ocupado) => {
  const [x, y] = aXY(r[1], r[2]);
  const punto = `<circle class="mapa-sitio" cx="${x}" cy="${y}" r=".8"/>`;
  if (ocupado.some((c) => chocan(c, [x - 0.8, y - 0.8, x + 0.8, y + 0.8]))) return ''; // lo tapa la vivienda
  for (const s of r[3]) {
    const [dx, dy, ancla] = SITIOS[s];
    const c = caja(r[0], x + dx, y + dy, ancla, 3.7);
    if (!ocupado.some((o) => chocan(o, c))) {
      ocupado.push(c);
      return `${punto}<text class="mapa-texto" x="${n2(x + dx)}" y="${n2(y + dy)}" text-anchor="${ancla}">${E(r[0])}</text>`;
    }
  }
  return ''; // sin sitio limpio, mejor sin esa referencia
};
const aqui = (x, y, r) => `<circle class="mapa-halo" cx="${x}" cy="${y}" r="${r}"/><circle class="mapa-aqui" cx="${x}" cy="${y}" r="1.7"/>`;
const halo = (x, y, r) => [x - r, y - r, x + r, y + r];

/* Los dos mapas de una vivienda. Lanza un error si su zona no cae en el sur ampliado. */
function mapas(p) {
  const enSur = (lat, lon) => { const [x, y] = MAPA.punto(lat, lon); return [n2((x - VENTANA.x) * ESCALA), n2((y - VENTANA.y) * ESCALA)]; };
  const [ix, iy] = MAPA.punto(...p.coords);
  const [sx, sy] = enSur(...p.coords);
  if (sx < 4 || sx > 96 || sy < 4 || sy > ALTO_SUR - 4) throw new Error(`${p.slug}: sus coords quedan fuera del sur ampliado; cambia VENTANA en tools/mapa-zona.js`);
  const zona = nombreZona(p);
  const ancla = sx < 30 ? 'start' : sx > 75 ? 'end' : 'middle';
  const zx = n2(sx + { start: -4, end: 4, middle: 0 }[ancla]);
  const zy = n2(sy > 14 ? sy - 7 : sy + 10);
  const ocupadoSur = [halo(sx, sy, 5), caja(zona, zx, zy, ancla, 4.9)];
  return `<svg class="mapa" viewBox="0 0 100 ${VENTANA.y + VENTANA.h + 1}" role="img" aria-label="Mapa de Tenerife: la vivienda está en ${E(zona)}, en el sur de la isla.">
    <path class="mapa-isla" d="${MAPA.SILUETA}"/>
    <rect class="mapa-ventana" x="${VENTANA.x}" y="${VENTANA.y}" width="${VENTANA.w}" height="${VENTANA.h}" rx="1.2"/>
    ${ISLA.map((r) => sitio(r, MAPA.punto, [])).join('\n    ')}
    ${aqui(ix, iy, 3.2)}
  </svg>
  <svg class="mapa mapa-sur" viewBox="0 0 100 ${n2(ALTO_SUR)}" role="img" aria-label="El sur de Tenerife ampliado, con ${E(zona)} marcado.">
    <path class="mapa-isla" transform="translate(${n2(-VENTANA.x * ESCALA)} ${n2(-VENTANA.y * ESCALA)}) scale(${n2(ESCALA)})" d="${MAPA.SILUETA}"/>
    ${SUR.map((r) => sitio(r, enSur, ocupadoSur)).filter(Boolean).join('\n    ')}
    ${aqui(sx, sy, 5)}
    <text class="mapa-zona" x="${zx}" y="${zy}" text-anchor="${ancla}">${E(zona)}</text>
  </svg>`;
}

const enlaceMaps = (p) => `https://www.google.com/maps/@${p.coords[0]},${p.coords[1]},15z`;

module.exports = { hayMapa, nombreZona, mapas, enlaceMaps };
