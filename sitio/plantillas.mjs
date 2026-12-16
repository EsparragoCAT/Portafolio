// Plantillas del sitio. Cada función devuelve HTML; armar.mjs las llama con lo que leyó de contenido/.
// Idioma: el sitio se arma dos veces. Inglés en la raíz (el principal) y español en es/.
let L = 'es';
const EN = {
  Descargar: 'Download', Sitio: 'Website', versión: 'version', licencia: 'license', 'hecho con': 'made with', para: 'for', evento: 'event', 'mi rol': 'my role',
  haciendo: 'in progress', idea: 'idea', pausado: 'paused', publicado: 'completed', completado: 'completed',
  Inicio: 'Home', 'Progreso': 'Progress', 'Escríbeme': 'Get in touch', Reproductor: 'Player', Contactos: 'Contacts', Respuestas: 'Replies', 'Empezar de nuevo': 'Start over', 'escribiendo…': 'typing…', 'Sonidos del sistema': 'System sounds', Contacto: 'Contact', 'Saltar al contenido': 'Skip to content', 'CAT, inicio': 'CAT, home', Secciones: 'Sections', 'Modo de pantalla': 'Screen mode',
  'help, cd mods o buscá algo': 'help, cd mods or search something', Escuchar: 'Play', 'Otro tema': 'Next track', Música: 'Music',
  Filtrar: 'Filter', todo: 'all', 'Vacío por ahora.': 'Nothing here yet.', nombre: 'name', estado: 'status', 'qué hace': 'what it does',
  'Tripulación · nave CAT-01': 'Crew · ship CAT-01', rol: 'role', equipo: 'team', Escribime: 'Get in touch', 'Ver trabajos': 'See my work',
  Destacados: 'Featured', 'ver el tablero': 'see the board', 'Música de mis juegos': 'Music from my games', 'Últimos en GitHub': 'Latest on GitHub', 'ver perfil': 'view profile', 'cargando…': 'loading…',
  'Qué hago': 'What I do', '¿Tenés una idea?': 'Got an idea?', 'Mods, eventos, modelos o música. Contame y te contesto.': "Mods, events, models or music. Tell me about it and I'll get back to you.", 'Abrir el chat': 'Open the chat',
  'música de esta sección': 'Music from this section', 'arrastrá para girar': 'drag to rotate', fecha: 'date', pose: 'pose', gestos: 'gestures', cara: 'face',
  'Usado en': 'Used in', 'Ver en YouTube': 'Watch on YouTube', temas: 'Tracks', 'Otros trabajos': 'More work', nada: 'nothing', 'Sin estado': 'No status',
   'en línea': 'online', 'Cuatro preguntas y el mensaje me llega directamente.': 'Four questions and it reaches me directly.', 'Tu respuesta': 'Your answer',
  'escribe y pulsa enter': 'type and press enter', Enviar: 'Send', 'También estoy en': 'Also on', 'Escribile a Esparrago': 'Write to Esparrago',
  'No está acá': "It's not here", 'abrir página': 'open page', objeto: 'object', objetos: 'objects', 'Encender la pantalla': 'Turn the screen on', 'Tocá para encender': 'Click to power on', Terminal: 'Terminal', Apagar: 'Shut down', 'Apagar o encender la pantalla': 'Turn the screen off or on',
  'Error del sistema': 'System error', 'CAT-OS no encontró esta página. Puede que se haya mudado o que nunca haya existido.': "CAT-OS couldn't find this page. It may have moved, or it never existed.", Aceptar: 'OK', 'Trabajé con': 'Worked with', Ficha: 'Crew file', 'en curso': 'in progress', completados: 'completed', trabajos: 'works', Escritorio: 'Desktop',
  'Cargando A CAT Signature': 'Loading A CAT Signature', 'tocá cualquier tecla para saltar': 'press any key to skip', memoria: 'memory', alias: 'alias', 'Esa página no existe o se mudó.': "That page doesn't exist or it moved.", 'Volver al inicio': 'Back home', 'No encontrado': 'Not found', Chat: 'Chat', Idioma: 'Language',
};
const t = (s) => (L === 'en' && EN[s] !== undefined ? EN[s] : s);
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const NOMBRE_LINK = { github: 'GitHub', modrinth: 'Modrinth', curseforge: 'CurseForge', youtube: 'YouTube', descarga: 'Descargar', web: 'Sitio', wiki: 'Wiki', soundcloud: 'SoundCloud' };
const nomLink = (k) => t(NOMBRE_LINK[k] || k);
const NOMBRE_DATO = { loader: 'loader', minecraft: 'minecraft', version: 'versión', licencia: 'licencia', tecnologia: 'hecho con', bpm: 'bpm', cliente: 'para', evento: 'evento', rol: 'mi rol' };
const ORDEN_ESTADOS = ['haciendo', 'idea', 'pausado', 'publicado'];
const REDES = ['youtube', 'soundcloud', 'github', 'discord', 'twitch'];

// Barra de título de cada ventana de CAT-OS: número, título, datos y los tres botones (decorativos).
let numVentana = 0;
const barra = (titulo, extra = '', codigo = '', num = false) => `<div class="barra">${num ? `<span class="nro" aria-hidden="true">${String(++numVentana).padStart(2, '0')}</span>` : ''}<span class="barra-t">${titulo}</span><span class="barra-d">${extra}${codigo ? `<span class="cod" aria-hidden="true">${codigo}</span>` : ''}</span><span class="vbtn" aria-hidden="true"><i></i><i></i><i></i></span></div>`;
const rotulo = (e) => t(e === 'publicado' ? 'completado' : e);
const estadoChip = (e) => (e ? `<span class="estado e-${e}">${rotulo(e)}</span>` : '');
const eq = '<span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';
const lineaDatos = (p) => [p.datos.loader, p.datos.minecraft, p.datos.version && 'v' + p.datos.version].filter(Boolean).join(' · ');

function media(p, pre) {
  if (p.loop) return `<video data-auto muted loop playsinline preload="none" poster="${pre}${p.loop.poster}" src="${pre}${p.loop.src}" aria-label="${esc(p.titulo)}"></video>`;
  const img = p.portada;
  if (!img) return `<span class="gato" aria-hidden="true"></span>`;
  return `<img src="${pre}${img.src}" alt="${esc(p.titulo)}" loading="lazy" class="${img.pixel ? 'px' : ''}"${img.w ? ` width="${img.w}" height="${img.h}"` : ''}>`;
}
const iconoDe = (p, pre) => (p.icono ? `<img class="px" src="${pre}${p.icono.src}" alt="" loading="lazy">` : p.portada ? `<img src="${pre}${p.portada.src}" alt="" loading="lazy" class="${p.portada.pixel ? 'px' : ''}">` : '<span class="gato" aria-hidden="true"></span>');

/* ---------- arranque tipo BIOS (una vez por visita) ---------- */
function arranque(ctx) {
  const { todos, secciones } = ctx;
  const linea = (k, v) => `${k} `.padEnd(30, '.') + ` ${v}`;
  return [
    'CAT-OS BIOS v3.0   (C) Code, Art & Technology',
    '',
    linea('CPU  ORION-01', 'OK'),
    linea(t('memoria').toUpperCase() + '  640K', 'OK'),
    ...secciones.filter((s) => s.tipo !== 'enlaces').map((s) => linea(s.titulo.toUpperCase(), String(s.proyectos.length).padStart(2, '0') + ' OK')),
    '',
    t('Cargando A CAT Signature') + '...',
  ].join('\n');
}

/* ---------- marco común ---------- */
function layout(ctx, { ruta, titulo, desc, cuerpo, actual = '', temas = null, scripts = [] }) {
  const { sitio, secciones } = ctx;
  const pre = '../'.repeat(ruta.split('/').length - 1);
  const nav = [['', t('Inicio')], ...secciones.map((s) => [s.slug + '/', s.titulo || s.slug]), ['progreso/', t('Progreso')], ['contacto/', t('Contacto')]]
    .map(([u, t]) => `<a href="${pre}${u}"${(u === '' ? actual === 'inicio' : u === actual + '/' || (u === 'progreso/' && actual === 'en qué ando')) ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  const nombre = sitio.nombre || 'Esparrago';
  const titTab = titulo ? `${titulo} · ${nombre}` : `${nombre} · A CAT Signature`;
  const base = (sitio.url || '').replace(/\/$/, '');
  // el mismo lugar en el otro idioma
  const aca = ruta.replace(/index\.html$/, '');
  const otro = L === 'en' ? `${pre}es/${aca}` : `${pre}../${aca}`;
  const urlIdioma = (l) => base + '/' + (l === 'es' ? 'es/' : '') + aca;
  return `<!DOCTYPE html>
<html lang="${L}" class="crt-${sitio.crt || 'full'}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(titTab)}</title>
<meta name="description" content="${esc(desc || sitio.titular || '')}">
<meta name="theme-color" content="#070B07">
<meta property="og:title" content="${esc(titTab)}">
<meta property="og:description" content="${esc(desc || sitio.titular || '')}">
<meta property="og:type" content="website">
<meta property="og:url" content="${esc(urlIdioma(L))}">
<link rel="alternate" hreflang="en" href="${esc(urlIdioma('en'))}"><link rel="alternate" hreflang="es" href="${esc(urlIdioma('es'))}"><link rel="alternate" hreflang="x-default" href="${esc(urlIdioma('en'))}">
<meta property="og:image" content="${esc(base)}/assets/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${pre}assets/img/favicon.ico" sizes="48x48">
<link rel="icon" href="${pre}assets/img/favicon-64.png" type="image/png" sizes="64x64">
<link rel="apple-touch-icon" href="${pre}assets/img/apple-touch-icon.png">
<link rel="manifest" href="${pre}site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@700;900&family=Space+Grotesk:wght@400;500;600&family=VT323&family=JetBrains+Mono:wght@500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${pre}recursos/estilos.css">
<script>document.documentElement.classList.add('js');try{var m=localStorage.getItem('crt');if(m)document.documentElement.className=document.documentElement.className.replace(/crt-\\w+/,'crt-'+m);var quieto=matchMedia('(prefers-reduced-motion: reduce)').matches;if(!sessionStorage.getItem('encendido')&&!quieto)document.documentElement.classList.add('encender');if(matchMedia('(min-width: 1024px) and (min-height: 560px)').matches){document.documentElement.classList.add('pc');if(!quieto&&!/crt-off/.test(document.documentElement.className))document.documentElement.classList.add('lente-on')}}catch(e){}</script>
</head>
<body data-raiz="${pre}">
<svg id="barril-svg" aria-hidden="true" width="0" height="0" style="position:absolute"><filter id="barril" x="0" y="0" width="1" height="1" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage preserveAspectRatio="none" result="mapa"/><feDisplacementMap in="SourceGraphic" in2="mapa" xChannelSelector="R" yChannelSelector="G" result="doblada"/><feImage preserveAspectRatio="none" result="borde"/><feComposite in="doblada" in2="borde" operator="in"/></filter></svg>
<script>/* Curva de barril de RetroCAT (curvatura 0.5), a resolución de pantalla para que el borde no quede en
   escalones. Además arma una máscara con el borde suavizado (1,5 px) para el corte contra el negro.
   Los dos mapas se guardan por tamaño de pantalla, así cambiar de página no los vuelve a calcular. */
window.catMapa=function(W,H){
  var fi=document.querySelectorAll('#barril feImage'),fd=document.querySelector('#barril feDisplacementMap'),clave='catMapa2:'+W+'x'+H,g;
  try{g=JSON.parse(sessionStorage.getItem(clave)||'null')}catch(e){}
  if(!g){
    var K=.25,mw=Math.min(W,1920),mh=Math.round(H*mw/W),n=mw*mh,d=new Float32Array(n*2),a=new Float32Array(n),S=0,i,j,k,u,v,cx,cy,f,su,sv;
    for(j=0;j<mh;j++)for(i=0;i<mw;i++){u=(i+.5)/mw;v=(j+.5)/mh;cx=u-.5;cy=v-.5;f=(1+K*(cx*cx+cy*cy))*(1-.23*K);su=cx*f+.5;sv=cy*f+.5;k=j*mw+i;
      d[k*2]=(su-u)*W;d[k*2+1]=(sv-v)*H;S=Math.max(S,Math.abs(d[k*2]),Math.abs(d[k*2+1]));
      a[k]=Math.max(0,Math.min(1,Math.min(su*W,(1-su)*W,sv*H,(1-sv)*H)/1.5))}
    S=S*2+2;
    var c=document.createElement('canvas');c.width=mw;c.height=mh;var x=c.getContext('2d'),im=x.createImageData(mw,mh),b=x.createImageData(mw,mh);
    for(k=0;k<n;k++){im.data[k*4]=Math.round((.5+d[k*2]/S)*255);im.data[k*4+1]=Math.round((.5+d[k*2+1]/S)*255);im.data[k*4+3]=255;b.data[k*4+3]=Math.round(a[k]*255)}
    x.putImageData(im,0,0);var m1=c.toDataURL();x.clearRect(0,0,mw,mh);x.putImageData(b,0,0);var m2=c.toDataURL();
    g={m:m1,b:m2,s:S.toFixed(2)};
    try{Object.keys(sessionStorage).forEach(function(k){if(k.indexOf('catMapa')===0)sessionStorage.removeItem(k)});sessionStorage.setItem(clave,JSON.stringify(g))}catch(e){}
  }
  for(var q=0;q<2;q++){fi[q].setAttribute('href',q?g.b:g.m);fi[q].setAttribute('x',0);fi[q].setAttribute('y',0);fi[q].setAttribute('width',W);fi[q].setAttribute('height',H)}
  fd.setAttribute('scale',g.s);window.catMapaMedida=W+'x'+H;
  /* hasta que el navegador decodifica los mapas, el filtro corre la imagen: la pantalla espera en negro */
  var r=document.documentElement;r.classList.add('lente-cargando');
  var listo=function(){r.classList.remove('lente-cargando')};
  Promise.all([g.m,g.b].map(function(src){var im=new Image();im.src=src;return im.decode?im.decode().catch(function(){}):Promise.resolve()})).then(function(){requestAnimationFrame(function(){requestAnimationFrame(listo)})});
  setTimeout(listo,600)};
if(document.documentElement.classList.contains('lente-on'))try{catMapa(innerWidth,innerHeight)}catch(e){}</script>
<a class="saltar" href="#main">${t('Saltar al contenido')}</a>
<div class="tubo">
  <header class="menu">
    <div class="inicio-cat">
      <a class="marca" href="${pre}" aria-label="${t('CAT, inicio')}" aria-controls="menu-cat"><span class="gato" aria-hidden="true"></span>CAT-OS</a>
      <div class="menu-cat" id="menu-cat" hidden>
        <p class="menu-cat-lado" aria-hidden="true">CAT-OS <b>v3</b></p>
        <ul>
          <li><a href="${pre}">${t('Inicio')}</a></li>
          ${ctx.secciones.map((s) => `<li><a href="${pre}${s.slug}/">${esc(s.titulo)}</a></li>`).join('')}
          <li><a href="${pre}progreso/">${t('Progreso')}</a></li>
          <li><a href="${pre}contacto/">${t('Contacto')}</a></li>
          <li class="sep"><button type="button" data-cat="terminal">${t('Terminal')}</button></li>
          <li><button type="button" data-cat="apagar">${t('Apagar')}…</button></li>
        </ul>
      </div>
    </div>
    <nav aria-label="${t('Secciones')}">${nav}</nav>
    <div class="ajustes"><span class="reloj" data-reloj aria-hidden="true"></span><button class="power" type="button" aria-label="${t('Apagar o encender la pantalla')}"><span class="led"></span></button><button class="sonido" type="button" aria-pressed="true" aria-label="${t('Sonidos del sistema')}">SND</button><a class="idioma" href="${otro}" hreflang="${L === 'en' ? 'es' : 'en'}" lang="${L === 'en' ? 'es' : 'en'}" aria-label="${L === 'en' ? 'Ver en español' : 'View in English'}"><span aria-current="true">${L.toUpperCase()}</span>${L === 'en' ? 'ES' : 'EN'}</a><div class="selector" role="radiogroup" aria-label="${t('Modo de pantalla')}"></div></div>
  </header>
  <main id="main" tabindex="-1">
${cuerpo}
  </main>
  <footer class="pie">
    <p class="firma"><span class="gato" aria-hidden="true"></span>A <span class="v">CAT</span> Signature</p>
    <p class="chico">Code, Art &amp; Technology</p>
  </footer>
  <form class="consola" id="consola" autocomplete="off">
  <label for="cli">esparrago@cat:~$</label>
  <input id="cli" placeholder="${t('help, cd mods o buscá algo')}" aria-describedby="cli-resp" enterkeyhint="go">
  <span class="resp" id="cli-resp" aria-live="polite"></span>
  </form>
</div>
<div class="protector" aria-hidden="true"><span class="px"><span class="py"><span class="gato"></span></span></span></div>
<div class="arranque" aria-hidden="true">
  <div class="bios"><pre>${esc(arranque(ctx))}</pre><p>${t('tocá cualquier tecla para saltar')}</p></div>
  <div class="logo-boot"><span class="gato"></span><b>CAT<span class="v">-OS</span></b><i class="carga"><span></span><span></span><span></span></i><small>A CAT Signature</small></div>
</div>
<button class="prender" type="button" aria-label="${t('Encender la pantalla')}"><span>${t('Tocá para encender')}</span></button>
<div id="crt-capa" aria-hidden="true"></div>
<div class="vidrio" aria-hidden="true"></div>
${temas && temas.length ? `<script type="application/json" id="temas">${JSON.stringify(temas.map((t) => ({ ...t, capas: t.capas.map((c) => ({ ...c, src: pre + c.src })) })))}</script>` : ''}
<script src="${pre}recursos/sitio.js" defer></script>${scripts.map((f) => `\n<script src="${pre}recursos/${f}" defer></script>`).join('')}
</body>
</html>
`;
}

/* ---------- piezas ---------- */
const temasDe = (ps) => ps.flatMap((p) => p.temas.map((t) => ({ ...t, proyecto: p.titulo, bpm: t.bpm || p.datos.bpm || '' })));

function reproductor(titulo = t('Música'), num = false) {
  return `<section class="ventana rep rv" data-rep>
  ${barra(titulo, eq, '', num)}
  <div class="cuerpo">
    <div class="ahora"><span class="num" data-rep-bpm>--</span><span class="rep-t" data-rep-titulo>—</span><span class="chico" data-rep-meta></span></div>
    <div class="capas" data-rep-capas></div>
    <div class="botones"><button class="btn pri" type="button" data-rep-play aria-pressed="false">${t('Escuchar')}</button><button class="btn" type="button" data-rep-sig>${t('Otro tema')}</button></div>
  </div>
</section>`;
}

const tarjeta = (p, pre) => `<a class="card rv" href="${pre}${p.url}" data-estado="${p.estado}" data-tags="${esc(p.etiquetas.join('|'))}">
  <span class="m">${media(p, pre)}</span>
  <span class="t"><b>${esc(p.titulo)}</b>${estadoChip(p.estado)}</span>
  ${p.resumen ? `<span class="r">${esc(p.resumen)}</span>` : ''}
</a>`;

// Afiliados: la tarjeta abre el sitio de la otra persona.
const linkDe = (p) => p.links.web || Object.values(p.links)[0] || '';
const dominio = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
const tarjetaEnlace = (p, pre) => `<a class="card enlace rv" href="${esc(linkDe(p))}" target="_blank" rel="noopener" data-estado="" data-tags="${esc(p.etiquetas.join('|'))}">
  <span class="m">${media(p, pre)}</span>
  <span class="t"><b>${esc(p.titulo)}</b><span class="chico">${esc(dominio(linkDe(p)))} ↗</span></span>
  ${p.resumen ? `<span class="r">${esc(p.resumen)}</span>` : ''}
</a>`;

// Filas compactas: nombre, dato y estado. Sirve para "en qué ando" y para el tablero.
const filas = (ps, pre, { icono = true, seccion = false } = {}) => `<ul class="filas">${ps.map((p) => `<li class="rv"><a href="${pre}${p.url}">${icono ? `<span class="ic">${iconoDe(p, pre)}</span>` : ''}<b>${esc(p.titulo)}</b><span class="chico">${esc([seccion && p.seccion, lineaDatos(p)].filter(Boolean).join(' · '))}</span></a></li>`).join('')}</ul>`;

function filtros(proyectos) {
  const estados = ORDEN_ESTADOS.filter((e) => proyectos.some((p) => p.estado === e));
  const tags = [...new Set(proyectos.flatMap((p) => p.etiquetas))].slice(0, 8);
  if (estados.length + tags.length < 2) return '';
  return `<div class="filtros" role="group" aria-label="${t('Filtrar')}">
  <button type="button" aria-pressed="true" data-f="">${t('todo')} <span>${proyectos.length}</span></button>
  ${estados.map((e) => `<button type="button" aria-pressed="false" data-f="e:${e}">${rotulo(e)} <span>${proyectos.filter((p) => p.estado === e).length}</span></button>`).join('')}
  ${tags.map((t) => `<button type="button" aria-pressed="false" data-f="t:${esc(t)}">#${esc(t)}</button>`).join('')}
</div>`;
}

function listado(sec, pre) {
  const ps = sec.proyectos;
  if (!ps.length) return `<p class="chico">${t('Vacío por ahora.')}</p>`;
  if (sec.vista === 'tabla') {
    return `<table class="tabla">
  <thead><tr><th>${t('nombre')}</th><th>${t('versión')}</th><th>${t('estado')}</th><th class="col-r">${t('qué hace')}</th></tr></thead>
  <tbody>${ps.map((p) => `<tr class="rv" data-estado="${p.estado}" data-tags="${esc(p.etiquetas.join('|'))}"><td><a href="${pre}${p.url}"><span class="ic">${iconoDe(p, pre)}</span><b>${esc(p.titulo)}</b></a></td><td class="chico">${esc(lineaDatos(p) || '—')}</td><td>${estadoChip(p.estado)}</td><td class="col-r">${esc(p.resumen)}</td></tr>`).join('')}</tbody>
</table>`;
  }
  const tj = sec.tipo === 'enlaces' ? tarjetaEnlace : tarjeta;
  return `<div class="grilla ${sec.vista === 'lista' ? 'g-lista' : ''} ${sec.encuadre === 'entero' ? 'g-entero' : ''}">${ps.filter((p) => sec.tipo !== 'enlaces' || linkDe(p)).map((p) => tj(p, pre)).join('')}</div>`;
}

const cabecera = (titulo, bajada = '') => `<header class="cab rv"><h1 class="titulo-pag">${esc(titulo)}</h1>${bajada ? `<p class="lead">${esc(bajada)}</p>` : ''}</header>`;

/* ---------- páginas ---------- */
function inicio(ctx) {
  const { sitio, todos } = ctx;
  const pre = '';
  const temas = temasDe(todos);
  const peso = (p) => (p.loop ? 0 : p.portada && !p.portada.pixel ? 1 : 2);
  // Solo los que tienen algo para mostrar; las filas siempre se completan.
  // el que ya sale en la foto grande de arriba no se repite
  const enPortada = () => false;
  const destacados = todos.filter((p) => p.destacado && (p.loop || p.portada) && !enPortada(p)).sort((a, b) => peso(a) - peso(b)).slice(0, 8);
  const formas = destacados.length === 3 ? ['c2 r2', 'c2 r2', 'c2 r2'] : ['c4 r2', 'c2 r2'];
  if (destacados.length !== 3) for (let resto = destacados.length - 2; resto > 0;) { const k = resto === 4 ? 2 : Math.min(3, resto); for (let i = 0; i < k; i++) formas.push('c' + 6 / k); resto -= k; }
  const haciendo = todos.filter((p) => p.estado === 'haciendo').slice(0, 6);
  const publicados = todos.filter((p) => p.estado === 'publicado').length;
  const redes = REDES.filter((k) => sitio[k]);
  const oficios = Object.keys(sitio).filter((k) => /^oficio_\d+$/.test(k)).sort((a, b) => parseInt(a.slice(7)) - parseInt(b.slice(7))).map((k) => String(sitio[k]).split('|').map((x) => x.trim()));
  numVentana = 0;
  const enCurso = todos.filter((p) => p.estado === 'haciendo').length;
  const colab = [...(ctx.colaboradores || [])];
  String(sitio.colaboradores || '').split(',').map((x) => x.trim()).filter(Boolean).forEach((n) => { if (!colab.some((c) => c.titulo.toLowerCase() === n.toLowerCase())) colab.push({ titulo: n, link: '' }); });
  const barraDato = (k, n, max) => `<div class="medidor"><span>${k}</span><b style="--v:${max ? Math.max(0.04, n / max).toFixed(2) : 0}"></b><em>${n}</em></div>`;
  const cuerpo = `
<div class="escritorio">
<nav class="iconos" aria-label="${t('Escritorio')}">
  <a class="solo-pc" href="#esparrago" data-abre="inicio">${ICONO.exe}Esparrago</a>
  ${ctx.secciones.map((s) => `<a href="${s.slug}/" data-abre="carpeta-${s.slug}"><span class="carpeta" aria-hidden="true"></span>${esc(s.titulo)}</a>`).join('')}
  ${destacados.length ? `<a class="solo-pc" href="#trabajos" data-abre="trabajos">${ICONO.estrella}${t('Destacados')}</a>` : ''}
  <a href="progreso/">${ICONO.barras}${t('Progreso')}</a>
  ${temas.length ? `<a class="solo-pc" href="musica/" data-abre="musica">${ICONO.nota}${t('Reproductor')}</a>` : ''}
  ${sitio.github_usuario ? `<a class="solo-pc" href="https://github.com/${esc(sitio.github_usuario)}" data-abre="github">${ICONO.terminal}GitHub</a>` : ''}
  ${oficios.length ? `<a class="solo-pc" href="#" data-abre="oficio">${ICONO.engranaje}${t('Qué hago')}</a>` : ''}
  <a class="solo-pc" href="#" data-abre="ficha">${ICONO.ficha}${t('Ficha')}</a>
  <a href="contacto/">${ICONO.charla}${t('Contacto')}</a>
</nav>
<div class="ventanas">
<section class="ventana hero rv" data-app="inicio" id="esparrago">
  ${barra('esparrago.exe', redes.length ? `<span class="redes">${redes.map((k) => `<a href="${esc(sitio[k])}" rel="me">${k}</a>`).join('')}</span>` : '', 'ID 0x0CEE00')}
  <div class="cuerpo">
    ${sitio.retrato ? `<figure class="orion"><img src="${pre}${sitio.retrato}" alt="${esc(sitio.retrato_alt || '')}" width="640" height="640" fetchpriority="high"></figure>` : ''}
    <div class="quien">
      <h1 class="nombre">${esc(sitio.nombre || "Esparrago")}<span class="v">CAT</span></h1>
      <p class="sub-cromo" aria-hidden="true">Code · Art · Technology</p>
      <dl class="credencial">
        ${sitio.rol ? `<div><dt>${t('rol')}</dt><dd>${esc(sitio.rol)}</dd></div>` : ''}
        ${sitio.equipo ? `<div><dt>${t('equipo')}</dt><dd class="v">${esc(sitio.equipo)}</dd></div>` : ''}
      </dl>
      <p class="lead">${esc(sitio.titular || '')}</p>
      <div class="bienvenida">${sitio.bio || ''}</div>
      <div class="botones"><a class="btn pri" href="contacto/">${t('Escribime')}</a><a class="btn" href="#trabajos">${t('Ver trabajos')}</a></div>
    </div>
  </div>
</section>

${destacados.length ? `<section class="ventana rv" id="trabajos" data-app="trabajos">
  ${barra(t('Destacados'), '', `${destacados.length} / ${todos.length}`, true)}
  <div class="cuerpo"><div class="bento">${destacados.map((p, i) => `<a class="b rv ${formas[i] || 'c2'} ${p.portada && p.portada.pixel && !p.loop ? 'b-px' : ''}" href="${pre}${p.url}">${media(p, pre)}<span class="et">${esc(p.titulo)}</span></a>`).join('')}</div></div>
</section>` : ''}


${temas.length ? reproductor(t('Música de mis juegos'), true).replace('<section class="ventana', '<section data-app="musica" class="ventana') : ''}

${sitio.github_usuario ? `<section class="ventana rv" data-app="github">
  ${barra(t('Últimos en GitHub'), `<a class="chico v" href="https://github.com/${esc(sitio.github_usuario)}">${t('ver perfil')}</a>`, '', true)}
  <div class="cuerpo"><ul class="filas repos" data-gh-lista="${esc(sitio.github_usuario)}"><li class="chico">${t('cargando…')}</li></ul></div>
</section>` : ''}

${oficios.length ? `<section class="ventana rv" data-app="oficio">
  ${barra(t('Qué hago'), '', 'CODE · ART · TECHNOLOGY', true)}
  <div class="cuerpo"><ul class="oficios">${oficios.map(([tt, d]) => `<li><b>${esc(tt)}</b><span>${esc(d)}</span></li>`).join('')}</ul></div>
</section>` : ''}

<section class="ventana ficha-v rv" data-app="ficha">
  ${barra(t('Ficha'), '', 'crew.sys', true)}
  <div class="cuerpo">
    <dl class="credencial">
      <div><dt>${t('alias')}</dt><dd>${esc(sitio.nombre || 'Esparrago')}</dd></div>
      ${sitio.loaders ? `<div><dt>loaders</dt><dd>${esc(sitio.loaders)}</dd></div>` : ''}
    </dl>
    <div class="medidores">
      ${barraDato(t('trabajos'), todos.length, todos.length)}
      ${barraDato(t('completados'), publicados, todos.length)}
      ${barraDato(t('en curso'), enCurso, todos.length)}
    </div>
    ${colab.length ? `<div class="colab"><span class="chico">${t('Trabajé con')}</span><p>${colab.map((c) => c.link ? `<a href="${esc(c.link)}" target="_blank" rel="noopener">${esc(c.titulo)}</a>` : esc(c.titulo)).join(' <i aria-hidden="true">·</i> ')}</p></div>` : ''}
  </div>
</section>

${ctx.secciones.map((sec) => `<section class="ventana carpeta-v" data-app="carpeta-${sec.slug}" data-temporal>
  ${barra(`C:\\CAT\\${esc(sec.titulo).toUpperCase()}`, `<a class="chico v" href="${sec.slug}/">${t('abrir página')}</a>`)}
  <div class="cuerpo">
    <ul class="archivos">${sec.proyectos.map((p) => `<li><a href="${pre}${p.url}" title="${esc(p.resumen || '')}"><span class="ic">${iconoDe(p, pre)}</span><b>${esc(p.titulo)}</b>${p.estado ? `<span class="chico">${esc(rotulo(p.estado))}</span>` : ''}</a></li>`).join('')}</ul>
    <p class="estado-explorador">${sec.proyectos.length} ${t(sec.proyectos.length === 1 ? 'objeto' : 'objetos')}</p>
  </div>
</section>`).join('\n')}

</div>
</div>`;
  return { ruta: 'index.html', html: layout(ctx, { ruta: 'index.html', cuerpo, actual: 'inicio', temas }) };
}

function paginaSeccion(ctx, sec) {
  const pre = '../';
  const temas = temasDe(sec.proyectos);
  const cuerpo = `
<section class="ventana">
  ${barra(`<a href="${pre}">${t('Inicio')}</a> / ${esc(sec.titulo)}`, '', `cat://${esc(sec.slug)} · ${sec.proyectos.length}`)}
  <div class="cuerpo">
    ${cabecera(sec.titulo, sec.descripcion)}
    ${sec.intro ? `<div class="texto">${sec.intro}</div>` : ''}
    ${sec.tipo === 'enlaces' ? '' : filtros(sec.proyectos)}
    ${listado(sec, pre)}
  </div>
</section>
${temas.length ? reproductor(t('música de esta sección')) : ''}`;
  const ruta = `${sec.slug}/index.html`;
  return { ruta, html: layout(ctx, { ruta, titulo: sec.titulo, desc: sec.descripcion, cuerpo, actual: sec.slug, temas }) };
}

function paginaProyecto(ctx, sec, p, i) {
  const pre = '../../';
  const ant = sec.proyectos[i - 1], sig = sec.proyectos[i + 1];
  const vistas = [
    ...p.videos.map((v) => ({ tipo: 'v', src: v.src, poster: v.poster, avance: v.avance })),
    ...p.imagenes.map((im) => ({ tipo: 'i', src: im.src, pixel: im.pixel })),
  ];
  if (!vistas.length && p.icono) vistas.push({ tipo: 'i', src: p.icono.src, pixel: true });
  const v0 = vistas[0];
  // Modelo 3D: el visor ocupa el lugar de la imagen y las capturas quedan abajo como miniaturas que abren la imagen.
  const visor3d = p.modelo ? `<div class="m3d hud" data-modelo="${pre}${p.modelo.src}"><span class="hud-b"></span>
      ${p.portada ? `<img class="m3d-poster" src="${pre}${p.portada.src}" alt="">` : ''}
      <canvas tabindex="0" aria-label="${esc(p.titulo)} ${L === 'en' ? 'in 3D. Drag or use the arrow keys to rotate it.' : 'en 3D. Arrastrá o usá las flechas para girarlo.'}"></canvas>
      <span class="m3d-ayuda chico" aria-hidden="true">${t('arrastrá para girar')}</span>
    </div>
    ${p.imagenes.filter((im) => im !== p.portada).length ? `<div class="miniaturas m3d-fotos">${p.imagenes.filter((im) => im !== p.portada).map((im) => `<a href="${pre}${im.src}" target="_blank" rel="noopener" aria-label="${L === 'en' ? 'Open' : 'Abrir'} ${esc(im.nombre)}"><img src="${pre}${im.src}" alt="" loading="lazy"></a>`).join('')}</div>` : ''}` : '';
  const visor = visor3d ? visor3d : v0 ? `<div class="visor hud" data-visor><span class="hud-b"></span>
    <div class="visor-pant">${v0.tipo === 'v'
      ? `<video controls playsinline preload="metadata" poster="${pre}${v0.poster}" src="${pre}${v0.src}"></video>`
      : `<img src="${pre}${v0.src}" alt="${esc(p.titulo)}" class="${v0.pixel ? 'px' : ''}">`}</div>
    ${vistas.length > 1 ? `<div class="miniaturas">${vistas.map((v, j) => `<button type="button" aria-pressed="${j === 0}" data-tipo="${v.tipo}" data-src="${pre}${v.src}" ${v.poster ? `data-poster="${pre}${v.poster}"` : ''} aria-label="${L === 'en' ? (v.tipo === 'v' ? 'Show video' : 'Show image') : (v.tipo === 'v' ? 'Ver video' : 'Ver imagen')} ${j + 1}"><img src="${pre}${v.tipo === 'v' ? v.poster : v.src}" alt="" loading="lazy" class="${v.pixel ? 'px' : ''}"></button>`).join('')}</div>` : ''}
  </div>` : '';
  const datos = [
    p.estado && [t('estado'), estadoChip(p.estado)],
    p.fecha && [t('fecha'), esc(p.fecha)],
    ...Object.entries(p.datos).map(([k, v]) => [t(NOMBRE_DATO[k] || k), esc(v)]),
  ].filter(Boolean).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  const temas = temasDe([p]);
  const texto = p.cuerpo && p.cuerpo.replace(/<[^>]+>/g, '').trim() !== p.resumen ? p.cuerpo : '';
  const cuerpo = `
<section class="ventana">
  ${barra(`<a href="${pre}${sec.slug}/">${esc(sec.titulo)}</a> / ${esc(p.titulo)}`, '', `cat://${esc(sec.slug)}/${esc(p.slug)}`)}
  <div class="cuerpo">
    <div class="proy ${visor ? '' : 'sin-media'}">
      ${visor ? `<div class="proy-media rv">${visor}</div>` : ''}
      <div class="proy-info rv">
        ${p.icono && v0 && v0.src !== p.icono.src ? `<img class="px icono" src="${pre}${p.icono.src}" alt="">` : ''}
        <h1 class="titulo-pag">${esc(p.titulo)}</h1>
        ${p.resumen ? `<p class="lead">${esc(p.resumen)}</p>` : ''}
        ${datos ? `<dl class="ficha">${datos}</dl>` : ''}
        ${p.modelo ? `<div class="m3d-ctrl">
          <div class="m3d-grupo"><span class="chico">${t('pose')}</span><div class="fila" data-m="poses"></div></div>
          <div class="m3d-grupo"><span class="chico">${t('gestos')}</span><div class="fila" data-m="gestos"></div></div>
          <div class="m3d-grupo"><span class="chico">${t('cara')}</span><div class="fila" data-m="caras"></div></div>
        </div>` : ''}
        ${Object.keys(p.links).length ? `<div class="botones">${Object.entries(p.links).map(([k, u], j) => `<a class="btn ${j === 0 ? 'pri' : ''}" href="${esc(u)}">${nomLink(k)}</a>`).join('')}</div>` : ''}
        ${texto ? `<div class="texto">${texto}</div>` : ''}
      </div>
    </div>
  </div>
</section>
${p.refs.length ? `<section class="ventana rv">
  ${barra(t('Usado en'), '', String(p.refs.length))}
  <div class="cuerpo"><div class="refs">${p.refs.map((r) => `<figure class="yt">
    <button type="button" data-yt="${r.id}" aria-label="${L === 'en' ? `Play ${esc(r.titulo || 'the video')} here` : `Ver ${esc(r.titulo || 'el video')} acá`}"><img src="https://i.ytimg.com/vi/${r.id}/hqdefault.jpg" alt="" loading="lazy" width="480" height="360"><span class="yt-play" aria-hidden="true"></span></button>
    <figcaption><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.titulo || t('Ver en YouTube'))} ↗</a></figcaption>
  </figure>`).join('')}</div></div>
</section>` : ''}
${temas.length ? reproductor(t('temas')) : ''}
<nav class="pasos" aria-label="${t('Otros trabajos')}">
  ${ant ? `<a class="btn" href="${pre}${ant.url}">← ${esc(ant.titulo)}</a>` : '<span></span>'}
  ${sig ? `<a class="btn" href="${pre}${sig.url}">${esc(sig.titulo)} →</a>` : '<span></span>'}
</nav>`;
  const ruta = `${p.url}index.html`;
  return { ruta, html: layout(ctx, { ruta, titulo: p.titulo, desc: p.resumen, cuerpo, actual: sec.slug, temas, scripts: p.modelo ? ['visor3d.js'] : [] }) };
}

function enQueAndo(ctx) {
  const pre = '../';
  const { todos } = ctx;
  const cols = ORDEN_ESTADOS.map((e) => {
    const ps = todos.filter((p) => p.estado === e);
    if (!ps.length) return '';
    const flechas = ps.length > 1 ? `<button type="button" class="car-b" data-dir="-1" aria-label="${L === 'en' ? 'Previous' : 'Anterior'}">‹</button><button type="button" class="car-b" data-dir="1" aria-label="${L === 'en' ? 'Next' : 'Siguiente'}">›</button>` : '';
    return `<section class="ventana rv carrusel-v">
      ${barra(estadoChip(e), `<span class="chico">${ps.length}</span>${flechas}`)}
      <div class="cuerpo"><div class="carrusel" tabindex="0" aria-label="${esc(rotulo(e))}">${ps.map((p) => tarjeta(p, pre)).join('')}</div></div>
    </section>`;
  }).join('');
  const sin = todos.filter((p) => !p.estado);
  const cuerpo = `
<section class="ventana">
  ${barra(t('Progreso'), '', 'cat://tablero')}
  <div class="cuerpo">${cabecera(t('Progreso'))}</div>
</section>
<div class="tablero">${cols}</div>
${sin.length ? `<p class="chico">${t('Sin estado')}: ${sin.map((p) => `<a href="${pre}${p.url}">${esc(p.titulo)}</a>`).join(', ')}</p>` : ''}`;
  return { ruta: 'progreso/index.html', html: layout(ctx, { ruta: 'progreso/index.html', titulo: t('Progreso'), cuerpo, actual: 'en qué ando' }) };
}

const ICONO = {"exe": "<svg class=\"pix\" width=\"32\" height=\"24\" viewBox=\"0 0 16 12\" shape-rendering=\"crispEdges\" aria-hidden=\"true\"><rect x=\"0\" y=\"0\" width=\"16\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"1\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"1\" width=\"10\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"11\" y=\"1\" width=\"1\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"12\" y=\"1\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"13\" y=\"1\" width=\"1\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"14\" y=\"1\" width=\"2\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"2\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"2\" width=\"10\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"11\" y=\"2\" width=\"5\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"3\" width=\"16\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"4\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"4\" width=\"14\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"4\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"5\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"5\" width=\"1\" height=\"1\" fill=\"#0b140c\"/><rect x=\"2\" y=\"5\" width=\"4\" height=\"1\" fill=\"#9db39a\"/><rect x=\"6\" y=\"5\" width=\"9\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"5\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"6\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"6\" width=\"14\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"6\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"7\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"7\" width=\"1\" height=\"1\" fill=\"#0b140c\"/><rect x=\"2\" y=\"7\" width=\"7\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"9\" y=\"7\" width=\"6\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"7\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"8\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"8\" width=\"14\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"8\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"9\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"9\" width=\"1\" height=\"1\" fill=\"#0b140c\"/><rect x=\"2\" y=\"9\" width=\"5\" height=\"1\" fill=\"#9db39a\"/><rect x=\"7\" y=\"9\" width=\"8\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"9\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"10\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"10\" width=\"14\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"10\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"11\" width=\"16\" height=\"1\" fill=\"#020402\"/></svg>", "estrella": "<svg class=\"pix\" width=\"32\" height=\"26\" viewBox=\"0 0 16 13\" shape-rendering=\"crispEdges\" aria-hidden=\"true\"><rect x=\"7\" y=\"0\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"6\" y=\"1\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"7\" y=\"1\" width=\"1\" height=\"1\" fill=\"#f2c230\"/><rect x=\"8\" y=\"1\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"6\" y=\"2\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"7\" y=\"2\" width=\"1\" height=\"1\" fill=\"#f2c230\"/><rect x=\"8\" y=\"2\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"5\" y=\"3\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"6\" y=\"3\" width=\"3\" height=\"1\" fill=\"#f2c230\"/><rect x=\"9\" y=\"3\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"4\" width=\"6\" height=\"1\" fill=\"#020402\"/><rect x=\"6\" y=\"4\" width=\"3\" height=\"1\" fill=\"#f2c230\"/><rect x=\"9\" y=\"4\" width=\"6\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"5\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"2\" y=\"5\" width=\"11\" height=\"1\" fill=\"#f2c230\"/><rect x=\"13\" y=\"5\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"2\" y=\"6\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"3\" y=\"6\" width=\"9\" height=\"1\" fill=\"#f2c230\"/><rect x=\"12\" y=\"6\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"3\" y=\"7\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"4\" y=\"7\" width=\"7\" height=\"1\" fill=\"#f2c230\"/><rect x=\"11\" y=\"7\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"3\" y=\"8\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"4\" y=\"8\" width=\"7\" height=\"1\" fill=\"#f2c230\"/><rect x=\"11\" y=\"8\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"2\" y=\"9\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"3\" y=\"9\" width=\"3\" height=\"1\" fill=\"#f2c230\"/><rect x=\"6\" y=\"9\" width=\"3\" height=\"1\" fill=\"#020402\"/><rect x=\"9\" y=\"9\" width=\"3\" height=\"1\" fill=\"#f2c230\"/><rect x=\"12\" y=\"9\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"2\" y=\"10\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"3\" y=\"10\" width=\"2\" height=\"1\" fill=\"#f2c230\"/><rect x=\"5\" y=\"10\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"9\" y=\"10\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"10\" y=\"10\" width=\"2\" height=\"1\" fill=\"#f2c230\"/><rect x=\"12\" y=\"10\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"11\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"2\" y=\"11\" width=\"1\" height=\"1\" fill=\"#f2c230\"/><rect x=\"3\" y=\"11\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"11\" y=\"11\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"12\" y=\"11\" width=\"1\" height=\"1\" fill=\"#f2c230\"/><rect x=\"13\" y=\"11\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"12\" width=\"2\" height=\"1\" fill=\"#020402\"/><rect x=\"12\" y=\"12\" width=\"2\" height=\"1\" fill=\"#020402\"/></svg>", "barras": "<svg class=\"pix\" width=\"32\" height=\"22\" viewBox=\"0 0 16 11\" shape-rendering=\"crispEdges\" aria-hidden=\"true\"><rect x=\"0\" y=\"0\" width=\"16\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"1\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"1\" width=\"14\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"1\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"2\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"2\" width=\"1\" height=\"1\" fill=\"#0b140c\"/><rect x=\"2\" y=\"2\" width=\"10\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"12\" y=\"2\" width=\"3\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"2\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"3\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"3\" width=\"14\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"3\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"4\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"4\" width=\"1\" height=\"1\" fill=\"#0b140c\"/><rect x=\"2\" y=\"4\" width=\"6\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"8\" y=\"4\" width=\"7\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"4\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"5\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"5\" width=\"14\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"5\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"6\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"6\" width=\"1\" height=\"1\" fill=\"#0b140c\"/><rect x=\"2\" y=\"6\" width=\"12\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"14\" y=\"6\" width=\"1\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"6\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"7\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"7\" width=\"14\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"7\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"8\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"8\" width=\"1\" height=\"1\" fill=\"#0b140c\"/><rect x=\"2\" y=\"8\" width=\"3\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"5\" y=\"8\" width=\"10\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"8\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"9\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"9\" width=\"14\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"9\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"10\" width=\"16\" height=\"1\" fill=\"#020402\"/></svg>", "nota": "<svg class=\"pix\" width=\"32\" height=\"22\" viewBox=\"0 0 16 11\" shape-rendering=\"crispEdges\" aria-hidden=\"true\"><rect x=\"5\" y=\"0\" width=\"2\" height=\"1\" fill=\"#020402\"/><rect x=\"5\" y=\"1\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"6\" y=\"1\" width=\"1\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"7\" y=\"1\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"5\" y=\"2\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"6\" y=\"2\" width=\"2\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"8\" y=\"2\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"5\" y=\"3\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"6\" y=\"3\" width=\"1\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"7\" y=\"3\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"8\" y=\"3\" width=\"1\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"9\" y=\"3\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"5\" y=\"4\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"6\" y=\"4\" width=\"1\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"7\" y=\"4\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"9\" y=\"4\" width=\"1\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"10\" y=\"4\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"5\" y=\"5\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"6\" y=\"5\" width=\"1\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"7\" y=\"5\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"10\" y=\"5\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"5\" y=\"6\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"6\" y=\"6\" width=\"1\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"7\" y=\"6\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"2\" y=\"7\" width=\"4\" height=\"1\" fill=\"#020402\"/><rect x=\"6\" y=\"7\" width=\"1\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"7\" y=\"7\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"8\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"2\" y=\"8\" width=\"5\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"7\" y=\"8\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"9\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"2\" y=\"9\" width=\"5\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"7\" y=\"9\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"2\" y=\"10\" width=\"5\" height=\"1\" fill=\"#020402\"/></svg>", "terminal": "<svg class=\"pix\" width=\"32\" height=\"22\" viewBox=\"0 0 16 11\" shape-rendering=\"crispEdges\" aria-hidden=\"true\"><rect x=\"0\" y=\"0\" width=\"16\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"1\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"1\" width=\"14\" height=\"1\" fill=\"#9db39a\"/><rect x=\"15\" y=\"1\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"2\" width=\"16\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"3\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"3\" width=\"14\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"3\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"4\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"4\" width=\"1\" height=\"1\" fill=\"#0b140c\"/><rect x=\"2\" y=\"4\" width=\"1\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"3\" y=\"4\" width=\"12\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"4\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"5\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"5\" width=\"2\" height=\"1\" fill=\"#0b140c\"/><rect x=\"3\" y=\"5\" width=\"1\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"4\" y=\"5\" width=\"11\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"5\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"6\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"6\" width=\"3\" height=\"1\" fill=\"#0b140c\"/><rect x=\"4\" y=\"6\" width=\"1\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"5\" y=\"6\" width=\"10\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"6\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"7\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"7\" width=\"2\" height=\"1\" fill=\"#0b140c\"/><rect x=\"3\" y=\"7\" width=\"1\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"4\" y=\"7\" width=\"11\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"7\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"8\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"8\" width=\"1\" height=\"1\" fill=\"#0b140c\"/><rect x=\"2\" y=\"8\" width=\"1\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"3\" y=\"8\" width=\"3\" height=\"1\" fill=\"#0b140c\"/><rect x=\"6\" y=\"8\" width=\"4\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"10\" y=\"8\" width=\"5\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"8\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"9\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"9\" width=\"14\" height=\"1\" fill=\"#0b140c\"/><rect x=\"15\" y=\"9\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"10\" width=\"16\" height=\"1\" fill=\"#020402\"/></svg>", "engranaje": "<svg class=\"pix\" width=\"32\" height=\"28\" viewBox=\"0 0 16 14\" shape-rendering=\"crispEdges\" aria-hidden=\"true\"><rect x=\"6\" y=\"0\" width=\"4\" height=\"1\" fill=\"#020402\"/><rect x=\"3\" y=\"1\" width=\"2\" height=\"1\" fill=\"#020402\"/><rect x=\"6\" y=\"1\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"7\" y=\"1\" width=\"2\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"9\" y=\"1\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"11\" y=\"1\" width=\"2\" height=\"1\" fill=\"#020402\"/><rect x=\"2\" y=\"2\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"3\" y=\"2\" width=\"2\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"5\" y=\"2\" width=\"2\" height=\"1\" fill=\"#020402\"/><rect x=\"7\" y=\"2\" width=\"2\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"9\" y=\"2\" width=\"2\" height=\"1\" fill=\"#020402\"/><rect x=\"11\" y=\"2\" width=\"2\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"13\" y=\"2\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"2\" y=\"3\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"3\" y=\"3\" width=\"10\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"13\" y=\"3\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"3\" y=\"4\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"4\" y=\"4\" width=\"3\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"7\" y=\"4\" width=\"2\" height=\"1\" fill=\"#020402\"/><rect x=\"9\" y=\"4\" width=\"3\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"12\" y=\"4\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"5\" width=\"3\" height=\"1\" fill=\"#020402\"/><rect x=\"4\" y=\"5\" width=\"2\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"6\" y=\"5\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"9\" y=\"5\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"10\" y=\"5\" width=\"2\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"12\" y=\"5\" width=\"3\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"6\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"6\" width=\"5\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"6\" y=\"6\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"9\" y=\"6\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"10\" y=\"6\" width=\"5\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"15\" y=\"6\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"7\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"7\" width=\"5\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"6\" y=\"7\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"9\" y=\"7\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"10\" y=\"7\" width=\"5\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"15\" y=\"7\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"8\" width=\"3\" height=\"1\" fill=\"#020402\"/><rect x=\"4\" y=\"8\" width=\"2\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"6\" y=\"8\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"9\" y=\"8\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"10\" y=\"8\" width=\"2\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"12\" y=\"8\" width=\"3\" height=\"1\" fill=\"#020402\"/><rect x=\"3\" y=\"9\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"4\" y=\"9\" width=\"3\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"7\" y=\"9\" width=\"2\" height=\"1\" fill=\"#020402\"/><rect x=\"9\" y=\"9\" width=\"3\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"12\" y=\"9\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"2\" y=\"10\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"3\" y=\"10\" width=\"10\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"13\" y=\"10\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"2\" y=\"11\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"3\" y=\"11\" width=\"2\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"5\" y=\"11\" width=\"2\" height=\"1\" fill=\"#020402\"/><rect x=\"7\" y=\"11\" width=\"2\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"9\" y=\"11\" width=\"2\" height=\"1\" fill=\"#020402\"/><rect x=\"11\" y=\"11\" width=\"2\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"13\" y=\"11\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"3\" y=\"12\" width=\"2\" height=\"1\" fill=\"#020402\"/><rect x=\"6\" y=\"12\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"7\" y=\"12\" width=\"2\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"9\" y=\"12\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"11\" y=\"12\" width=\"2\" height=\"1\" fill=\"#020402\"/><rect x=\"6\" y=\"13\" width=\"4\" height=\"1\" fill=\"#020402\"/></svg>", "ficha": "<svg class=\"pix\" width=\"32\" height=\"20\" viewBox=\"0 0 16 10\" shape-rendering=\"crispEdges\" aria-hidden=\"true\"><rect x=\"0\" y=\"0\" width=\"16\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"1\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"1\" width=\"14\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"15\" y=\"1\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"2\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"2\" width=\"1\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"2\" y=\"2\" width=\"4\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"6\" y=\"2\" width=\"9\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"15\" y=\"2\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"3\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"3\" width=\"1\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"2\" y=\"3\" width=\"4\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"6\" y=\"3\" width=\"2\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"8\" y=\"3\" width=\"6\" height=\"1\" fill=\"#9db39a\"/><rect x=\"14\" y=\"3\" width=\"1\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"15\" y=\"3\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"4\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"4\" width=\"1\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"2\" y=\"4\" width=\"4\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"6\" y=\"4\" width=\"9\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"15\" y=\"4\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"5\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"2\" y=\"5\" width=\"4\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"6\" y=\"5\" width=\"2\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"8\" y=\"5\" width=\"4\" height=\"1\" fill=\"#9db39a\"/><rect x=\"12\" y=\"5\" width=\"3\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"15\" y=\"5\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"6\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"6\" width=\"14\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"15\" y=\"6\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"7\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"7\" width=\"1\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"2\" y=\"7\" width=\"12\" height=\"1\" fill=\"#9db39a\"/><rect x=\"14\" y=\"7\" width=\"1\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"15\" y=\"7\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"8\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"8\" width=\"14\" height=\"1\" fill=\"#e7efe4\"/><rect x=\"15\" y=\"8\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"9\" width=\"16\" height=\"1\" fill=\"#020402\"/></svg>", "charla": "<svg class=\"pix\" width=\"32\" height=\"22\" viewBox=\"0 0 16 11\" shape-rendering=\"crispEdges\" aria-hidden=\"true\"><rect x=\"1\" y=\"0\" width=\"14\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"1\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"1\" width=\"14\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"15\" y=\"1\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"2\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"2\" width=\"14\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"15\" y=\"2\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"3\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"3\" width=\"2\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"3\" y=\"3\" width=\"2\" height=\"1\" fill=\"#0b140c\"/><rect x=\"5\" y=\"3\" width=\"2\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"7\" y=\"3\" width=\"2\" height=\"1\" fill=\"#0b140c\"/><rect x=\"9\" y=\"3\" width=\"2\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"11\" y=\"3\" width=\"2\" height=\"1\" fill=\"#0b140c\"/><rect x=\"13\" y=\"3\" width=\"2\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"15\" y=\"3\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"4\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"4\" width=\"2\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"3\" y=\"4\" width=\"2\" height=\"1\" fill=\"#0b140c\"/><rect x=\"5\" y=\"4\" width=\"2\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"7\" y=\"4\" width=\"2\" height=\"1\" fill=\"#0b140c\"/><rect x=\"9\" y=\"4\" width=\"2\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"11\" y=\"4\" width=\"2\" height=\"1\" fill=\"#0b140c\"/><rect x=\"13\" y=\"4\" width=\"2\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"15\" y=\"4\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"5\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"5\" width=\"14\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"15\" y=\"5\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"0\" y=\"6\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"6\" width=\"14\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"15\" y=\"6\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"1\" y=\"7\" width=\"4\" height=\"1\" fill=\"#020402\"/><rect x=\"5\" y=\"7\" width=\"3\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"8\" y=\"7\" width=\"7\" height=\"1\" fill=\"#020402\"/><rect x=\"4\" y=\"8\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"5\" y=\"8\" width=\"2\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"7\" y=\"8\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"4\" y=\"9\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"5\" y=\"9\" width=\"1\" height=\"1\" fill=\"#0CEE00\"/><rect x=\"6\" y=\"9\" width=\"1\" height=\"1\" fill=\"#020402\"/><rect x=\"4\" y=\"10\" width=\"2\" height=\"1\" fill=\"#020402\"/></svg>"};

function contacto(ctx) {
  const { sitio } = ctx;
  const pre = '../';
  const redes = REDES.filter((k) => sitio[k]);
  const cuerpo = `
<section class="ventana chat-v">
  ${barra('CAT Messenger', `<span class="chico" data-chat-estado>${t('en línea')}</span>`, 'CAT://KIM')}
  <div class="cuerpo">
    ${cabecera(t('Escríbeme'), t('Cuatro preguntas y el mensaje me llega directamente.'))}
    <div class="kim">
      <aside class="kim-lista" aria-label="${t('Contactos')}">
        <p class="kim-grupo">${t('Contactos')}</p>
        <div class="kim-contacto" aria-current="true">
          ${sitio.retrato ? `<img src="${pre}${sitio.retrato}" alt="" width="40" height="40" loading="lazy">` : '<span class="kim-av"></span>'}
          <span><b>esparrago</b><small data-kim-estado>${t('en línea')}</small></span><i class="punto" aria-hidden="true"></i>
        </div>
        ${redes.length ? `<p class="kim-grupo">${t('También estoy en')}</p>
        <ul class="kim-redes">${redes.map((k) => `<li><a href="${esc(sitio[k])}" rel="me"><i class="punto" aria-hidden="true"></i>${k}</a></li>`).join('')}</ul>` : ''}
      </aside>
      <div class="kim-conv">
        <div class="kim-cab">
          ${sitio.retrato ? `<img src="${pre}${sitio.retrato}" alt="" width="32" height="32" loading="lazy">` : ''}
          <span><b>esparrago</b><small data-kim-escribe>${t('en línea')}</small></span>
          <button class="kim-reset" type="button" data-kim-reset>${t('Empezar de nuevo')}</button>
        </div>
        <div class="chat kim-log" id="chat" data-endpoint="${esc(sitio.contacto_endpoint || '')}" data-email="${esc(sitio.contacto_email || '')}"${sitio.contacto_discord ? ` data-dc="${Buffer.from([...String(sitio.contacto_discord).trim()].reverse().join('')).toString('base64')}"` : ''}${sitio.contacto_discord_usuario ? ` data-dcu="${esc(String(sitio.contacto_discord_usuario).trim())}"` : ''} aria-live="polite"></div>
        <div class="chips kim-opciones" id="chat-chips" role="group" aria-label="${t('Respuestas')}"></div>
        <form class="chat-in kim-in" id="chat-in" autocomplete="off">
          <label class="sr" for="chat-txt">${t('Tu respuesta')}</label>
          <textarea id="chat-txt" rows="1" placeholder="${t('escribe y pulsa enter')}" maxlength="2000"></textarea>
          <button class="btn pri" type="submit">${t('Enviar')}</button>
        </form>
      </div>
    </div>
  </div>
</section>`;
  return { ruta: 'contacto/index.html', html: layout(ctx, { ruta: 'contacto/index.html', titulo: t('Contacto'), desc: t('Escribile a Esparrago'), cuerpo, actual: 'contacto' }) };
}

function noEncontrado(ctx) {
  const cuerpo = `
<section class="ventana dialogo">
  ${barra(t('Error del sistema'), '', 'ERR 0x404')}
  <div class="cuerpo">
    <div class="dialogo-msj"><span class="alerta" aria-hidden="true">!</span><div><h1 class="grande">${t('No está acá')}</h1><p class="lead">${t('CAT-OS no encontró esta página. Puede que se haya mudado o que nunca haya existido.')}</p></div></div>
    <div class="botones"><a class="btn pri" href="/Portafolio/">${t('Aceptar')}</a></div>
  </div>
</section>`;
  return { ruta: '404.html', html: layout(ctx, { ruta: '404.html', titulo: t('No encontrado'), cuerpo }).replace(/(href|src)="(?![a-z]+:|\/|#)([^"]*)"/g, (m, at, u) => `${at}="/Portafolio/${u === 'es/404.html' ? 'es/' : u}"`).replace('data-raiz=""', 'data-raiz="/Portafolio/"') };
}

export function paginas(ctx, idioma = 'en') {
  L = idioma;
  const out = [inicio(ctx), enQueAndo(ctx), contacto(ctx)];
  if (L === 'en') out.push(noEncontrado(ctx));
  // direcciones viejas: llevan a la nueva para no romper links compartidos
  const mudar = (vieja, nueva) => { const pre = '../'.repeat(vieja.split('/').length - 1); out.push({ ruta: vieja, html: `<!DOCTYPE html><meta charset="utf-8"><title>…</title><meta name="robots" content="noindex"><link rel="canonical" href="${pre}${nueva}"><meta http-equiv="refresh" content="0; url=${pre}${nueva}"><script>location.replace('${pre}${nueva}' + location.hash)</script><a href="${pre}${nueva}">${pre}${nueva}</a>` }); };
  mudar('en-que-ando/index.html', 'progreso/');
  const ev = ctx.secciones.find((s) => s.slug === 'eventos');
  if (ev) { mudar('juegos/index.html', 'eventos/'); ev.proyectos.forEach((p) => mudar(`juegos/${p.url.split('/')[1]}/index.html`, p.url)); }
  for (const sec of ctx.secciones) {
    out.push(paginaSeccion(ctx, sec));
    if (sec.tipo !== 'enlaces') sec.proyectos.forEach((p, i) => out.push(paginaProyecto(ctx, sec, p, i)));
  }
  return out;
}
