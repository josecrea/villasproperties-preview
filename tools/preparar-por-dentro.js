#!/usr/bin/env node
/* preparar-por-dentro.js — la rutina de «La vivienda por dentro» SIN boceto.
 *
 *   node tools/preparar-por-dentro.js                       qué viviendas en venta la tienen y cuáles no
 *   node tools/preparar-por-dentro.js <slug>                prepara una (fotos, datos y página)
 *   node tools/preparar-por-dentro.js --todas               prepara todas las que faltan
 *   node tools/preparar-por-dentro.js <slug> --video <dir>  le pone el vídeo: un plano <id>.mp4 por estancia
 *
 * NO gasta créditos, NO publica y NO toca una vivienda que ya esté preparada (para rehacerla
 * se borra su JSON a mano). Publicar es fusionar el PR, como siempre.
 *
 * DE DÓNDE SALE CADA COSA
 *   · qué estancia es cada foto → tools/por-dentro-fotos.json (lo decide una persona mirando las
 *     fotos). Si no está ahí, se propone con las etiquetas del portal y HAY QUE REPASARLO.
 *   · las fotos → la descarga original del portal, con la marca restada
 *     (~/villas-insta360/quitar-marca-v2.py); si no está, las de assets/img/<slug>/.
 *     Carpetas fuera del repo, solo en el Mac: VP_DESCARGAS y VP_LIMPIADOR las cambian.
 *   · precio y metros → properties-data.js, nunca de aquí.
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const DATOS = path.join(__dirname, 'por-dentro');
const DESCARGAS = process.env.VP_DESCARGAS || path.join(os.homedir(), 'villas-idealista-sync');
const LIMPIADOR = process.env.VP_LIMPIADOR || path.join(os.homedir(), 'villas-insta360');
const ALTO_VIDEO = 828; /* el alto al que entrega Kling; no se agranda */
const FPS = 24;
const FOTOGRAMAS = 121;

global.window = {};
require(path.join(RAIZ, 'properties-data.js'));
const enVenta = (global.window.VP_PROPERTIES || []).filter((p) => p.status === 'En venta');

const salir = (msg) => { console.error(`[preparar] ${msg}`); process.exit(1); };
const leer = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const ficheroDatos = (slug) => path.join(DATOS, `${slug}.json`);
const correr = (bin, args) => execFileSync(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
const ffmpeg = (args) => correr('ffmpeg', ['-v', 'error', '-y', ...args]);

/* Textos de serie: solo dicen qué es la foto. Lo bueno se escribe en por-dentro-fotos.json. */
const TIPOS = [
  [/terraza|balc/i, 'terraza', 'Terraza', 'La terraza de la vivienda.'],
  [/sal[oó]n|comedor/i, 'salon', 'Salón', 'El salón de la vivienda.'],
  [/cocina/i, 'cocina', 'Cocina', 'La cocina de la vivienda.'],
  [/dormitorio|habitaci/i, 'dormitorio', 'Dormitorio', 'Un dormitorio de la vivienda.'],
  [/ba[ñn]o|aseo/i, 'bano', 'Baño', 'El baño de la vivienda.'],
  [/pasillo|entrada|recibidor/i, 'entrada', 'Entrada', 'La entrada de la vivienda.'],
  [/fachada/i, 'fachada', 'Fachada', 'El edificio, por fuera.'],
];

function proponer(p) {
  const f = path.join(DESCARGAS, `galeria-${p.ref}.json`);
  if (!fs.existsSync(f)) return null;
  const cuenta = {};
  const estancias = leer(f).flatMap((x, i) => {
    /* La etiqueta del portal trae la calle y el número: se usa solo el tipo de estancia. */
    const t = TIPOS.find(([re]) => re.test(String(x.alt).replace(/^Imagen\s+/, '').split(/\s+de\s+/)[0]));
    if (!t || (cuenta[t[1]] && !/dormitorio|bano/.test(t[1]))) return [];
    cuenta[t[1]] = (cuenta[t[1]] || 0) + 1;
    const n = cuenta[t[1]];
    return [{ id: n > 1 ? `${t[1]}${n}` : t[1], nombre: n > 1 ? `${t[2]} ${n}` : t[2], texto: t[3], alt: `${t[2]} de la vivienda`, foto: i + 1 }];
  });
  return estancias.length ? { entrada: estancias[0].foto, estancias, repasar: true } : null;
}

/* Devuelve la carpeta con las fotos buenas (NN.png sin marca, o las NN.webp de la web). */
function fotos(p, tmp) {
  const origen = path.join(DESCARGAS, 'descargas', p.slug);
  const python = path.join(LIMPIADOR, '.venv-marca', 'bin', 'python');
  const limpiador = path.join(LIMPIADOR, 'quitar-marca-v2.py');
  if ([origen, python, limpiador].every((f) => fs.existsSync(f))) {
    correr(python, [limpiador, origen, tmp]);
    return { dir: tmp, ext: 'png', limpia: true };
  }
  return { dir: path.join(RAIZ, 'assets', 'img', p.slug), ext: 'webp', limpia: false };
}

/* El ffmpeg de Homebrew ya no trae WebP: recorta y escala él, y comprime cwebp. */
function webp(origen, destino, ancho, recorte) {
  const paso = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'webp-')), 'x.png');
  ffmpeg(['-i', origen, '-vf', [recorte, `scale='min(${ancho},iw)':-2`].filter(Boolean).join(','), '-frames:v', '1', paso]);
  correr('cwebp', ['-quiet', '-metadata', 'none', '-q', ancho > 1000 ? '76' : '72', paso, '-o', destino]);
}

function medidas(f) {
  const [w, h] = String(correr('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f])).trim().split(',').map(Number);
  return { w, h };
}

function preparar(p) {
  if (fs.existsSync(ficheroDatos(p.slug))) { console.log(`[preparar] ${p.slug}: ya está preparada, no la toco`); return; }
  const guia = path.join(__dirname, 'por-dentro-fotos.json');
  const plan = (fs.existsSync(guia) && leer(guia)[p.slug]) || proponer(p);
  if (!plan) { console.warn(`[preparar] ${p.slug}: no sé qué estancia es cada foto. Añádela a tools/por-dentro-fotos.json`); return; }

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'por-dentro-'));
  const destino = path.join(RAIZ, 'assets', 'por-dentro', p.slug);
  fs.mkdirSync(destino, { recursive: true });
  const de = fotos(p, tmp);
  const foto = (n) => {
    const f = path.join(de.dir, `${String(n).padStart(2, '0')}.${de.ext}`);
    if (!fs.existsSync(f)) salir(`${p.slug}: no existe la foto ${n} (${f})`);
    return f;
  };
  /* Una foto vertical a pantalla completa se queda en nada: se recorta a 4:3 por donde diga «desde» (0 arriba, 1 abajo). */
  const recorte = (f, desde) => { const { w, h } = medidas(f); return h > w ? `crop=iw:iw*3/4:0:(ih-iw*3/4)*${desde ?? 0.5}` : ''; };

  const entrada = foto(plan.entrada);
  const r = recorte(entrada, 0.5);
  webp(entrada, path.join(destino, 'fuera-dia-800.webp'), 800, r);
  webp(entrada, path.join(destino, 'fuera-dia-1500.webp'), 1500, r);
  const grande = medidas(path.join(destino, 'fuera-dia-1500.webp'));
  plan.estancias.forEach((e) => {
    const f = foto(e.foto);
    webp(f, path.join(destino, `foto-${e.id}.webp`), 900, recorte(f, e.desde));
    webp(f, path.join(destino, `foto-${e.id}-1500.webp`), 1500, recorte(f, e.desde));
  });

  const d = {
    '//': 'Datos de «la vivienda por dentro», versión sin maqueta. Las cifras (precio, metros) NO van aquí: salen de properties-data.js. Lo escribe tools/preparar-por-dentro.js y se puede corregir a mano.',
    slug: p.slug,
    origen: `Fotos de la ficha${de.limpia ? ', con la marca del portal restada' : ''}. Sin boceto de la distribución: no lleva maqueta ni plano.`,
    ...(plan.decoracionVirtual ? { decoracionVirtual: true } : {}),
    fuera: { dia: { base: 'fuera-dia', ancho: grande.w, alto: grande.h, alt: plan.altEntrada || plan.estancias.find((e) => e.foto === plan.entrada)?.alt || p.titleShort } },
    estancias: plan.estancias.map((e) => ({ id: e.id, nombre: e.nombre, texto: e.texto, foto: `foto-${e.id}.webp`, fotoGrande: `foto-${e.id}-1500.webp`, alt: e.alt })),
  };
  fs.writeFileSync(ficheroDatos(p.slug), `${JSON.stringify(d, null, 1)}\n`);
  console.log(`[preparar] ${p.slug}: ${d.estancias.length} estancias${de.limpia ? '' : ' · OJO: con las fotos de la web, que llevan la marca del portal'}${plan.repasar ? ' · REPASAR nombres y textos: salen de las etiquetas del portal' : ''}`);
}

function ponerVideo(slug, dir) {
  if (!fs.existsSync(ficheroDatos(slug))) salir(`${slug}: primero hay que prepararla sin vídeo`);
  const d = leer(ficheroDatos(slug));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'recorrido-'));
  const destino = path.join(RAIZ, 'assets', 'por-dentro', slug);
  const faltan = d.estancias.filter((e) => !fs.existsSync(path.join(dir, `${e.id}.mp4`))).map((e) => `${e.id}.mp4`);
  if (faltan.length) salir(`${slug}: faltan planos en ${dir}: ${faltan.join(', ')}`);

  const { w, h } = medidas(path.join(dir, `${d.estancias[0].id}.mp4`));
  const alto = Math.min(ALTO_VIDEO, h);
  const ancho = Math.round((w * alto) / h / 2) * 2;
  const entradas = d.estancias.flatMap((e) => ['-i', path.join(dir, `${e.id}.mp4`)]);
  const filtro = `${d.estancias.map((_, i) => `[${i}:v]fps=${FPS},scale=${ancho}:${alto}:force_original_aspect_ratio=increase:flags=lanczos,crop=${ancho}:${alto},setsar=1,trim=end_frame=${FOTOGRAMAS},setpts=PTS-STARTPTS[v${i}]`).join(';')};${d.estancias.map((_, i) => `[v${i}]`).join('')}concat=n=${d.estancias.length}:v=1[v]`;
  const salida = path.join(tmp, 'recorrido.mp4');
  /* Un fotograma clave al empezar cada estancia: saltar a ella es inmediato. */
  const clave = d.estancias.map((_, i) => ((i * FOTOGRAMAS) / FPS).toFixed(4)).join(',');
  ffmpeg([...entradas, '-filter_complex', filtro, '-map', '[v]', '-an', '-map_metadata', '-1', '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-pix_fmt', 'yuv420p', '-force_key_frames', clave, '-movflags', '+faststart', salida]);
  fs.copyFileSync(salida, path.join(destino, 'recorrido.mp4'));
  webp(salida, path.join(destino, 'recorrido-cartel.webp'), ancho, '');

  d.recorrido = { video: 'recorrido.mp4', cartel: 'recorrido-cartel.webp', ancho, alto };
  d.estancias = d.estancias.map((e, i) => ({ ...e, segundo: Math.round((i * FOTOGRAMAS * 1000) / FPS) / 1000 }));
  /* Cada JSON conserva su sangría: así el cambio que se revisa es solo el vídeo. */
  const sangria = (fs.readFileSync(ficheroDatos(slug), 'utf8').match(/^\{\n( +)/) || [, ' '])[1].length;
  fs.writeFileSync(ficheroDatos(slug), `${JSON.stringify(d, null, sangria)}\n`);
  console.log(`[preparar] ${slug}: vídeo de ${d.estancias.length} estancias, ${(fs.statSync(salida).size / 1e6).toFixed(1)} MB`);
}

function estado() {
  enVenta.forEach((p) => {
    const d = fs.existsSync(ficheroDatos(p.slug)) ? leer(ficheroDatos(p.slug)) : null;
    const que = !d ? 'FALTA' : d.maqueta ? `completa (maqueta y plano, recorrido ${d.recorrido ? 'en vídeo' : 'con fotos'})` : d.recorrido ? 'recorrido en vídeo; sin boceto' : 'recorrido con fotos; sin vídeo ni boceto';
    console.log(`${p.slug.padEnd(26)} ${que}`);
  });
}

const args = process.argv.slice(2);
const iVideo = args.indexOf('--video');
const buscar = (slug) => enVenta.find((p) => p.slug === slug) || salir(`«${slug}» no está en venta en properties-data.js`);
if (!args.length) { estado(); process.exit(0); }
if (iVideo >= 0) {
  if (!args[0] || args[0].startsWith('--') || !args[iVideo + 1]) salir('uso: preparar-por-dentro.js <slug> --video <carpeta>');
  ponerVideo(buscar(args[0]).slug, path.resolve(args[iVideo + 1]));
} else (args.includes('--todas') ? enVenta : args.map(buscar)).forEach(preparar);

['build-por-dentro.js', 'build-fichas.js'].forEach((f) => process.stdout.write(correr('node', [path.join(__dirname, f)])));
