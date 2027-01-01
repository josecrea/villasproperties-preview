#!/usr/bin/env node
/* recortar-maqueta.js — Deja transparente lo que hay fuera de la vivienda en una maqueta SIN entorno.
 * Así el fondo es siempre el de la página, de día y de noche. Necesita ffmpeg.
 *   node tools/recortar-maqueta.js <entrada.png> <salida.png> '<contorno JSON>'
 * contorno: esquinas exteriores [[x,y],…] leídas sobre la imagen reducida a 900 px de ancho, 1 px hacia dentro.
 * Vale el mismo para el día y la noche (son ediciones alineadas). El de cada vivienda está en tools/por-dentro/LEEME.md. */
'use strict';
const {execFileSync:x}=require('child_process');const W=1520,H=2688;const [,,a,b,contorno]=process.argv;
if(!contorno){console.error("uso: node tools/recortar-maqueta.js <entrada.png> <salida.png> '<contorno JSON>'");process.exit(2)}
const px=x('ffmpeg',['-v','error','-i',a,'-f','rawvideo','-pix_fmt','rgba','-'],{maxBuffer:1<<28});
const k=1520/900; // contorno leído sobre la imagen a 900 px de ancho, 1 px hacia dentro
const P=JSON.parse(contorno).map(([u,v])=>[u*k,v*k]);
const Q=P;
const dentro=(u,v)=>{let c=false;for(let i=0,j=Q.length-1;i<Q.length;j=i++){const [x1,y1]=Q[i],[x2,y2]=Q[j];if((y1>v)!==(y2>v)&&u<(x2-x1)*(v-y1)/(y2-y1)+x1)c=!c}return c};
for(let y=0;y<H;y++)for(let X=0;X<W;X++){let n=0;for(const dx of[.25,.75])for(const dy of[.25,.75])n+=dentro(X+dx,y+dy);px[(y*W+X)*4+3]=Math.round(n*63.75)}
x('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',`${W}x${H}`,'-i','-','-frames:v','1',b],{input:px,maxBuffer:1<<28});
