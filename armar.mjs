#!/usr/bin/env node
// armar.mjs: arma el sitio a partir de las carpetas de contenido/. Sin dependencias, solo Node 18+.
//
//   node armar.mjs                      arma todo el sitio
//   node armar.mjs servir               arma, sirve en http://localhost:5178 y rearma al cambiar algo
//   node armar.mjs nuevo mods "Mi mod"  crea contenido/mods/mi-mod/info.md listo para completar
//   node armar.mjs revisar              avisa lo que falta (portadas, estados, archivos pesados)
//   node armar.mjs editar               lo mismo que servir y abre el editor en el navegador
//
// Si ffmpeg está instalado, las imágenes se pasan a webp y los videos pesados se recortan a un avance.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const CONT = path.join(RAIZ, 'contenido');
const SITIO = path.join(RAIZ, 'sitio');
const MANIFIESTO = path.join(RAIZ, '.armado.json');
const CACHE = path.join(RAIZ, '.armado-cache.json');
// Carpetas que el armado nunca toca.
const INTOCABLES = new Set(['contenido', 'sitio', 'stream', 'assets', 'editor', 'herramientas', '.git', 'node_modules']);

const IMG = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const VID = new Set(['.mp4', '.webm', '.mov', '.mkv']);
const AUD = new Set(['.ogg', '.mp3', '.m4a', '.wav', '.flac']);
const CAPAS = ['base', 'rhythm', 'ritmo', 'lead', 'melodia', 'bajo', 'bateria', 'pad', 'voz'];
const ESTADOS = {
  idea: { t: 'idea', orden: 0 },
  haciendo: { t: 'haciendo', orden: 1 },
  pausado: { t: 'pausado', orden: 2 },
  publicado: { t: 'completado', orden: 3 },
};
const VIDEO_MAX_MB = 25;
const MODELO = new Set(['.cpmproject', '.bbmodel']);

let FFMPEG = null;
try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); FFMPEG = 'ffmpeg'; } catch (e) {}

/* ---------- utilidades ---------- */
const leer = (f) => fs.readFileSync(f, 'utf8').replace(/^﻿/, '');
const existe = (f) => fs.existsSync(f);
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/^\d+[-_ ]+/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const sinPrefijo = (s) => s.replace(/^\d+[-_ ]+/, '');
const si = (v) => /^(si|sí|true|1|yes)$/i.test(String(v || '').trim());
const lista = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);

function frontmatter(txt) {
  const m = txt.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  const datos = {};
  if (!m) return { datos, cuerpo: txt.trim() };
  for (const linea of m[1].split(/\r?\n/)) {
    const i = linea.indexOf(':');
    if (i < 1 || linea.trim().startsWith('#')) continue;
    datos[linea.slice(0, i).trim().toLowerCase()] = linea.slice(i + 1).trim();
  }
  return { datos, cuerpo: m[2].trim() };
}

// Idiomas. El sitio sale en inglés (raíz) y en español (es/). Lo escrito en info.md es español;
// el inglés va en las mismas claves con _en (titulo_en, resumen_en…) y el texto largo en info.en.md.
// Si falta el inglés, se usa el español.
let IDIOMA = 'es';
function leerMd(f) {
  const base = existe(f) ? frontmatter(leer(f)) : { datos: {}, cuerpo: '' };
  const datos = {};
  for (const [k, v] of Object.entries(base.datos)) if (!k.endsWith('_en')) datos[k] = v;
  let cuerpo = base.cuerpo;
  if (IDIOMA === 'en') {
    for (const [k, v] of Object.entries(base.datos)) if (k.endsWith('_en') && v) datos[k.slice(0, -3)] = v;
    const fe = f.replace(/\.md$/, '.en.md');
    if (existe(fe)) { const en = frontmatter(leer(fe)); Object.assign(datos, Object.fromEntries(Object.entries(en.datos).filter(([, v]) => v))); if (en.cuerpo) cuerpo = en.cuerpo; }
  }
  return { datos, cuerpo };
}

// Markdown chico: títulos, listas, citas, código, negrita, cursiva, links.
function md(txt = '') {
  const inline = (s) => esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
  const out = [];
  const bloques = txt.replace(/\r/g, '').split(/\n```/);
  bloques.forEach((b, i) => {
    if (i % 2 === 1) { const [, ...cod] = b.split('\n'); out.push(`<pre><code>${esc(cod.join('\n').replace(/```$/, ''))}</code></pre>`); return; }
    for (const p of b.split(/\n\s*\n/)) {
      const t = p.trim(); if (!t) continue;
      if (/^#{1,3} /.test(t)) out.push(`<h3>${inline(t.replace(/^#+ /, ''))}</h3>`);
      else if (/^[-*] /.test(t)) out.push(`<ul>${t.split('\n').map((l) => `<li>${inline(l.replace(/^[-*] /, ''))}</li>`).join('')}</ul>`);
      else if (/^> /.test(t)) out.push(`<blockquote>${inline(t.replace(/^> ?/gm, ''))}</blockquote>`);
      else out.push(`<p>${inline(t).replace(/\n/g, '<br>')}</p>`);
    }
  });
  return out.join('\n');
}

/* ---------- medios ---------- */
let cache = {};
try { cache = JSON.parse(leer(CACHE)); } catch (e) {}
const huella = (f) => { const s = fs.statSync(f); return `${s.size}-${Math.round(s.mtimeMs)}`; };

function medidas(f) {
  const k = 'med:' + f, h = huella(f);
  if (cache[k] && cache[k].h === h) return cache[k].v;
  let v = null;
  try {
    const o = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', f]).toString();
    const j = JSON.parse(o); v = { w: j.streams?.[0]?.width || 0, h: j.streams?.[0]?.height || 0, dur: +(j.format?.duration || 0) };
  } catch (e) { v = { w: 0, h: 0, dur: 0 }; }
  cache[k] = { h, v }; return v;
}

// Copia o convierte un archivo de contenido a media/. Devuelve la ruta pública relativa a la raíz.
function procesar(origen, destinoRel, modo, opciones = {}) {
  const destino = path.join(RAIZ, destinoRel);
  generados.add(destinoRel.replace(/\\/g, '/'));
  const k = 'out:' + destinoRel, h = huella(origen) + JSON.stringify(opciones);
  if (existe(destino) && cache[k] === h) return destinoRel;
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  try {
    if (!FFMPEG || modo === 'copia') fs.copyFileSync(origen, destino);
    else if (modo === 'imagen') execFileSync(FFMPEG, ['-v', 'error', '-y', '-i', origen, '-vf', `scale='min(${opciones.ancho || 1600},iw)':-2${opciones.pixel ? ':flags=neighbor' : ''}`, ...(opciones.pixel ? ['-lossless', '1'] : ['-quality', '82']), destino]);
    else if (modo === 'poster') execFileSync(FFMPEG, ['-v', 'error', '-y', '-ss', String(opciones.ss || 2), '-i', origen, '-frames:v', '1', '-vf', "scale='min(1280,iw)':-2", '-quality', '80', destino]);
    else if (modo === 'video') execFileSync(FFMPEG, ['-v', 'error', '-y', '-i', origen, '-t', String(opciones.t || 40), '-vf', "scale='min(1280,iw)':-2", '-c:v', 'libx264', '-crf', '28', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', destino]);
    cache[k] = h;
  } catch (e) {
    console.warn(`  ! no pude convertir ${path.relative(RAIZ, origen)}, lo copio tal cual`);
    fs.copyFileSync(origen, destino.replace(/\.[^.]+$/, path.extname(origen)));
    return destinoRel.replace(/\.[^.]+$/, path.extname(origen));
  }
  return destinoRel;
}

/* ---------- modelos 3D ---------- */
// Lee un zip sin librerías: el directorio central dice dónde está cada archivo.
function leerZip(buf) {
  let e = buf.length - 22;
  while (e > 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  const n = buf.readUInt16LE(e + 10);
  let p = buf.readUInt32LE(e + 16);
  const out = {};
  for (let i = 0; i < n; i++) {
    const metodo = buf.readUInt16LE(p + 10), tam = buf.readUInt32LE(p + 20), lNom = buf.readUInt16LE(p + 28), lExt = buf.readUInt16LE(p + 30), lCom = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const nombre = buf.toString('utf8', p + 46, p + 46 + lNom);
    const ini = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
    const datos = buf.subarray(ini, ini + tam);
    out[nombre] = metodo === 8 ? zlib.inflateRawSync(datos) : datos;
    p += 46 + lNom + lExt + lCom;
  }
  return out;
}
// CustomPlayerModels (.cpmproject) a lo que necesita el visor: piezas, animaciones y textura.
// Las animaciones guardan solo lo que se aparta del reposo, si no el json pesa de más.
const CAMPOS_ANIM = ['name', 'duration', 'priority', 'loop', 'interpolator', 'order', 'group', 'additive'];
function convertirCpm(origen, destinoRel) {
  const json = destinoRel + '.json', tex = destinoRel + '.png';
  generados.add(json); generados.add(tex);
  const k = 'cpm:' + destinoRel, h = huella(origen);
  if (cache[k] === h && existe(path.join(RAIZ, json))) return { src: json };
  const z = leerZip(fs.readFileSync(origen));
  const conf = JSON.parse(z['config.json'].toString('utf8'));
  const corto = (c, abs) => {
    const o = { storeID: c.storeID, show: c.show, color: c.color };
    for (const [k2, def] of [['pos', 0], ['rotation', 0], ['scale', 1]]) if (c[k2] && (abs || Object.values(c[k2]).some((v) => v !== def))) o[k2] = Object.values(c[k2]);
    return o;
  };
  const anims = Object.keys(z).filter((f) => f.startsWith('animations/') && f.endsWith('.json')).sort().map((f) => {
    const d = JSON.parse(z[f].toString('utf8'));
    const a = { archivo: f.slice(11).split('-')[0] };
    for (const c of CAMPOS_ANIM) if (c in d) a[c] = d[c];
    a.frames = d.frames.map((fr) => ({ components: fr.components.map((c) => corto(c, !d.additive)) }));
    return a;
  });
  fs.mkdirSync(path.dirname(path.join(RAIZ, json)), { recursive: true });
  fs.writeFileSync(path.join(RAIZ, tex), z['skin.png']);
  fs.writeFileSync(path.join(RAIZ, json), JSON.stringify({ elementos: conf.elements, anims, tex: path.basename(tex) }));
  cache[k] = h;
  return { src: json };
}

// Blockbench (.bbmodel) a lo justo para el visor: grupos con su pivote, cubos con sus caras y las texturas.
function convertirBb(origen, destinoRel) {
  const json = destinoRel + '.json';
  generados.add(json);
  const k = 'bb:' + destinoRel, h = huella(origen);
  if (cache[k] === h && existe(path.join(RAIZ, json))) return { src: json };
  const bb = JSON.parse(leer(origen));
  const res = [bb.resolution?.width || 16, bb.resolution?.height || 16];
  const usadas = new Set();
  const cubos = Object.fromEntries((bb.elements || []).filter((e) => !e.type || e.type === 'cube').map((e) => {
    const caras = {};
    for (const [n, f] of Object.entries(e.faces || {})) if (f && f.texture !== null && f.texture !== undefined && f.uv) { caras[n] = { uv: f.uv, rot: f.rotation || 0, tex: f.texture }; usadas.add(f.texture); }
    const box = (e.box_uv ?? bb.meta?.box_uv) && e.uv_offset ? { box: e.uv_offset, ...(e.mirror_uv ? { espejo: 1 } : {}) } : {};
    return [e.uuid, { n: e.name, de: e.from, a: e.to, o: e.origin || [0, 0, 0], r: e.rotation || [0, 0, 0], inf: e.inflate || 0, ver: e.visibility !== false, caras, ...box }];
  }));
  const grupo = (g) => ({ n: g.name, o: g.origin || [0, 0, 0], r: g.rotation || [0, 0, 0], ver: g.visibility !== false,
    cubos: (g.children || []).filter((c) => typeof c === 'string' && cubos[c]).map((c) => cubos[c]),
    hijas: (g.children || []).filter((c) => typeof c === 'object').map(grupo) });
  const raiz = grupo({ name: '', children: bb.outliner || Object.keys(cubos) });
  // Las texturas que ninguna cara usa y se llaman brillo o glow se suman encima como luz.
  const texturas = (bb.textures || []).map((t, i) => ({ src: t.source, w: t.uv_width || t.width || res[0], h: t.uv_height || t.height || res[1],
    brillo: !usadas.has(i) && !usadas.has(t.uuid) && /brillo|glow|emissive/i.test(t.name || '') }));
  // Las caras pueden apuntar a la textura por número o por uuid.
  const idx = Object.fromEntries((bb.textures || []).map((t, i) => [t.uuid, i]));
  const fix = (g) => { g.cubos.forEach((c) => Object.values(c.caras).forEach((f) => { if (typeof f.tex === 'string') f.tex = idx[f.tex] ?? 0; })); g.hijas.forEach(fix); };
  fix(raiz);
  fs.mkdirSync(path.dirname(path.join(RAIZ, json)), { recursive: true });
  fs.writeFileSync(path.join(RAIZ, json), JSON.stringify({ formato: 'bb', res, texturas, raiz }));
  cache[k] = h;
  return { src: json };
}

// Videos de referencia: video: https://youtu.be/ID | título (también video_2, video_3…)
function videosRef(datos) {
  return Object.keys(datos).filter((k) => /^video(_\d+)?$/.test(k)).sort((a, b) => (+(a.split('_')[1] || 1)) - (+(b.split('_')[1] || 1))).map((k) => {
    const [url, titulo] = datos[k].split('|').map((x) => x.trim());
    const m = url.match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/);
    return m ? { id: m[1], url, titulo: titulo || '' } : null;
  }).filter(Boolean);
}

/* ---------- leer contenido ---------- */
function leerSitio() {
  const { datos, cuerpo } = leerMd(path.join(CONT, 'sitio.md'));
  // privado.md no se sube: lo que no tiene que quedar a la vista en el repo (el webhook del chat)
  const privado = existe(path.join(CONT, 'privado.md')) ? leerMd(path.join(CONT, 'privado.md')).datos : {};
  return { ...datos, ...privado, bio: md(cuerpo) };
}

function leerProyecto(sec, dir, carpeta) {
  const { datos, cuerpo } = leerMd(path.join(dir, 'info.md'));
  const s = slug(carpeta);
  const base = `media/${sec.slug}/${s}`;
  const archivos = fs.readdirSync(dir).filter((f) => !f.startsWith('.') && !f.startsWith('_')).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  const imagenes = [], videos = [], sueltos = [];
  let icono = null, modelo = null;
  for (const f of archivos) {
    const ext = path.extname(f).toLowerCase(), nom = path.basename(f, ext), o = path.join(dir, f);
    if (IMG.has(ext)) {
      const m = medidas(o), pixel = m.w > 0 && m.w <= 256;
      const src = procesar(o, `${base}/${slug(nom)}.webp`, ext === '.gif' ? 'copia' : 'imagen', { pixel, ancho: 1600 });
      const img = { src, w: m.w, h: m.h, pixel, nombre: nom };
      if (/^icono$/i.test(nom)) icono = img; else imagenes.push(img);
    } else if (VID.has(ext)) {
      const m = medidas(o), mb = fs.statSync(o).size / 1048576;
      const pesado = mb > VIDEO_MAX_MB || ext !== '.mp4';
      const src = procesar(o, `${base}/${slug(nom)}.mp4`, pesado ? 'video' : 'copia', pesado ? { t: +(datos.avance || 40) } : {});
      const poster = procesar(o, `${base}/${slug(nom)}-poster.webp`, 'poster', { ss: Math.min(3, (m.dur || 4) / 2) });
      videos.push({ src, poster, avance: pesado, nombre: nom });
    } else if (MODELO.has(ext) && !modelo) {
      modelo = ext === '.bbmodel' ? convertirBb(o, `${base}/${slug(nom)}`) : convertirCpm(o, `${base}/${slug(nom)}`);
    } else if (f.toLowerCase().endsWith('.piezas.json') && !modelo) {
      // Exportado de los generadores de los mods (herramientas/piezas_a_visor.py): ya viene listo.
      modelo = { src: procesar(o, `${base}/modelo.json`, 'copia') };
    } else if (AUD.has(ext)) {
      sueltos.push({ src: procesar(o, `${base}/${f.replace(/\s+/g, '-')}`, 'copia'), nombre: nom });
    }
  }
  // Audios: los que terminan en _base, _rhythm, _lead… son capas de un mismo tema.
  const temas = new Map();
  for (const a of sueltos) {
    const m = a.nombre.match(new RegExp(`^(.*)[_-](${CAPAS.join('|')})$`, 'i'));
    const clave = m ? m[1] : a.nombre;
    if (!temas.has(clave)) {
      // En info.md: tema_lobby: Lobby | 61  (título y bpm opcional)
      const [tt, bpm] = String(datos['tema_' + slug(clave).replace(/-/g, '_')] || '').split('|').map((x) => x.trim());
      temas.set(clave, { titulo: tt || clave.replace(/[_-]+/g, ' '), bpm: bpm || '', capas: [] });
    }
    temas.get(clave).capas.push({ src: a.src, capa: m ? m[2].toLowerCase() : 'mezcla' });
  }
  const orden = (c) => { const i = CAPAS.indexOf(c); return i < 0 ? 99 : i; };
  for (const t of temas.values()) t.capas.sort((a, b) => orden(a.capa) - orden(b.capa));
  // El orden de los temas sigue el de las líneas tema_ en info.md.
  const ordenTemas = Object.keys(datos).filter((k) => k.startsWith('tema_')).map((k) => k.slice(5));
  const listaTemas = [...temas.entries()].sort(([a], [b]) => {
    const ia = ordenTemas.indexOf(slug(a).replace(/-/g, '_')), ib = ordenTemas.indexOf(slug(b).replace(/-/g, '_'));
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  }).map(([, t]) => t);
  // Un video llamado loop.mp4 es el que se mueve en tarjetas y portada; el resto va al visor.
  const loop = videos.find((v) => v.nombre.toLowerCase() === 'loop') || null;
  const videosVisor = videos.filter((v) => v !== loop);

  const portadaNom = datos.portada ? path.basename(datos.portada, path.extname(datos.portada)) : null;
  const portada = (portadaNom && [...imagenes, icono].find((i) => i && i.nombre === portadaNom)) || imagenes[0] || (videos[0] && { src: videos[0].poster }) || icono || null;
  const primerParrafo = (cuerpo.split(/\n\s*\n/)[0] || '').replace(/[#*`>\[\]]/g, '').replace(/\(([^)]+)\)/g, '').trim();
  const estado = (datos.estado || '').toLowerCase();
  const links = {};
  for (const k of ['github', 'modrinth', 'curseforge', 'youtube', 'descarga', 'web', 'wiki', 'soundcloud']) if (datos[k]) links[k] = datos[k];
  const extra = {};
  for (const k of ['loader', 'minecraft', 'version', 'licencia', 'tecnologia', 'bpm', 'cliente', 'evento', 'rol']) if (datos[k]) extra[k] = datos[k];
  return {
    seccion: sec.slug, slug: s, carpeta,
    titulo: datos.titulo || sinPrefijo(carpeta).replace(/[-_]+/g, ' '),
    resumen: datos.resumen || primerParrafo,
    cuerpo: md(cuerpo),
    estado: ESTADOS[estado] ? estado : '',
    fecha: datos.fecha || '', etiquetas: lista(datos.etiquetas),
    destacado: si(datos.destacado), oculto: si(datos.oculto), orden: datos.orden ? +datos.orden : 50,
    datos: extra, links, refs: videosRef(datos), modelo, imagenes, videos: videosVisor.length ? videosVisor : videos, loop, temas: listaTemas, icono, portada,
    url: `${sec.slug}/${s}/`,
  };
}

let colaboradores = [];
function leerSecciones() {
  colaboradores = [];
  if (!existe(CONT)) { console.error('No existe la carpeta contenido/.'); process.exit(1); }
  const secs = [];
  for (const carpeta of fs.readdirSync(CONT)) {
    const dir = path.join(CONT, carpeta);
    if (!fs.statSync(dir).isDirectory() || carpeta.startsWith('_') || carpeta.startsWith('.')) continue;
    const { datos, cuerpo } = leerMd(path.join(dir, '_seccion.md'));
    const sec = {
      slug: slug(carpeta), carpeta,
      titulo: datos.titulo || sinPrefijo(carpeta), descripcion: datos.descripcion || '',
      vista: datos.vista || 'grilla', tipo: datos.tipo || '', encuadre: datos.encuadre || '', orden: +(datos.orden || 50), intro: md(cuerpo), oculto: si(datos.oculto),
    };
    sec.proyectos = fs.readdirSync(dir)
      .filter((p) => fs.statSync(path.join(dir, p)).isDirectory() && !p.startsWith('_') && !p.startsWith('.'))
      .map((p) => leerProyecto(sec, path.join(dir, p), p))
      .filter((p) => !p.oculto)
      .sort((a, b) => (a.orden - b.orden) || (b.fecha || '').localeCompare(a.fecha || '') || a.titulo.localeCompare(b.titulo, 'es'));
    if (sec.tipo === 'enlaces') colaboradores.push(...sec.proyectos.map((p) => ({ titulo: p.titulo, link: p.links.web || Object.values(p.links)[0] || '' })));
    // Una sección de enlaces no se muestra hasta que tenga algo con link.
    if (!sec.oculto && !(sec.tipo === 'enlaces' && !sec.proyectos.some((p) => Object.keys(p.links).length))) secs.push(sec);
  }
  return secs.sort((a, b) => a.orden - b.orden || a.titulo.localeCompare(b.titulo, 'es'));
}

/* ---------- plantillas ---------- */
let generados = new Set();
function pathToUrl(p) { return 'file:///' + p.replace(/\\/g, '/'); }

function escribir(rel, html) {
  const f = path.join(RAIZ, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, html);
  generados.add(rel.replace(/\\/g, '/'));
}

function copiarRecursos() {
  for (const f of fs.readdirSync(SITIO)) {
    if (f.endsWith('.mjs')) continue;
    const o = path.join(SITIO, f);
    if (fs.statSync(o).isFile()) { fs.mkdirSync(path.join(RAIZ, 'recursos'), { recursive: true }); fs.copyFileSync(o, path.join(RAIZ, 'recursos', f)); generados.add('recursos/' + f); }
  }
}

function limpiarViejos() {
  let viejos = [];
  try { viejos = JSON.parse(leer(MANIFIESTO)); } catch (e) {}
  for (const rel of viejos) {
    if (generados.has(rel) || INTOCABLES.has(rel.split('/')[0])) continue;
    const f = path.join(RAIZ, rel);
    if (existe(f)) { fs.unlinkSync(f); let d = path.dirname(f); while (d !== RAIZ && existe(d) && !fs.readdirSync(d).length) { fs.rmdirSync(d); d = path.dirname(d); } }
  }
  fs.writeFileSync(MANIFIESTO, JSON.stringify([...generados].sort(), null, '\t'));
  fs.writeFileSync(CACHE, JSON.stringify(cache));
}

let armados = 0, ultimoError = '';
async function armar() {
  const t0 = Date.now();
  generados = new Set();
  // Se importa en cada armado para que `servir` tome los cambios de las plantillas sin reiniciar.
  const { paginas } = await import(pathToUrl(path.join(SITIO, 'plantillas.mjs')) + '?t=' + Date.now());
  let secciones = [], todos = [];
  for (const idioma of ['en', 'es']) {
    IDIOMA = idioma;
    const dir = idioma === 'en' ? '' : 'es/';
    const sitio = leerSitio();
    secciones = leerSecciones();
    // Las secciones de enlaces (afiliados) llevan afuera: no cuentan como trabajos propios.
    todos = secciones.filter((s) => s.tipo !== 'enlaces').flatMap((s) => s.proyectos);
    const ctx = { sitio, secciones, todos, estados: ESTADOS, colaboradores };
    for (const { ruta, html } of paginas(ctx, idioma)) {
      // Las páginas en español viven un nivel más adentro: lo compartido (media, assets, recursos) queda en la raíz.
      escribir(dir + ruta, dir ? html.replace(/((?:src|href|poster|data-src|data-poster|data-modelo)=")((?:\.\.\/)*)(media\/|assets\/|recursos\/|site\.webmanifest)/g, '$1$2../$3').replace(/("src":")((?:\.\.\/)*)(media\/)/g, '$1$2../$3') : html);
    }
    // Índice para la consola y el buscador.
    escribir(dir + 'indice.json', JSON.stringify({
      secciones: secciones.map((s) => ({ slug: s.slug, titulo: s.titulo })),
      trabajos: todos.map((p) => ({ t: p.titulo, s: p.seccion, u: p.url, e: p.estado, r: p.resumen.slice(0, 140), k: [...p.etiquetas, ...Object.values(p.datos)].join(' ') })),
    }));
  }
  IDIOMA = 'es';
  copiarRecursos();
  limpiarViejos();
  armados++; ultimoError = '';
  console.log(`Listo: ${secciones.length} secciones, ${todos.length} trabajos, ${generados.size} archivos en ${((Date.now() - t0) / 1000).toFixed(1)} s${FFMPEG ? '' : ' (sin ffmpeg: imágenes copiadas sin convertir)'}.`);
}

/* ---------- comandos ---------- */
function nuevo(seccion, titulo) {
  if (!seccion || !titulo) { console.log('Uso: node armar.mjs nuevo <sección> "Título"'); return; }
  const dirSec = fs.readdirSync(CONT).find((c) => slug(c) === slug(seccion)) || slug(seccion);
  const dir = path.join(CONT, dirSec, slug(titulo));
  if (existe(dir)) { console.log('Ya existe:', path.relative(RAIZ, dir)); return path.relative(CONT, dir).replace(/\\/g, '/'); }
  fs.mkdirSync(dir, { recursive: true });
  const hoy = new Date().toISOString().slice(0, 7);
  fs.writeFileSync(path.join(dir, 'info.md'), `---\ntitulo: ${titulo}\nestado: haciendo\nfecha: ${hoy}\netiquetas:\nresumen:\n---\nContá acá qué es, qué hace y qué se rompió en el camino.\n`);
  console.log(`Creado ${path.relative(RAIZ, dir)}. Soltá ahí las imágenes, videos o audios y completá info.md.`);
  return path.relative(CONT, dir).replace(/\\/g, '/');
}

function revisar() {
  const secs = leerSecciones();
  let n = 0;
  for (const s of secs) for (const p of s.proyectos) {
    const avisos = [];
    if (s.tipo === 'enlaces') { if (!p.links.web && !Object.keys(p.links).length) { n++; console.log(`- ${s.carpeta}/${p.carpeta}: falta el link (web: https://…)`); } continue; }
    if (!p.portada) avisos.push('sin imagen ni ícono');
    if (!p.estado) avisos.push('sin estado (idea, haciendo, pausado, publicado)');
    if (!p.resumen) avisos.push('sin resumen');
    if (avisos.length) { n++; console.log(`- ${s.carpeta}/${p.carpeta}: ${avisos.join(', ')}`); }
  }
  console.log(n ? `${n} trabajos para completar.` : 'Todo completo.');
}

async function servir() {
  // El editor solo existe mientras corre esto, en esta compu: no se arma ni se sube.
  const { atender } = await import(pathToUrl(path.join(RAIZ, 'editor', 'api.mjs')));
  const api = atender({ CONT, RAIZ, frontmatter, leer, slug, nuevo, estado: () => ({ armados, ultimoError }) });
  const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.gif': 'image/gif', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon' };
  http.createServer(async (req, res) => {
    if (await api(req, res)) return;
    let rel = decodeURIComponent(req.url.split('?')[0]);
    let f = path.join(RAIZ, rel);
    if (!f.startsWith(RAIZ)) { res.writeHead(403).end(); return; }
    if (existe(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    // la 404 apunta a /Portafolio/ (así la sirve GitHub Pages); acá el sitio está en la raíz
    if (!existe(f)) { res.writeHead(404, { 'Content-Type': TIPOS['.html'] }); res.end(leer(path.join(RAIZ, '404.html')).replace(/"\/Portafolio\//g, '"/')); return; }
    const st = fs.statSync(f), tipo = TIPOS[path.extname(f)] || 'application/octet-stream';
    const rango = req.headers.range && /bytes=(\d+)-(\d*)/.exec(req.headers.range);
    if (rango) {
      const ini = +rango[1], fin = rango[2] ? +rango[2] : st.size - 1;
      res.writeHead(206, { 'Content-Type': tipo, 'Content-Range': `bytes ${ini}-${fin}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': fin - ini + 1 });
      fs.createReadStream(f, { start: ini, end: fin }).pipe(res);
    } else { res.setHeader('Content-Type', tipo); fs.createReadStream(f).pipe(res); }
  }).listen(5178, '127.0.0.1', () => console.log('Sirviendo en http://localhost:5178 y el editor en http://localhost:5178/_editor/ (Ctrl+C para cortar). Rearmo solo cuando cambia contenido/ o sitio/.'));
  let t;
  const rearmar = () => { clearTimeout(t); t = setTimeout(() => armar().catch((e) => { ultimoError = String(e.message || e); console.error(e); }), 400); };
  for (const d of [CONT, SITIO]) fs.watch(d, { recursive: true }, rearmar);
}

const [, , cmd, ...args] = process.argv;
if (cmd === 'nuevo') nuevo(args[0], args.slice(1).join(' '));
else if (cmd === 'revisar') revisar();
else if (cmd === 'editar') { await armar(); await servir(); try { execFileSync('cmd', ['/c', 'start', '', 'http://localhost:5178/_editor/']); } catch (e) {} }
else { await armar(); if (cmd === 'servir') await servir(); }
