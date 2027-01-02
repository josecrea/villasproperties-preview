#!/usr/bin/env node
/* build-apartments-for-sale-en.js — en/apartments-for-sale-tenerife.html
 *
 * POR QUÉ EXISTE (estudio de palabras clave del 31-12-2026, Semrush UK + Search Console, 90 días):
 *   «villas for sale tenerife»: 390 búsquedas/mes, dificultad 5. Ninguna página de la web respondía
 *   a esa búsqueda; Google usaba /en/index.html (puesto 85,9).
 *
 * DE DÓNDE SALE CADA DATO
 *   · Inmuebles, precios, m², dormitorios, baños, ficha: properties-data.js (fuente única; manda
 *     Idealista cuando hay contradicción, y eso ya está resuelto en ese fichero).
 *   · Solo entran los que tienen status «En venta». Nada se inventa: si un dato no está, no se pinta.
 *   · €/m² de Adeje y Arona (pedido vs escriturado): de en/buy-house-adeje.html y buy-house-arona.html.
 *   · Gastos de compra: los que ya están escritos en en/guia-comprador.html (sin añadir ninguno).
 *   · Financiación: ninguna afirmación; solo se deriva a en/finance.html (comparador, Ley 5/2019).
 *
 * REORIENTADA (31-12-2026, orden de Jose): el catálogo NO tiene ninguna villa independiente (apartamentos,
 * un ático y dos lofts), así que la página pasó de «Villas for sale» a «Apartments for sale». Si algún día
 * entra una villa, se vuelve a valorar una página aparte para ella.
 *
 * Uso:  node tools/build-apartments-for-sale-en.js
 * Después, el sitemap: en/*.html entran solos con `node tools/build-seo.js --index --si-publicar`
 * (cuidado: ese script reescribe además ~10 páginas; en este repo el sitemap se retoca a mano para el PR).
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const DOMINIO = 'https://villasproperties.es';
const PAGINA = 'en/apartments-for-sale-tenerife.html';
const URL_PAGINA = `${DOMINIO}/${PAGINA}`;
const V = '202610271905'; // misma versión de assets que el resto de páginas /en/

global.window = {};
require(path.join(RAIZ, 'properties-data.js'));
const INMUEBLES = (global.window.VP_PROPERTIES || [])
  .filter((p) => p.status === 'En venta')
  .sort((a, b) => b.price - a.price);

const E = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const miles = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const euros = (n) => `${miles(n)}&nbsp;€`;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

const TIPO_EN = { 'Apartamento': 'Apartment', 'Ático': 'Penthouse', 'Apartamento · loft': 'Loft apartment' };
const tipo = (p) => {
  if (!TIPO_EN[p.type]) throw new Error(`Tipo sin traducir: ${p.type} (${p.slug})`);
  return TIPO_EN[p.type];
};
const nombre = (p) => `${p.beds}-bedroom ${tipo(p).toLowerCase()} in ${p.zone}`;
/* Portada de cada inmueble = la primera foto de su ficha (la que ya usan las tarjetas del catálogo).
   31-12-2026, orden de Jose: «las marcas de agua no importan»; ningún inmueble queda sin foto. */
const PORTADA = {
  'costa-adeje-torviscas': 'assets/img/costa-adeje-torviscas/01.webp',
  'las-chafiras-biltmore': 'assets/img/las-chafiras-biltmore/2026-10/01.webp',
  'cabo-blanco-arona': 'assets/img/cabo-blanco-arona/01.webp',
  'los-abrigos-granadilla': 'assets/img/los-abrigos-granadilla/01.webp',
  'casco-adeje-la-paz': 'assets/img/casco-adeje-la-paz/01.webp',
  'el-fraile-2hab': 'assets/img/el-fraile-2hab/01.webp',
  'el-fraile-loft': 'assets/img/el-fraile-loft/01.webp',
};
const DIR_MINIATURAS = 'assets/img/apartments-for-sale-tenerife';
const foto = (p) => `../${DIR_MINIATURAS}/${p.slug}.webp`;
const ficha = (p) => `../vivienda-${p.slug}.html`;
const fichaAbs = (p) => `${DOMINIO}/vivienda-${p.slug}.html`;

if (!INMUEBLES.length) throw new Error('Sin inmuebles «En venta»: no se genera la página.');
const minimo = Math.min(...INMUEBLES.map((p) => p.price));
const maximo = Math.max(...INMUEBLES.map((p) => p.price));
const n = INMUEBLES.length;
const NUM_EN = { 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine', 10: 'Ten' };
const nTexto = NUM_EN[n] || String(n);
const fechaTexto = (new Date()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const wa = 'https://wa.me/34667384965';

/* ---------- textos (≤ 60 / ≤ 155 caracteres: se comprueba al final) ---------- */
const TITLE = "Apartments for sale in Tenerife | Villa's Properties";
const DESC = `Apartments, penthouses and lofts for sale in South Tenerife, from Costa Adeje to Granadilla: ${n} real listings with prices and a buying guide.`;

/* ---------- preguntas: respuestas ≤ 45 palabras, solo con lo que ya está escrito en la web ---------- */
const FAQ = [
  [
    'What kind of homes do you have for sale?',
    `Apartments, a penthouse and lofts in Costa Adeje, ${INMUEBLES.some((p) => p.slug === 'casco-adeje-la-paz') ? 'Adeje town, ' : ''}Arona, Las Chafiras and Los Abrigos, from ${miles(minimo)} € to ${miles(maximo)} €. Each price, size and bedroom count is in the list above.`,
  ],
  [
    'What do I pay on top of the price?',
    'On a Canary Islands resale: 6.5% transfer tax (ITP), notary, land registry, a gestoría and, if you hire one, a lawyer. Our buyer’s guide budgets about 8% overall. New builds pay 7% IGIC plus stamp duty instead of ITP.',
  ],
  [
    'Do I need an NIE to buy?',
    'Yes, before signing. You apply at the Spanish consulate in your home country or at the Policía Nacional in Tenerife. With a power of attorney, your lawyer can handle it for you.',
  ],
  [
    'Do I have to travel to sign?',
    'No. A notarised power of attorney from your home country, with an apostille, lets your lawyer sign for you. Most buyers still make one trip to view the property.',
  ],
  [
    'What should I check before signing the deposit contract?',
    'An up-to-date land registry extract, that the registered description matches reality and the Cadastre, no unregistered building work, community fees, and that the local property tax (IBI) is paid. Finding a problem before signing is a negotiation.',
  ],
];
const palabras = (t) => t.trim().split(/\s+/).length;
FAQ.forEach(([q, a]) => { if (palabras(a) > 45) throw new Error(`FAQ de más de 45 palabras (${palabras(a)}): ${q}`); });

/* ---------- JSON-LD ---------- */
const jsonld = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'CollectionPage',
      '@id': `${URL_PAGINA}#page`,
      url: URL_PAGINA,
      name: 'Apartments for sale in Tenerife',
      description: DESC,
      inLanguage: 'en',
      publisher: { '@type': 'RealEstateAgent', name: "Villa's Properties", url: `${DOMINIO}/`, telephone: '+34667384965' },
      mainEntity: { '@id': `${URL_PAGINA}#listings` },
    },
    {
      '@type': 'ItemList',
      '@id': `${URL_PAGINA}#listings`,
      name: 'Apartments for sale in South Tenerife',
      numberOfItems: n,
      itemListOrder: 'https://schema.org/ItemListOrderDescending',
      itemListElement: INMUEBLES.map((p, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: fichaAbs(p),
        name: `${nombre(p)}, ${p.town} — ${miles(p.price)} €`,
      })),
    },
    {
      '@type': 'FAQPage',
      mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${DOMINIO}/en/index.html` },
        { '@type': 'ListItem', position: 2, name: 'Apartments for sale in Tenerife' },
      ],
    },
  ],
};

/* ---------- listado ---------- */
const items = INMUEBLES.map((p) => {
  const piscina = (p.equipment || []).some((e) => /piscina/i.test(e));
  const datos = [
    `${p.built}&nbsp;m² built`,
    plural(p.beds, 'bedroom', 'bedrooms'),
    plural(p.baths, 'bathroom', 'bathrooms'),
    piscina ? 'Pool' : '',
    p.pricePerM2 ? `${miles(p.pricePerM2)}&nbsp;€/m²` : '',
  ].filter(Boolean).map((d) => `<li>${d}</li>`).join('');
  return `      <li class="vfs-item">
        <div class="vfs-photo"><img src="${foto(p)}" width="800" height="ALTO_${p.slug}" alt="${E(`${nombre(p)}, ${p.town}, South Tenerife`)}" loading="lazy" decoding="async"></div>
        <div class="vfs-body">
          <div class="eye">${E(p.town)} · ${E(p.zone)}</div>
          <h3 class="vfs-title"><a href="${ficha(p)}" hreflang="es" title="this page is in Spanish">${E(nombre(p))}</a></h3>
          <p class="vfs-price">${euros(p.price)}</p>
          <ul class="vfs-facts">${datos}</ul>
          <span class="vfs-more" aria-hidden="true">Full details, in Spanish →</span>
        </div>
      </li>`;
}).join('\n');

const faqHtml = FAQ.map(([q, a], i) => `<div class="feature-row"><b>${String(i + 1).padStart(2, '0')}</b><div><b>${E(q)}</b><p class="muted">${E(a)}</p></div></div>`).join('');

/* ---------- página ---------- */
const CSS = `
.pagehero{padding-block:clamp(56px,7vw,92px) clamp(44px,5vw,72px)}.pagehero h1{margin-bottom:26px}.vfs-lede{max-width:640px}
.vfs-note{max-width:640px;margin:0 0 30px;padding-left:16px;border-left:2px solid var(--sand);color:var(--ink)}
.vfs-actions{display:flex;flex-wrap:wrap;gap:12px}
.vfs-actions .btn{min-height:48px;padding-inline:24px}
.vfs-list{list-style:none;margin:34px 0 0;padding:0;border-top:1px solid var(--line)}
.vfs-item{position:relative;display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:clamp(20px,3.6vw,60px);align-items:center;padding-block:clamp(22px,3vw,40px);border-bottom:1px solid var(--line)}
.vfs-item:nth-child(even){grid-template-columns:minmax(0,6fr) minmax(0,5fr)}
.vfs-item:nth-child(even) .vfs-photo{order:2}
.vfs-photo{aspect-ratio:4/3;overflow:hidden;background:var(--paper-2)}
.vfs-photo img{display:block;width:100%;height:100%;object-fit:cover;transition:transform .7s cubic-bezier(.16,1,.3,1)}
.vfs-item:hover .vfs-photo img{transform:scale(1.035)}
.vfs-title{font-size:clamp(20px,2vw,28px);font-weight:500;letter-spacing:-.02em;line-height:1.15;margin:10px 0 14px}
.vfs-title a:after{content:"";position:absolute;inset:0}
.vfs-title a:focus-visible{outline:none}
.vfs-title a:focus-visible:after{outline:2px solid var(--atlantic);outline-offset:-2px}
.vfs-price{font-size:clamp(30px,3.6vw,48px);font-weight:400;letter-spacing:-.04em;line-height:1;margin:0 0 16px;font-variant-numeric:tabular-nums}
.vfs-facts{list-style:none;margin:0 0 20px;padding:0;display:flex;flex-wrap:wrap;gap:4px 20px;font-size:14px;color:var(--muted)}
.vfs-more{font-size:10px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;border-bottom:1px solid transparent;transition:border-color .3s ease,color .3s ease}
.vfs-item:hover .vfs-more{color:var(--atlantic);border-color:var(--atlantic)}
.vfs-stamp{margin-top:18px;font-size:12px;color:var(--muted)}
.vfs-areas{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 clamp(28px,5vw,80px);margin-top:10px}
.vfs-area{padding:22px 0 26px;border-top:1px solid var(--line)}
.vfs-area h3{font-size:22px;font-weight:500;letter-spacing:-.02em;margin:0 0 10px}
.vfs-area p{margin:0 0 10px;max-width:520px}
.vfs-area a{border-bottom:1px solid var(--sand)}
.vfs-area a:hover,.vfs-area a:focus-visible{color:var(--atlantic);border-color:var(--atlantic)}
.vfs-steps{list-style:none;margin:10px 0 0;padding:0;counter-reset:vfs;max-width:820px}
.vfs-steps li{counter-increment:vfs;display:grid;grid-template-columns:48px 1fr;gap:14px;padding:20px 0;border-top:1px solid var(--line)}
.vfs-steps li:before{content:counter(vfs,decimal-leading-zero);font-size:20px;font-weight:500}
.vfs-steps strong{font-weight:600}
.vfs-steps p{margin:4px 0 0}
.vfs-fin{max-width:820px;margin-top:22px}
.vfs-fin a,.vfs-fine a{border-bottom:1px solid var(--sand)}
.vfs-fine{font-size:13px;color:var(--muted);max-width:820px}
@media(max-width:820px){.vfs-item,.vfs-item:nth-child(even){grid-template-columns:1fr}.vfs-item:nth-child(even) .vfs-photo{order:0}.vfs-areas{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){.vfs-photo img{transition:none}.vfs-item:hover .vfs-photo img{transform:none}}
`.replace(/\n/g, '');

const AREAS = (() => {
  const por = (slug) => INMUEBLES.find((p) => p.slug === slug);
  const tor = por('costa-adeje-torviscas'), casco = por('casco-adeje-la-paz'), cabo = por('cabo-blanco-arona');
  const fraile = INMUEBLES.filter((p) => p.slug.startsWith('el-fraile'));
  const chafi = por('las-chafiras-biltmore'), abrigos = por('los-abrigos-granadilla');
  const listados = (arr) => arr.filter(Boolean);
  const bloques = [];
  if (listados([tor, casco]).length) {
    bloques.push(`<div class="vfs-area"><h3>Costa Adeje and Adeje</h3>
        <p>${listados([tor, casco]).map((p) => `${E(p.zone)} (${euros(p.price)})`).join(' and ')} ${listados([tor, casco]).length === 1 ? 'is' : 'are'} on our books. Across the municipality, the average asking price is 4.756&nbsp;€/m² against 4.304&nbsp;€/m² signed at the notary.</p>
        <p><a href="buy-house-adeje.html">Buying a house in Adeje: prices by zone →</a></p></div>`);
  }
  if (listados([cabo, ...fraile]).length) {
    bloques.push(`<div class="vfs-area"><h3>Arona: Cabo Blanco and El Fraile</h3>
        <p>The lower-priced end of our list, from ${euros(Math.min(...listados([cabo, ...fraile]).map((p) => p.price)))}. Across Arona, the average asking price is 4.038&nbsp;€/m² against 3.138&nbsp;€/m² signed at the notary.</p>
        <p><a href="buy-house-arona.html">Buying a house in Arona: prices by zone →</a></p></div>`);
  }
  if (chafi) {
    bloques.push(`<div class="vfs-area"><h3>Las Chafiras, San Miguel de Abona</h3>
        <p>A hub for shops, schools and the TF-1 motorway, a few minutes by car from Tenerife South airport, Golf del Sur and the beaches of El Médano. Our penthouse here is listed at ${euros(chafi.price)}.</p></div>`);
  }
  if (abrigos) {
    bloques.push(`<div class="vfs-area"><h3>Los Abrigos, Granadilla de Abona</h3>
        <p>A ${abrigos.built}&nbsp;m² mezzanine apartment a step from the seafront promenade, listed at ${euros(abrigos.price)}.</p></div>`);
  }
  return bloques.join('\n      ');
})();

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${E(TITLE)}</title>
<link rel="icon" type="image/webp" href="../assets/brand/logo-placeholder.webp"><link rel="stylesheet" href="../site.css?v=${V}">
<style>${CSS}</style>
<noscript><style>[data-reveal],[data-stagger],[data-stagger-group]>*,.hero-content>*{opacity:1!important;transform:none!important;clip-path:none!important}</style></noscript>
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; media-src 'self'; font-src 'self'; connect-src 'self' https://odoo.okservice.es https://api.github.com https://uploads.github.com https://overpass-api.de; form-action 'self' https://odoo.okservice.es; frame-src 'none'; object-src 'none'; base-uri 'self'">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="description" content="${E(DESC)}">
<link rel="canonical" href="${URL_PAGINA}">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<meta name="theme-color" content="#5f8075">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Villa's Properties">
<meta property="og:locale" content="en_GB">
<meta property="og:title" content="${E(TITLE)}">
<meta property="og:description" content="${E(DESC)}">
<meta property="og:url" content="${URL_PAGINA}">
<meta property="og:image" content="${DOMINIO}/assets/brand/tenerife-mercado.webp">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${E(TITLE)}">
<meta name="twitter:description" content="${E(DESC)}">
<meta name="twitter:image" content="${DOMINIO}/assets/brand/tenerife-mercado.webp">
<link rel="manifest" href="../site.webmanifest">
<script type="application/ld+json">${JSON.stringify(jsonld)}</script>
</head>
<body>
<a class="skip-link" href="#contenido">Skip to content</a>
<header class="header solid"><div class="wrap headerin"><a class="brand" href="../index.html" aria-label="Villa's Properties" hreflang="es" title="this page is in Spanish"><div class="lockup"><div class="wordmark"><span>VILL</span><span class="a">A</span><span>&rsquo;S&nbsp;PROPERTIES</span></div></div></a><nav class="nav"><a href="../properties.html" hreflang="es" title="this page is in Spanish">Properties</a><a href="../sell.html" hreflang="es" title="this page is in Spanish">Sell</a><a href="../buy.html" hreflang="es" title="this page is in Spanish">Buy</a></nav></div></header>
<main id="contenido">

  <section class="pagehero"><div class="wrap">
    <div class="eye">South Tenerife · For sale</div>
    <h1>Apartments for sale <br>in Tenerife</h1>
    <p class="pagelede vfs-lede">${nTexto} apartments, penthouses and lofts on our books today, from ${euros(minimo)} to ${euros(maximo)}, across South Tenerife from Costa Adeje to Granadilla. Every price and size below comes from our own listings.</p>
    <div class="vfs-actions"><a class="btn green" href="#homes">See the ${n} listings</a><a class="btn" href="${wa}" target="_blank" rel="noopener">Tell us what you want ↗</a></div>
  </div></section>

  <section class="section tight" id="homes"><div class="wrap">
    <div class="head"><div class="eye">01 · On our books</div>
    <div><h2>Apartments for sale,<br>highest price first.</h2>
    <p class="muted">Prices are asking prices. The full file of each home is in Spanish.</p></div></div>
    <ol class="vfs-list">
${items}
    </ol>
    <p class="vfs-stamp">Listings as of ${fechaTexto}. Source: our own catalogue.</p>
  </div></section>

  <section class="section tight"><div class="wrap">
    <div class="head"><div class="eye">02 · Where in the south</div>
    <div><h2>Four corners<br>of the same coast.</h2></div></div>
    <div class="vfs-areas">
      ${AREAS}
    </div>
    <p class="vfs-fine">Municipal figures: idealista, July 2026 (asking) and notarised sales. The average does not describe any specific property.</p>
  </div></section>

  <section class="section tight"><div class="wrap">
    <div class="head"><div class="eye">03 · How buying works</div>
    <div><h2>From first viewing<br>to the notary.</h2></div></div>
    <ol class="vfs-steps">
      <li><div><strong>View and read the paperwork.</strong><p class="muted">In person or by video. We send the land registry extract, the community of owners details, the IBI and the energy performance certificate.</p></div></li>
      <li><div><strong>Get your NIE.</strong><p class="muted">The Spanish tax ID number you need before signing. You can apply at the Spanish consulate in your home country or at the Policía Nacional in Tenerife.</p></div></li>
      <li><div><strong>Check before the deposit contract.</strong><p class="muted">Land registry extract with ownership and charges, registered description against reality and the Cadastre, unregistered building work, community fees, and who is up to date on IBI.</p></div></li>
      <li><div><strong>Sign the deposit contract.</strong><p class="muted">This is where the conditions and the timeframe to the deed are agreed.</p></div></li>
      <li><div><strong>Sign the deed at the notary.</strong><p class="muted">In person, or through a notarised power of attorney with an apostille. The deed records the means of payment.</p></div></li>
    </ol>
    <p class="vfs-fin muted">Need financing? Villa&rsquo;s Properties is not a lender and promises no terms. Our <a href="finance.html">finance page</a> compares options and points you to licensed providers.</p>
  </div></section>

  <section class="section tight"><div class="wrap">
    <div class="head"><div class="eye">04 · What it costs on top</div>
    <div><h2>The price is<br>not the whole bill.</h2></div></div>
    <table class="post-table"><thead><tr><th>Item</th><th>Canary Islands, resale</th></tr></thead>
    <tbody>
      <tr><td>Transfer tax (ITP)</td><td>6.5% of the higher of price or &laquo;valor de referencia&raquo;</td></tr>
      <tr><td>Notary</td><td>&euro;600&ndash;1,200</td></tr>
      <tr><td>Land registry</td><td>&euro;400&ndash;800</td></tr>
      <tr><td>Gestor&iacute;a (paperwork agent)</td><td>&euro;300&ndash;600</td></tr>
      <tr><td>Independent lawyer</td><td>about 1% + IGIC</td></tr>
      <tr><td>New build instead of resale</td><td>7% IGIC + stamp duty (AJD) instead of ITP</td></tr>
    </tbody></table>
    <p class="vfs-fine">Our <a href="guia-comprador.html">buyer&rsquo;s guide</a> budgets about 8% in total on top of the price. General information, not tax or legal advice.</p>
  </div></section>

  <section class="section tight"><div class="wrap">
    <div class="head"><div class="eye">05 · Questions</div>
    <div><h2>What buyers ask<br>around here.</h2></div></div>
    <div class="feature-list">
      ${faqHtml}
    </div>
  </div></section>

  <section class="sell-cta" data-header-theme="green"><div class="wrap" style="position:relative;z-index:1">
    <div class="eye">No automated calls</div>
    <h2>Tell us what you<br>are looking for.</h2>
    <p style="max-width:580px">Budget, area, how you will use it. We reply with what fits from our list and what we would check before you make an offer.</p>
    <div class="actions" style="justify-content:flex-start;margin-top:25px">
      <a class="btn fill" href="${wa}" target="_blank" rel="noopener">WhatsApp ↗</a>
      <a class="btn" href="contact.html">Contact</a>
    </div>
  </div></section>

</main>
<footer class="footer"></footer>
<script src="../vp-safe.js?v=${V}" defer></script><script src="../vp-lead.js?v=${V}" defer></script><script src="../vp-consent.js?v=${V}" defer></script><script src="../shell.js?v=${V}" defer></script><script src="../app.js?v=${V}" defer></script><script src="../motion.js?v=${V}" defer></script>
</body>
</html>
`;

/* Medidas reales de cada foto (width/height en el <img>): se leen de la cabecera del WebP. */
function medidasWebp(fichero) {
  const b = fs.readFileSync(fichero);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') throw new Error(`No es WebP: ${fichero}`);
  const tipoChunk = b.toString('ascii', 12, 16);
  if (tipoChunk === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (tipoChunk === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
  if (tipoChunk === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  throw new Error(`WebP desconocido: ${fichero}`);
}
let salida = html;
fs.mkdirSync(path.join(RAIZ, DIR_MINIATURAS), { recursive: true });
for (const p of INMUEBLES) {
  const ruta = path.join(RAIZ, DIR_MINIATURAS, `${p.slug}.webp`);
  /* Miniatura de 800 px de ancho, sin metadatos (cwebp: brew install webp). Se regenera siempre que se pueda. */
  try {
    require('child_process').execFileSync('cwebp', ['-quiet', '-q', '70', '-resize', '800', '0', '-metadata', 'none', path.join(RAIZ, PORTADA[p.slug] || (() => { throw new Error(`Sin portada: ${p.slug}`); })()), '-o', ruta]);
  } catch (e) { if (!fs.existsSync(ruta)) throw new Error(`Falta la miniatura y no hay cwebp: ${ruta}`); }
  const [w, h] = medidasWebp(ruta);
  salida = salida.replace(`width="800" height="ALTO_${p.slug}"`, `width="${w}" height="${h}"`);
}
if (/ALTO_/.test(salida)) throw new Error('Quedan medidas de imagen sin resolver');

/* Comprobaciones de la orden de trabajo: se abortan si no se cumplen. */
if (TITLE.length > 60) throw new Error(`title de ${TITLE.length} caracteres (máx. 60)`);
if (DESC.length > 155) throw new Error(`description de ${DESC.length} caracteres (máx. 155)`);
if ((salida.match(/<h1[\s>]/g) || []).length !== 1) throw new Error('Debe haber un único <h1>');

fs.writeFileSync(path.join(RAIZ, PAGINA), salida, 'utf8');
console.log(`[apartments-for-sale] ${PAGINA} · ${n} inmuebles · title ${TITLE.length} car. · description ${DESC.length} car.`);
