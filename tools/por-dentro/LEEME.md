# «La vivienda por dentro» — cómo funciona y cómo se hace otra

Página de una sola pantalla por vivienda: `por-dentro/<slug>.html`. Se llega desde el botón
«Ver la vivienda por dentro» de la ficha.

1. **Por fuera:** una foto de la ficha a toda pantalla, con el título y las cifras.
2. **Vuelo:** la cámara baja sobre un modelo 3D de la vivienda (muros levantados desde el plano)
   y aterriza sobre la maqueta.
3. **Por dentro:** la maqueta amueblada, siempre en vertical, y a su lado (en el móvil, encima) el
   recorrido por las estancias, en vídeo o con las fotos. Van unidos (orden de Jose, 2-ene-2027): la
   maqueta o el plano iluminan la estancia que se está viendo, y pulsar una estancia lleva el
   recorrido a ella. «Ampliar» abre la foto a pantalla completa.
4. **Maqueta / Plano** y **Día / Noche.**
5. **Pedir visita:** día y mañana o tarde → WhatsApp con el mensaje escrito. No guarda datos.
6. **El pie:** debajo de todo, el logotipo y dónde está: la isla y el sur ampliado con la zona marcada. Sale solo
   de `coords` (`properties-data.js`), que es la zona y no el portal. Jose lo quiere ahí, no como otra vista.

## Dos versiones

| | Con maqueta (completa) | Sin maqueta («recorrido») |
|---|---|---|
| Qué hace falta | Boceto de la distribución, a mano | Solo las fotos de la ficha |
| Por dentro se ve | Vuelo 3D, maqueta o plano unidos al recorrido, día y noche | Las estancias, una tras otra, a pantalla completa |
| Coste | Créditos de la maqueta | Cero con fotos; 6,25 créditos por estancia con vídeo (2-ene-2027) |

Cuando llega el boceto, se añaden `maqueta`, `plano` y `fuera.noche` al JSON (y las zonas de cada
estancia) y la página pasa sola a la completa. El vídeo que ya tuviera se queda y se une al plano.
El vídeo se pone igual en las dos versiones: `preparar-por-dentro.js <slug> --video <carpeta>`.

## La rutina: una vivienda nueva sin boceto

```bash
node tools/preparar-por-dentro.js            # cuáles la tienen y cuáles faltan
node tools/preparar-por-dentro.js <slug>     # fotos sin marca, datos, página y botón en la ficha
```

1. **Mirar las fotos** y escribir en `tools/por-dentro-fotos.json` qué estancia es cada una, con su
   texto. Solo lo que se ve o dice la ficha. Si no está, el guion propone nombres y avisa de repasarlos.
2. Si hay foto real y foto decorada de la misma estancia, **la real**. Si solo hay decorada,
   `"decoracionVirtual": true` y la página lo dice.
3. Lanzar el guion. Sin vídeo ya funciona: las fotos pasan con un acercamiento lento.
4. **Vídeo (cuesta créditos: con el sí de Jose).** Un plano por estancia en Higgsfield con el método de
   `~/.claude/skills/creativos-vivienda/references/video-desde-fotos.md`, `sound: off`, partiendo de las
   fotos sin marca. Mirar primer y último fotograma. Guardarlos como `<id>.mp4` en una carpeta y:
   `node tools/preparar-por-dentro.js <slug> --video <carpeta>`
5. Comprobar (`--check`), capturas a 1440, 768 y 390, rama y PR. Para probar en local hace falta un
   servidor que admita «Range»; con `python3 -m http.server` el vídeo no salta de estancia.

La marca del portal la resta `~/villas-insta360/quitar-marca-v2.py` desde las descargas de 1500 px
(`~/villas-idealista-sync/descargas/<slug>/`). Sin ellas, el guion usa las fotos de la web y avisa.

## Reglas que puso Jose (1-ene-2027). No se discuten

| Regla | Qué significa |
|---|---|
| **El interior no se recrea** | El interior es la maqueta aprobada por Jose. Si se genera una imagen con entorno, el interior original se pega encima. |
| **No se inventan construcciones colindantes** | Ni muros, ni terrazas vecinas, ni tejados. Solo se dibuja lo que consta (ficha, fotos, ortofoto). Lo que no se sabe, base lisa. |
| **Siempre en vertical** | La vivienda se enseña de pie, como está dibujado el plano, también en pantallas apaisadas. |
| **Sin metros por estancia** | El plano es orientativo. Las cifras salen de `properties-data.js`. |
| **Nada de Google Maps copiado** | La referencia aérea es la ortofoto pública de GRAFCAN o del IGN, y solo como referencia. |

## Qué hay en el repositorio

| Fichero | Para qué |
|---|---|
| `tools/por-dentro/<slug>.json` | Datos de la página: estancias, zonas, fotos, maqueta, plano y modelo 3D. **Sin cifras de la vivienda.** |
| `tools/por-dentro/<slug>.plano-2d.json` | El plano 2D en metros (formato de la skill `plano-2d-boceto`). Fuente del modelo 3D. |
| `assets/por-dentro/<slug>/` | Imágenes en WebP. |
| `tools/build-por-dentro.js` | Genera `por-dentro/<slug>.html`. Tiene `--check`. |
| `tools/preparar-por-dentro.js` | La rutina sin boceto: qué falta, preparar y poner el vídeo. |
| `tools/por-dentro-fotos.json` | Qué estancia es cada foto de la ficha. |
| `tools/plano-a-modelo.js` | Del plano 2D saca muros y suelos, ajusta la cámara a la maqueta y escribe `modelo` en el JSON. |
| `tools/encajar-entorno.js` | Mide dónde quedó la vivienda dentro de la imagen con entorno (`maqueta.marco`). |
| `tools/recortar-maqueta.js` | Sin entorno: deja transparente lo de fuera de la vivienda. |
| `por-dentro/por-dentro.css`, `por-dentro/por-dentro.js` | Estilos y motor, comunes a todas las viviendas. Sin dependencias. |
| `tools/build-fichas.js`, `property.js` | Pintan el botón en la ficha si existe `tools/por-dentro/<slug>.json`. |

## Cómo se hace la versión con maqueta

Hace falta **un boceto de la distribución hecho por quien conoce la vivienda** (Jose lo dibuja a
mano y manda la foto). Sin boceto no hay maqueta ni plano: la distribución no se deduce de las fotos.

1. **Plano 2D.** Con la skill `plano-2d-boceto`: boceto → `plano-2d.json` → PNG del plano. Jose
   lo revisa.
2. **Maqueta.** Receta en `~/.claude/skills/plano-2d-boceto/tinyhouse-3d.md`: el plano más una
   foto real por estancia → maqueta sin techo vista desde arriba (9:16). Se corrige **editando**,
   no regenerando. **Jose la aprueba.** A partir de aquí el interior no se toca.
3. **Versiones de la maqueta** (ediciones con «keep EXACTLY identical… change ONLY…»; salen
   alineadas al píxel): fondo claro liso y noche.
4. **Entorno, solo si consta qué hay fuera.** Lienzo gris 3:4 con la maqueta de fondo claro
   pegada en posición conocida, más la ortofoto recortada como segunda referencia. En el prompt,
   qué va y **qué no puede dibujar** («NO walls, NO neighbouring terraces, NO buildings, NO
   roofs…»). Después la noche, como edición de esa imagen. Si no se sabe qué hay fuera, no se
   hace entorno: la página funciona igual con la maqueta sobre base lisa. En ese caso, recortar la
   de día y la de noche con `tools/recortar-maqueta.js`, guardarlas con transparencia y no poner `marco`.
5. **Encaje e interior original.**
   `node tools/encajar-entorno.js <maqueta-fondo-claro.png> <con-entorno.png> x y w h` da el
   `marco`. Con ese marco se pega la maqueta original encima de la imagen con entorno (silueta
   de la vivienda + `ffmpeg overlay`), de día y de noche.
6. **Imágenes a WebP** en `assets/por-dentro/<slug>/`: foto de entrada de día y de noche a 800 y
   1500 px, maqueta (o entorno) de día y de noche, plano recortado, y por estancia una foto de
   900 px y otra de 1500 px.
7. **JSON de la vivienda.** Copiar el de Torviscas y cambiar: estancias (nombre, texto sin
   metros, fotos, texto alternativo), zona de cada estancia sobre la maqueta (a ojo, sobre un
   lienzo de 622 × 1100) y sobre el plano (en metros, salen del `plano-2d.json`), recorte del
   plano y `marco` si hay entorno. Los nombres, los mismos que en el plano. Si un rótulo tapa a otro,
   `rotulo: [x, y]` (lienzo de la maqueta); si un punto tapa un nombre del plano, `punto: [x, y]` (metros).
8. **Modelo 3D del vuelo.**
   `node tools/plano-a-modelo.js tools/por-dentro/<slug>.plano-2d.json <slug>`. Avisa si el
   ajuste con la maqueta pasa de 12 px.
9. **Generar y comprobar.**
   ```bash
   node tools/build-por-dentro.js && node tools/build-fichas.js
   node tools/build-por-dentro.js --check && node tools/build-fichas.js --check
   bash tools/sellar.sh        # solo si cambia property.js o algo con ?v= en la raíz
   ```
   Mirar capturas a 1440, 768 y 390 px, de día y de noche, y probar el vuelo y las estancias.
10. **Rama y PR.** Fusionar en `main` publica.

## Trampas que ya costaron tiempo

- **Leer los datos de `origin/main`.** Una rama vieja tenía otras cifras de la misma vivienda.
- **La página va en subcarpeta y con `noindex`.** `build-fichas.js` borra todo `vivienda-*.html`
  sin vivienda y `build-seo.js` reescribe el `<head>` de lo que hay en la raíz.
- **La maqueta no guarda las proporciones del plano.** Por eso `plano-a-modelo.js` lleva cada
  línea del plano a donde la maqueta la dibuja; el modelo vale para el vuelo, no para medir.
- **Las zonas «maqueta» se trazan a la altura de la coronación de los muros**, no del suelo. El
  motor baja el modelo una altura de muro para que aterricen las tapas.
- **El generador de imágenes mueve y agranda la vivienda** (un 2-3 %) al añadir el entorno: de
  ahí `encajar-entorno.js`.
- **Higgsfield tiene dos cuentas conectadas.** La de pago es la del servidor `higgsfield-josan`;
  el conector de claude.ai es una «starter» con límite diario. Los identificadores de imagen no
  valen de una cuenta a otra.
- **Un `<img loading="lazy">` dentro de algo oculto** hace que `img.decode()` no termine nunca
  (se cuelgan los guiones de capturas).

## Estado (2-ene-2027)

| Vivienda | Estado |
|---|---|
| `costa-adeje-torviscas` | Hecha, con entorno (jardín y piscina por el lado de la terraza) y recorrido en vídeo: los seis planos de nov-2026 (`~/villas-insta360/2026-11-13-telegram/videos/higgsfield/foto-*.mp4`), recortados un 7 % por el filo de la foto. |
| `las-chafiras-biltmore` | Hecha, sin entorno, recorrido con fotos (su vídeo montado lleva rótulos grabados: no sirve aquí). Maqueta aprobada por Jose y publicada el 1-ene-2027. Contorno del recorte: `[[41,51],[547,51],[552,218],[864,218],[884,1496],[863,1549],[28,1549],[21,1496],[24,1060],[36,600]]`. El lavadero no es pulsable: no hay foto. |
| `los-abrigos-granadilla` | Sin maqueta, con recorrido en vídeo (7 estancias). |
| `casco-adeje-la-paz` | Preparada y SIN publicar (rama `feat/por-dentro-pendientes`). Con las fotos reales (la ficha tiene también las decoradas). |
| `cabo-blanco-arona`, `el-fraile-2hab`, `el-fraile-loft` | Preparadas y SIN publicar (misma rama). Llevan decoración virtual (confirmado por Jose, 2-ene-2027) y la página lo dice. |
