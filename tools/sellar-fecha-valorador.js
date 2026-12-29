/* Escribe la fecha del dato de mercado dentro del HTML del valorador (los seis idiomas).

   La cifra «última actualización del dato» se rellenaba solo con JavaScript: quien lee la
   página sin ejecutarlo (rastreadores, asistentes) veía una raya. El script de cada página
   sigue actualizándola al cargar; esto solo deja escrito el mismo valor de partida.

     node tools/sellar-fecha-valorador.js          # usa la fecha de market-data.js
   Lo llama tools/build-market-data.js cada vez que regenera los datos.
*/
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const PAGINAS = ['valuation.html', 'nl/valuation.html', 'fr/valuation.html', 'it/valuation.html', 'en/valuation.html', 'de/valuation.html'];
const HUECO = /(<strong id="vDataDate">)[^<]*(<\/strong>)/;

const sellar = (fechaIso) => {
  const fecha = new Date(fechaIso);
  if (Number.isNaN(fecha.getTime())) throw new Error(`Fecha de datos no válida: ${fechaIso}`);
  const cambiadas = [];
  for (const pagina of PAGINAS) {
    const ruta = path.join(RAIZ, pagina);
    const html = fs.readFileSync(ruta, 'utf8');
    const idioma = (html.match(/new Intl\.DateTimeFormat\('([a-z]{2}-[A-Z]{2})'/) || [])[1];
    if (!idioma || !HUECO.test(html)) throw new Error(`${pagina}: no encuentro el hueco de la fecha o su idioma`);
    const texto = new Intl.DateTimeFormat(idioma, { month: 'short', year: 'numeric' }).format(fecha);
    const nuevo = html.replace(HUECO, `$1${texto}$2`);
    if (nuevo !== html) { fs.writeFileSync(ruta, nuevo, 'utf8'); cambiadas.push(`${pagina} → ${texto}`); }
  }
  return cambiadas;
};

module.exports = { sellar };

if (require.main === module) {
  const datos = fs.readFileSync(path.join(RAIZ, 'market-data.js'), 'utf8');
  const fecha = (datos.match(/"updated":\s*"([^"]+)"/) || [])[1];
  const cambiadas = sellar(fecha);
  console.log(cambiadas.length ? `[fecha-valorador] ${cambiadas.join(' · ')}` : `[fecha-valorador] sin cambios (${fecha})`);
}
