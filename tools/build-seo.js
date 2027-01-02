#!/usr/bin/env node
/* Genera la capa SEO / GEO del preview y la escribe EN EL HTML (no por JS: los
   crawlers de IA y los lectores de enlaces no ejecutan JavaScript).

   Produce en cada página: description, canonical, Open Graph, Twitter Card,
   theme-color y JSON-LD según el tipo. Y a nivel de sitio: robots.txt,
   sitemap.xml, llms.txt y site.webmanifest.

   Uso:  node tools/build-seo.js --index --si-publicar   (lo normal: es PRODUCCIÓN)
         node tools/build-seo.js --si-desindexar         (sacar la web de Google, a sabiendas)

   ⚠️ 25-ago-2026: este repo NACIÓ como preview y hoy sirve el dominio comercial
   (Pages → CNAME villasproperties.es, rama main). Dos cosas quedaron del pasado y
   ambas borraban la web de Google sin romper nada a la vista — corregidas:
     · BASE apuntaba a josecrea.github.io → reescribía los 42 canonical y el sitemap.
     · sin flags ponía noindex,nofollow + Disallow: / → ahora aborta.
*/
'use strict';

const fs = require('fs');
const path = require('path');
const { TEXTOS, recortaDesc, esLanding, tituloLanding, tituloCorto } = require('./seo-textos');

const ROOT = path.join(__dirname, '..');
/* 🔴 El dominio comercial, NO el de Pages: cada build reescribe canonical, og:url y
   sitemap con este valor. Apuntarlo a github.io le dice a Google que la versión
   buena de cada página está fuera de villasproperties.es. */
const BASE = 'https://villasproperties.es/';

const WANTS_INDEX = process.argv.includes('--index');
const CONFIRMED = process.argv.includes('--si-publicar');
const PUBLISH = WANTS_INDEX && CONFIRMED;

/* Candado: por defecto este script ponía noindex,nofollow en todas las páginas y
   Disallow: / en robots.txt. Eso era correcto cuando esto era un preview; hoy es
   producción, así que aborta en vez de desindexar en silencio. */
if (!PUBLISH && !process.argv.includes('--si-desindexar')) {
  console.error('\n[seo] ABORTADO: sin --index --si-publicar este script pondría');
  console.error('[seo] noindex,nofollow en TODAS las páginas y Disallow: / en robots.txt.');
  console.error('[seo] Esto es PRODUCCIÓN (villasproperties.es).\n');
  console.error('[seo]   Publicar:    node tools/build-seo.js --index --si-publicar');
  console.error('[seo]   Desindexar:  node tools/build-seo.js --si-desindexar   (a sabiendas)\n');
  process.exit(1);
}
const TODAY = '2026-08-18';

/* Fecha de cada página en el sitemap: la de su último commit. Con la misma fecha fija para todas,
   Google deja de fiarse de <lastmod> y no vuelve a leer lo que cambia (el 28-12-2026 llevaba nueve
   meses sin descargar el sitemap y 47 de 119 páginas ni las conocía). */
function fechaDe(f) {
  try {
    const d = require('child_process')
      .execFileSync('git', ['log', '-1', '--format=%cs', '--', f], { cwd: ROOT, encoding: 'utf8' }).trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : TODAY;
  } catch (e) { return TODAY; }
}

const ORG = {
  name: "Villa's Properties",
  legalName: 'VILLVERG SL',
  /* NAP canónico = el de la ficha de Google Business (decisión de Jose, 25-ago-2026).
     Tiene que coincidir AL BYTE con GBP, llms.txt, el pie de la web y los directorios:
     si no coincide, Google no confirma la entidad y no hay pack local.
     El teléfono se queda en el 667: el 679 de la ficha es el de okservice y se
     corrige allí, no aquí (los 26 enlaces de WhatsApp del sitio son de Villa's). */
  phone: '+34667384965',
  street: 'Calle Mencey Anaga, 23',
  locality: 'Las Chafiras',
  region: 'Santa Cruz de Tenerife',
  postal: '38639',
  country: 'ES',
  areaServed: ['Adeje', 'Arona', 'Granadilla de Abona', 'San Miguel de Abona', 'Guía de Isora', 'Santiago del Teide'],
  sameAs: [
    'https://www.instagram.com/villasproperties.es/',
    'https://www.facebook.com/profile.php?id=61585337251095',
    'https://www.tiktok.com/@villasproperties.es',
    'https://www.youtube.com/@Villasproperties',
    'https://www.idealista.com/pro/villas-properties/',
    'https://villasproperties.es/',
  ],
};

/* description + tipo por página. Las que no aparecen heredan una genérica. */
const PAGES = {
  'index.html': {
    title: "Inmobiliaria en Tenerife Sur | Villa's Properties",
    desc: 'Inmobiliaria en Tenerife Sur con análisis de mercado propio: compra, venta, inversión y financiación con datos reales de cada microzona.',
    type: 'home', priority: '1.0',
  },
  'properties.html': {
    desc: 'Propiedades seleccionadas en Tenerife Sur con superficie, distribución, equipamiento y lectura de mercado de su microzona.',
    type: 'list', priority: '0.9',
  },
  /* Desde 28-oct-2026 cada vivienda tiene su URL (vivienda-<slug>.html, tools/build-fichas.js).
     property.html queda como visor de respaldo (property.html?ref=…): noindex,follow y fuera del sitemap. */
  'property.html': {
    desc: 'Ficha completa del inmueble: fotos, superficie, distribución, equipamiento, ubicación y contraste con el precio real de su microzona.',
    type: 'property', priority: '0.8', noindex: true, robots: 'noindex,follow',
  },
  'valuation.html': {
    title: 'Valoración gratis de tu casa en Tenerife Sur — Villa’s Properties',
    desc: 'Calcula gratis lo que vale tu vivienda en Tenerife Sur con datos reales: precio de anuncio, salida realista y valor escriturado.',
    type: 'faq', priority: '0.9',
  },
  'insights.html': {
    desc: 'Análisis del mercado inmobiliario de Tenerife Sur con datos reales: precio por metro cuadrado, escrituras, volumen de operaciones y estrategia de venta.',
    type: 'blog', priority: '0.8',
  },
  'sell.html': { desc: 'Vender tu casa en Tenerife Sur con estrategia: valoración, posicionamiento de precio, Market Impact y control de la documentación.', priority: '0.8' },
  'buy.html': { desc: 'Comprar vivienda en Tenerife Sur con criterio: screening de oportunidades, due diligence, financiación y cierre acompañado.', priority: '0.8' },
  'finance.html': { desc: 'Financiación inmobiliaria en Tenerife: capacidad de compra real, entrada, cuota y preparación del expediente hipotecario.', priority: '0.7' },
  'invest.html': { desc: 'Inversión inmobiliaria en Tenerife Sur: yield, CAPEX, liquidez por municipio y estrategia de salida antes de firmar.', priority: '0.7' },
  'intelligence.html': { desc: 'Villa’s Intelligence: ACM, Market Impact y datos de microzona para decidir con números y no con impresiones.', priority: '0.7' },
  'contact.html': { desc: 'Habla con un asesor local de Villa’s Properties en Tenerife Sur. Sin llamadas automáticas.', priority: '0.6' },
  'advisory.html': { desc: 'Asesoramiento inmobiliario integral en Tenerife: estrategia, negociación y control documental de la operación.', priority: '0.6' },
  'case-studies.html': { desc: 'Casos reales de compraventa en Tenerife Sur: qué se hizo, qué datos se usaron y cómo terminó la operación.', priority: '0.6' },
  'decision-lab.html': { desc: 'Decision Lab: yield bruto, CAPEX y upside de salida de una oportunidad inmobiliaria antes de comprometerse.', priority: '0.6' },
  'market-impact.html': { desc: 'Market Impact: cómo se lee un precio publicado frente a las referencias de su zona, la exposición y la demanda real.', priority: '0.6' },
  'finance-lab.html': { desc: 'Finance Lab: simula entrada, cuota y capacidad de compra para una operación en Tenerife.', priority: '0.5' },
  'property-brief.html': { desc: 'Property Brief: define el encargo de búsqueda con criterios objetivos antes de empezar a ver casas.', priority: '0.5' },
  'property-compare.html': { desc: 'Compara propiedades de Tenerife Sur por precio, superficie, €/m² y características.', priority: '0.5' },
  'tenerife.html': { desc: 'Tenerife como dato: zona, regulación, demanda, ticket medio y perfil de comprador por municipio del sur.', priority: '0.6' },
  'privacy.html': { desc: 'Política de privacidad de Villa’s Properties: qué datos tratamos, con qué base legal y cómo ejercer tus derechos.', priority: '0.3', noindex: true },
  '404.html': { desc: 'Página no encontrada en Villa’s Properties.', priority: '0.1', noindex: true },
  'post-mapa-metro-cuadrado.html': {
    desc: 'De 6.233 €/m² en Playa de las Américas a 2.099 € en el casco de Granadilla: el precio real por zona en los seis municipios del sur de Tenerife.',
    type: 'article', priority: '0.8', published: TODAY, category: 'Mercado',
  },
  'post-anuncio-vs-escritura.html': {
    desc: 'La distancia entre el precio de anuncio y el precio escriturado en Tenerife Sur, municipio a municipio.',
    type: 'article', priority: '0.8', published: TODAY, category: 'Venta',
  },
  'post-donde-se-vende-de-verdad.html': {
    desc: '8.552 compraventas al año en el sur de Tenerife: Arona firma 4 de cada 10 y Guía de Isora una de cada dieciocho.',
    type: 'article', priority: '0.8', published: TODAY, category: 'Inversión',
  },

  'post-segunda-residencia-costa-adeje.html': {
    title: 'Segunda residencia en Costa Adeje (2026): zonas, costes y trámites para belgas, neerlandeses y alemanes',
    desc: 'Para belgas, neerlandeses y alemanes que buscan una casa propia en Costa Adeje para pasar temporadas, no para invertir: qué zona de Adeje según el presupuesto, qué mirar antes de ofertar, cuánto cuesta comprarla y mantenerla, y el trámite de NIE, apostilla y fiscalidad en su país. Con un ejemplo real sobre un apartamento de 395.000 €.',
    priority: '0.8', published: '2026-10-09', category: 'Guía',
    /* Sin type:'article': el Article (firmado por Valeria) y el FAQPage ya van en el post. */
  },
  'post-comprar-vivienda-tenerife-desde-la-ue.html': {
    title: 'Comprar vivienda en Tenerife desde otro país de la UE (2026): NIE, poder, cuenta, hipoteca y plazos',
    desc: 'Qué hace falta de verdad para comprar en Tenerife viviendo en Bélgica, Países Bajos, Francia o Alemania: el NIE, firmar sin viajar, si hace falta cuenta en España, cuánto financia el banco y cuánto tarda cada paso. Con la norma detrás y un ejemplo sobre 300.000 €.',
    priority: '0.8', published: '2026-10-09', category: 'Guía',
    /* Sin type:'article': el Article (firmado por Valeria) y el FAQPage ya van en el post. */
  },
  'post-impuestos-comprar-vivienda-canarias.html': {
    title: 'Impuestos al comprar vivienda en Canarias (2026): ITP, IGIC, AJD, IRNR y plusvalía',
    desc: 'Cuánto cuesta comprar en Canarias además del precio, qué se paga cada año, qué pasa al alquilar o vender, y qué cambia si no eres residente. Con el artículo de ley detrás de cada cifra y un ejemplo sobre 300.000 €.',
    priority: '0.8', published: '2026-10-09', category: 'Guía',
    /* Sin type:'article' a propósito: el Article (firmado por Valeria) y el FAQPage
       ya van escritos en el propio post, fuera del bloque seo. */
  },
  'post-como-valorar-tu-vivienda.html': {
    desc: 'Las tres cifras que necesitas para poner precio a tu casa en Tenerife y los cinco errores que cuestan meses de exposición.',
    type: 'article', priority: '0.8', published: TODAY, category: 'Guía',
  },
};

const GENERIC = 'Villa’s Properties: inmobiliaria en Tenerife Sur con análisis de mercado propio para comprar, vender, financiar e invertir con datos reales.';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const titleOf = (html) => (html.match(/<title>([\s\S]*?)<\/title>/) || [, ''])[1].trim();

/* ---------- JSON-LD por tipo ---------- */
const orgLd = () => ({
  '@type': 'RealEstateAgent',
  '@id': `${BASE}#org`,
  name: ORG.name,
  legalName: ORG.legalName,
  url: BASE,
  telephone: ORG.phone,
  image: `${BASE}assets/brand/logo-placeholder.webp`,
  logo: `${BASE}assets/brand/logo-placeholder.webp`,
  address: {
    '@type': 'PostalAddress',
    streetAddress: ORG.street,
    addressLocality: ORG.locality,
    addressRegion: ORG.region,
    postalCode: ORG.postal,
    addressCountry: ORG.country,
  },
  areaServed: ORG.areaServed.map((a) => ({ '@type': 'City', name: a })),
  knowsLanguage: ['es', 'en'],
  sameAs: ORG.sameAs,
});

const faqLd = () => ({
  '@type': 'FAQPage',
  mainEntity: [
    ['¿La valoración es realmente gratis?', 'Sí. La estimación automática y la primera revisión por un asesor local no tienen coste ni obligan a vender con Villa’s Properties.'],
    ['¿Una valoración de mercado es una tasación?', 'No. Una tasación homologada (ECO/805/2003) la firma una sociedad de tasación con visita e informe registral y sirve para el banco. La valoración de mercado sirve para decidir a qué precio salir.'],
    ['¿De dónde salen los €/m² del valorador?', 'De cuatro fuentes contrastadas: idealista (precio de oferta), Fotocasa (índice de compra), RealAdvisor (mediana por tipología) y el precio escriturado (valor real de la compraventa). El Catastro aporta el valor de referencia. Se actualizan cada mes.'],
    ['¿Por qué a veces no dais una cifra?', 'Porque un terreno, un inmueble singular o un municipio sin serie de datos fiable no se valoran con un €/m² de vivienda. Preferimos abstenernos a dar un número que no significa nada.'],
    ['¿Qué municipios cubre la valoración en Tenerife Sur?', 'Adeje, Arona, Granadilla de Abona, San Miguel de Abona, Guía de Isora y Santiago del Teide, con desglose por microzona.'],
  ].map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
});

const articleLd = (file, meta, title) => ({
  '@type': 'Article',
  headline: title.replace(/ — Villa’s Properties$/, ''),
  description: meta.desc,
  datePublished: meta.published,
  dateModified: meta.published,
  articleSection: meta.category,
  inLanguage: 'es-ES',
  author: { '@type': 'Organization', name: ORG.name, url: BASE },
  publisher: { '@id': `${BASE}#org` },
  mainEntityOfPage: `${BASE}${file}`,
  isAccessibleForFree: true,
});

const breadcrumbLd = (file, title) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Inicio', item: BASE },
    ...(file.startsWith('post-') ? [{ '@type': 'ListItem', position: 2, name: 'Insights', item: `${BASE}insights.html` }] : []),
    { '@type': 'ListItem', position: file.startsWith('post-') ? 3 : 2, name: title.replace(/ — Villa’s Properties$/, ''), item: `${BASE}${file}` },
  ],
});

const websiteLd = () => ({
  '@type': 'WebSite',
  '@id': `${BASE}#website`,
  url: BASE,
  name: ORG.name,
  inLanguage: 'es-ES',
  publisher: { '@id': `${BASE}#org` },
});

const buildLd = (file, meta, title) => {
  const graph = [];
  if (file === 'index.html') graph.push(orgLd(), websiteLd());
  else graph.push({ '@id': `${BASE}#org`, '@type': 'RealEstateAgent', name: ORG.name, url: BASE });
  if (meta.type === 'faq') graph.push(faqLd());
  if (meta.type === 'article') graph.push(articleLd(file, meta, title));
  if (file !== 'index.html' && file !== '404.html') graph.push(breadcrumbLd(file, title));
  return { '@context': 'https://schema.org', '@graph': graph };
};

/* ---------- Reescritura del <head> ---------- */
const MARK_START = '<!-- seo:start -->';
const MARK_END = '<!-- seo:end -->';

const files = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html')).sort();

/* ---------- idiomas (tools/i18n) ----------
   Las traducciones viven en subcarpetas y este script no las reescribe. Pero las páginas
   españolas que sí regenera (comprar-casa-*, vía build-landings-compra) perdían en cada
   refresco su grupo hreflang, y Google ignora un grupo que no es recíproco. El grupo se
   lee de las propias traducciones, que son las que saben a qué página española equivalen. */
const LANG_DIRS = ['nl', 'fr', 'it', 'en', 'de'];
const LANG_PRIORITY = '0.6';
const HREFLANG_RE = /<link rel="alternate" hreflang="[^"]+" href="[^"]+">/g;
const langFiles = LANG_DIRS
  .filter((d) => fs.existsSync(path.join(ROOT, d)))
  .flatMap((d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith('.html')).sort().map((f) => `${d}/${f}`));
const hreflangPorPagina = {};
for (const f of langFiles) {
  const tags = fs.readFileSync(path.join(ROOT, f), 'utf8').match(HREFLANG_RE) || [];
  const es = tags.find((t) => t.includes('hreflang="es"'));
  if (!es) continue;
  const destino = es.match(/href="([^"]+)"/)[1].replace(BASE, '') || 'index.html';
  if (!hreflangPorPagina[destino]) hreflangPorPagina[destino] = [...new Set(tags)];
}
let touched = 0;

/* vivienda-*.html las escribe tools/build-fichas.js con su propio <head> (title, canonical,
   RealEstateListing): aquí no se reescriben, solo entran en sitemap y llms.txt. */
const esFicha = (f) => f.startsWith('vivienda-');
files.filter((f) => !esFicha(f)).forEach((file) => {
  const filePath = path.join(ROOT, file);
  let html = fs.readFileSync(filePath, 'utf8');
  /* TEXTOS (seo-textos.js) manda sobre PAGES. Si no hay descripción propia se conserva la que
     escribió el generador de la página (og:description fuera del bloque seo) antes de caer en
     la genérica: así las landings dejan de heredar la misma descripción las 15. */
  const meta = { ...(PAGES[file] || {}), ...(TEXTOS[file] || {}) };
  const htmlSinBloque = html.replace(new RegExp(`${MARK_START}[\\s\\S]*?${MARK_END}\\n?`), '');
  /* IDIOMAS (PR #5): los <link rel="alternate" hreflang> los escribe tools/i18n, no este script.
     Se CONSERVAN: los que viven dentro del bloque se copian al nuevo bloque (si no, se borran
     al reescribirlo) y los que viven fuera no se tocan. Sin #5 no hay ninguno y no cambia nada. */
  const bloquePrevio = (html.match(new RegExp(`${MARK_START}[\\s\\S]*?${MARK_END}`)) || [''])[0];
  const hreflangPrevio = (bloquePrevio.match(/<link rel="alternate" hreflang="[^"]*"[^>]*>/g) || [])
    .filter((t) => !htmlSinBloque.includes(t));
  const ogPrevio = (htmlSinBloque.match(/<meta property="og:description" content="([^"]*)"/) || [, ''])[1]
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  if (esLanding(file) && !meta.title) meta.title = tituloLanding(titleOf(html));
  const title = tituloCorto(meta.title || titleOf(html) || `${ORG.name} — Property Intelligence · Tenerife`);
  const ponerTitulo = Boolean(meta.title) || title !== titleOf(html);
  /* Orden: el texto escrito a mano en seo-textos.js manda; si no lo hay, la descripción
     que la página ya traía —fuera del bloque (informes, boletines) o DENTRO de él (las
     landings en otro idioma la traen ahí)—; y solo al final la genérica.
     🔴 Sin mirar dentro del bloque, cada pasada dejaba la landing alemana con la
     descripción genérica EN ESPAÑOL. */
  const desDeDentro = (bloquePrevio.match(/<meta name="description" content="([^"]*)"/) || [, ''])[1];
  const descPropia = (
    htmlSinBloque.match(/<meta name="description" content="([^"]*)"/) || [, ogPrevio || desDeDentro]
  )[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const desc = recortaDesc(meta.desc || descPropia || ogPrevio || GENERIC);
  /* El idioma lo declara la propia página: una landing con <html lang="de"> no puede
     salir anunciándose como es_ES en Facebook ni en WhatsApp. */
  const lang = (html.match(/<html[^>]*\blang="([a-z-]+)"/i) || [, 'es'])[1].toLowerCase().slice(0, 2);
  const LOCALES = { es: 'es_ES', de: 'de_DE', nl: 'nl_NL', fr: 'fr_FR', it: 'it_IT', en: 'en_GB' };
  const locale = LOCALES[lang] || 'es_ES';
  const canonical = `${BASE}${file === 'index.html' ? '' : file}`;
  const image = `${BASE}assets/brand/venta-notaria.webp`;
  const noindex = !PUBLISH || meta.noindex;

  const block = [
    MARK_START,
    `<meta name="description" content="${esc(desc)}">`,
    `<link rel="canonical" href="${canonical}">`,
    `<meta name="robots" content="${noindex ? (meta.robots || 'noindex,nofollow') : 'index,follow,max-image-preview:large,max-snippet:-1'}">`,
    '<meta name="theme-color" content="#5f8075">',
    '<meta property="og:type" content="website">',
    `<meta property="og:site_name" content="${esc(ORG.name)}">`,
    `<meta property="og:locale" content="${locale}">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${canonical}">`,
    `<meta property="og:image" content="${image}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(desc)}">`,
    `<meta name="twitter:image" content="${image}">`,
    '<link rel="manifest" href="site.webmanifest">',
    `<script type="application/ld+json">${JSON.stringify(buildLd(file, meta, title))}</script>`,
    MARK_END,
  ].join('\n');

  /* Fuera lo anterior: el bloque generado sustituye a las metas sueltas. */
  /* El bloque nuevo ocupa el sitio del viejo (no se recoloca al final del <head>). */
  const HUECO = '<!--SEO-HUECO-->';
  const tieneBloque = html.includes(MARK_START);
  html = html.replace(new RegExp(`${MARK_START}[\\s\\S]*?${MARK_END}\\n?`), () => (tieneBloque ? `${HUECO}\n` : ''));
  html = html.replace(/\s*<meta name="description"[^>]*>/g, '');
  html = html.replace(/\s*<meta name="robots"[^>]*>/g, '');
  html = html.replace(/\s*<meta name="theme-color"[^>]*>/g, '');
  html = html.replace(/\s*<link rel="canonical"[^>]*>/g, '');
  if (ponerTitulo) html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(title)}</title>`);
  /* og:title y twitter:title que escribió el generador (fuera del bloque) siguen al <title>. */
  if (ponerTitulo) html = html.replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*(">)/g, (_, a, b) => a + esc(title) + b);

  /* hreflang: manda la lista que calcula tools/i18n (hreflangPorPagina). Se recogen los que
     hubiera sueltos, se borran todos y se reescriben junto al bloque. Esta es la versión que
     corrige el refresco de precios rompiendo los idiomas (main), no la de esta rama. */
  const hreflangs = hreflangPorPagina[file]
    || [...new Set([...(html.match(HREFLANG_RE) || []), ...hreflangPrevio])];
  html = html.replace(new RegExp(`${HREFLANG_RE.source}\\n?`, 'g'), '');
  /* El HUECO ya se quedó con el salto de línea que seguía al bloque viejo: si aquí se
     añade otro, cada pasada deja una línea en blanco más. Debe ser idempotente. */
  html = tieneBloque
    ? html.replace(HUECO, () => `${block}${hreflangs.length ? '\n' + hreflangs.join('') : ''}`)
    : html.replace('</head>', () => `${block}\n${hreflangs.length ? hreflangs.join('') + '\n' : ''}</head>`);
  fs.writeFileSync(filePath, html, 'utf8');
  touched += 1;
});

/* ---------- robots.txt ---------- */
fs.writeFileSync(path.join(ROOT, 'robots.txt'), `# Villa's Properties — preview
User-agent: *
${PUBLISH ? 'Allow: /' : 'Disallow: /'}

# Crawlers de IA listados de forma explícita: al publicar se les permite el
# acceso para poder ser citados; mientras esto sea un preview, se bloquean.
User-agent: GPTBot
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: PerplexityBot
User-agent: ClaudeBot
User-agent: Claude-User
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: CCBot
${PUBLISH ? 'Allow: /' : 'Disallow: /'}

${PUBLISH ? `Sitemap: ${BASE}sitemap.xml` : '# Sitemap: se publicará al abrir la indexación.'}
`, 'utf8');

/* ---------- sitemap.xml ---------- */
const urls = files
  .filter((f) => !(PAGES[f] || {}).noindex && !(TEXTOS[f] || {}).noindex && f !== '404.html'
    && !(esFicha(f) && /<meta name="robots" content="noindex/.test(fs.readFileSync(path.join(ROOT, f), 'utf8'))))
  .map((f) => `  <url>
    <loc>${BASE}${f === 'index.html' ? '' : f}</loc>
    <lastmod>${fechaDe(f)}</lastmod>
    <priority>${esFicha(f) ? '0.8' : (PAGES[f] || {}).priority || '0.5'}</priority>
  </url>`).join('\n');
/* Páginas de idioma (tools/i18n). Viven en subcarpetas y este script no las reescribe,
   pero si no entran aquí cada refresco las saca del sitemap. */
const langUrls = langFiles
  .filter((f) => !/<meta[^>]+name="robots"[^>]+noindex/i.test(fs.readFileSync(path.join(ROOT, f), 'utf8')))
  .map((f) => `  <url>
    <loc>${BASE}${f}</loc>
    <lastmod>${fechaDe(f)}</lastmod>
    <priority>${LANG_PRIORITY}</priority>
  </url>`).join('\n');
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}${langUrls ? '\n' + langUrls : ''}\n</urlset>\n`, 'utf8');

/* Viviendas en venta (properties-data.js = fuente única) para llms.txt. */
global.window = {};
require(path.join(ROOT, 'properties-data.js'));
const miles = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const viviendasLlms = (global.window.VP_PROPERTIES || []).filter((p) => p.status === 'En venta')
  .map((p) => `- [${p.titleShort}](${BASE}vivienda-${p.slug}.html): ${p.zone}, ${p.town} · ${p.built} m² · ${p.beds} dormitorio${p.beds === 1 ? '' : 's'} · ${miles(p.price)} €`).join('\n');

/* ---------- llms.txt (GEO: qué somos y qué puede citarse) ---------- */
fs.writeFileSync(path.join(ROOT, 'llms.txt'), `# Villa's Properties

> Inmobiliaria en Tenerife Sur (VILLVERG SL) con análisis de mercado propio.
> Cubre Adeje, Arona, Granadilla de Abona, San Miguel de Abona, Guía de Isora y
> Santiago del Teide.
>
> ${ORG.name} · ${ORG.legalName}
> ${ORG.street}, ${ORG.postal} ${ORG.locality}, ${ORG.region}
> Contacto: ${ORG.phone} (WhatsApp).

## Qué hacemos
- Venta con estrategia de precio: rango de anuncio, salida realista y contraste con el valor escriturado.
- Compra con due diligence: screening, documentación, financiación y cierre.
- Inversión: yield, CAPEX, liquidez del municipio y estrategia de salida.
- Valoración gratuita en dos minutos con datos reales por microzona.

## Datos que publicamos (actualización mensual)
- €/m² de oferta por municipio y por microzona (26 zonas del sur), fuente idealista.
- €/m² escriturado por municipio: el valor real declarado en la compraventa ante notario.
- Número de compraventas de vivienda al año por municipio, fuente Catastro.
- Contraste entre el precio de anuncio y el precio escriturado, ponderado por operaciones.

## Cifras destacadas (datos de julio de 2026)
- Rango del sur: 6.233 €/m² en Playa de las Américas frente a 2.099 €/m² en el casco de Granadilla (2,97 veces).
- Diferencia media entre lo anunciado y lo escriturado, ponderada por operaciones: 21,4%.
- Compraventas anuales en los seis municipios del sur: 8.552; Arona concentra el 40,2%.
- Municipio que más sube a 12 meses: San Miguel de Abona (+10,2%). El único que cae: Guía de Isora (-4,8%).

## Páginas
- [Valoración gratis](${BASE}valuation.html): estimación con datos reales por microzona.
- [Mapa de precios de Tenerife Sur](${BASE}post-mapa-metro-cuadrado.html): €/m² por zona.
- [Anuncio frente a lo escriturado](${BASE}post-anuncio-vs-escritura.html): margen real de negociación.
- [Dónde se vende de verdad](${BASE}post-donde-se-vende-de-verdad.html): liquidez por municipio.
- [Cómo valorar tu vivienda](${BASE}post-como-valorar-tu-vivienda.html): método y errores frecuentes.
- [Propiedades](${BASE}properties.html): catálogo con ficha completa.

## Viviendas en venta (una página por vivienda)
${viviendasLlms}

## Criterio editorial
No publicamos cifras sin fuente ni damos una valoración automática cuando el dato
no es fiable (terrenos, inmuebles singulares o municipios sin serie estadística).
Las estimaciones son orientativas y no sustituyen una tasación homologada.
`, 'utf8');

/* ---------- webmanifest ---------- */
fs.writeFileSync(path.join(ROOT, 'site.webmanifest'), JSON.stringify({
  name: "Villa's Properties — Property Intelligence · Tenerife",
  short_name: "Villa's",
  start_url: './',
  display: 'standalone',
  background_color: '#fbfaf7',
  theme_color: '#5f8075',
  lang: 'es-ES',
  icons: [{ src: 'assets/brand/logo-placeholder.webp', sizes: '512x512', type: 'image/webp', purpose: 'any' }],
}, null, 2), 'utf8');

console.log(`[seo] ${touched} páginas · robots.txt, sitemap.xml (${(urls + langUrls).split("<url>").length - 1} URL), llms.txt y site.webmanifest`);
console.log(`[seo] indexación: ${PUBLISH
  ? 'ABIERTA (index,follow) — revisa el canonical antes de dejarlo así'
  : 'BLOQUEADA (noindex + robots Disallow) — se abre con --index --si-publicar'}`);
