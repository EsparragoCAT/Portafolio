/* Puente con Dragetube (el programa del PNGTuber): la nave le pide cosas a Orion por la API local de Dragetube,
   así queda iluminado igual que la habitación.

   Usa el WebSocket de la API (la API por HTTP no acepta pedidos desde una página web).
   Opciones por URL (el panel las agrega a la URL de "Fondo: la nave"):
     ?dtkey=CLAVE      la clave de Dragetube → Ajustes → OBS y conexión → API local. Sin clave no hace nada.
     ?dtpuerto=7777    el puerto de Dragetube, si lo cambiaste
   En Dragetube tienen que estar prendidos el addon Stream y la API local.

   Con Dragetube 0.9.3 o más nuevo usa /api/v1/ws y "temas": una macro con luz de escena + textura (+ emotes) que
   vuelve sola a como estaba. El color de la nave tiñe la luz de Orion (no hace falta crear filtros). Con versiones viejas
   usa /api/ws y filtros rápidos con estos nombres, si existen: Noche, Glitch, Rojo, Azul, Violeta, Rosa, Naranja y Amarillo.
   Con la versión nueva esos filtros no se usan (sumados a la luz quedaba exagerado). */
window.Dragetube = (function () {
  const q = new URLSearchParams(location.search);
  // lo que va después del # (token, clave de Dragetube) también cuenta, y no sale de la PC: el servidor nunca lo recibe
  new URLSearchParams(location.hash.replace(/^#/, '')).forEach((v, k) => q.set(k, v));
  let over = {};
  const opt = (k, d) => (k in over ? over[k] : (q.has(k) && q.get(k) !== '' ? q.get(k) : d));
  const clave = () => String(opt('dtkey', '')).trim();
  let ws = null, listo = false, reintento = 2000, timer = 0, estado = null;
  let ruta = '/api/v1/ws', abrio = false; // si /api/v1/ws no existe (Dragetube viejo), se prueba /api/ws
  const cola = [], oyentes = [];
  const avisar = (m) => oyentes.forEach((f) => { try { f(m); } catch (e) {} });

  function conectar() {
    clearTimeout(timer);
    if (!clave() || ws) return;
    try {
      ws = new WebSocket(`ws://127.0.0.1:${+opt('dtpuerto', 7777) || 7777}${ruta}?key=${encodeURIComponent(clave())}`);
    } catch (e) { ws = null; return; }
    const este = ws; abrio = false;
    ws.onopen = () => {
      abrio = true; listo = true; reintento = 2000;
      // solo hace falta el estado: así no llega todo el chat de golpe
      if (ruta === '/api/v1/ws') este.send(JSON.stringify({ suscribir: ['estado'] }));
      while (cola.length) este.send(cola.shift());
      avisar({ evento: 'conectado' });
    };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.evento === 'estado' && m.estado) estado = m.estado;
      avisar(m);
    };
    ws.onerror = () => {};
    ws.onclose = () => {
      if (ws === este) { ws = null; listo = false; }
      avisar({ evento: 'desconectado' });
      if (!clave()) return;
      // no llegó a abrir con la ruta nueva: probar enseguida la vieja (y viceversa la próxima vez)
      if (!abrio) { ruta = ruta === '/api/v1/ws' ? '/api/ws' : '/api/v1/ws'; if (ruta === '/api/ws') { timer = setTimeout(conectar, 300); return; } }
      timer = setTimeout(conectar, reintento); reintento = Math.min(reintento * 2, 30000);
    };
  }
  function enviar(o) {
    if (!clave()) return false;
    const s = JSON.stringify(o);
    if (listo && ws) ws.send(s);
    else { cola.push(s); if (cola.length > 6) cola.shift(); conectar(); }
    return true;
  }
  const seg = (s, d) => Math.max(1, Math.min(86400, Math.round(+s || d)));
  // ¿Dragetube 0.9.3 o más nuevo? (trae la luz en el estado). Sin estado todavía, se asume que sí.
  const nuevo = () => !estado || 'luz' in estado || (estado.apiVersion || 0) >= 1;
  // solo pide filtros que el avatar tiene
  const tiene = (n) => !!estado && (estado.filtros || []).some((f) => f.nombre.toLowerCase() === n.toLowerCase());

  function filtro(nombre, segundos) {
    if (!nombre || (estado && !tiene(nombre))) return false;
    return enviar({ tipo: 'filtro', valor: nombre, segundos: seg(segundos, 10) });
  }
  const emote = (valor) => enviar({ tipo: 'emote', valor });
  const expresion = (valor, segundos) => enviar({ tipo: 'expresion', valor, ...(segundos ? { segundos: seg(segundos) } : {}) });

  /* --- 0.9.3: luz, texturas, mover el avatar, macros --- */
  // o: { color, direccion, altura, intensidad, sombra, segundos }  (lo que no se manda queda como está)
  function luz(o = {}) {
    const p = { tipo: 'luz', valor: o.valor || 'on' };
    for (const k of ['direccion', 'altura', 'intensidad', 'sombra', 'sombra_opacidad', 'sombra_largo', 'sombra_desenfoque', 'sombra_color']) if (o[k] != null) p[k] = o[k];
    if (o.color) p.color = String(o.color).replace('#', '');
    if (o.segundos) p.segundos = seg(o.segundos);
    return enviar(p);
  }
  const luzNormal = () => enviar({ tipo: 'luz', valor: 'ajustes' });
  // o: { valor: grano|papel|lienzo|metal|marmol|nubes|azar|quitar, intensidad, mezcla, tamano, velocidad, direccion, color, segundos }
  function textura(o = {}) {
    const p = { tipo: 'textura', valor: o.valor || 'azar' };
    for (const k of ['intensidad', 'mezcla', 'tamano', 'velocidad', 'direccion']) if (o[k] != null) p[k] = o[k];
    if (o.color) p.color = String(o.color).replace('#', '');
    if (o.segundos) p.segundos = seg(o.segundos);
    return enviar(p);
  }
  // o: { valor: centro|izquierda|...|volver|<lugar guardado>, escena, x, y, escala, rotar, espejo, segundos }
  function lugar(o = {}) {
    const p = { tipo: 'lugar', valor: o.valor || 'volver' };
    for (const k of ['escena', 'x', 'y', 'escala', 'rotar', 'espejo']) if (o[k] != null) p[k] = o[k];
    if (o.segundos) p.segundos = seg(o.segundos);
    return enviar(p);
  }
  // pasos: [{ tipo:'emote', valor:'saltito' }, { esperar: 1.5 }, ...]  (máx. 40 pasos)
  const macro = (pasos) => Array.isArray(pasos) && pasos.length ? enviar({ tipo: 'macro', pasos: pasos.slice(0, 40) }) : false;
  const cancelarMacros = () => enviar({ tipo: 'macro', valor: 'cancelar' });

  // color (hex) → filtro rápido más parecido; verdes, blancos y grises no cambian a Orion
  function filtroDeColor(hex) {
    const m = String(hex || '').replace('#', '').match(/^([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return null;
    let h = m[1]; if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    if (max < .15 || d / max < .25) return null;
    let hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hue = (hue * 60 + 360) % 360;
    if (hue < 14 || hue >= 340) return 'Rojo';
    if (hue < 36) return 'Naranja';
    if (hue < 65) return 'Amarillo';
    if (hue < 160) return null; // lima y verde: el color de siempre
    if (hue < 255) return 'Azul';
    if (hue < 300) return 'Violeta';
    return 'Rosa';
  }
  /* --- temas: luz + textura (+ emotes) en una sola macro; cada pieza vuelve sola a como estaba --- */
  const limpio = (o) => { const p = {}; for (const [k, v] of Object.entries(o)) if (v != null) p[k] = k === 'color' || k === 'sombra_color' ? String(v).replace('#', '') : v; return p; };
  function tema(t, segundos) {
    const s = seg(segundos, 10), pasos = [];
    if (t.luz) pasos.push(limpio({ tipo: 'luz', valor: 'on', ...t.luz, segundos: s }));
    if (t.textura) pasos.push(limpio({ tipo: 'textura', ...t.textura, segundos: s }));
    for (const p of t.despues || []) pasos.push(p);
    return macro(pasos);
  }
  // la luz de Dragetube no tiñe sola: se ve sobre una textura. Con nubes suaves del color, Orion sigue verde y el color le cae encima
  const TEMAS = {
    color: (hex) => ({
      luz: { color: hex, intensidad: .6, direccion: 'arriba', altura: 40 },
      textura: { valor: 'nubes', color: hex, intensidad: .22, mezcla: 'luz suave', velocidad: 8, direccion: 0 },
    }),
    apagon: () => ({
      luz: { color: '3a4cff', intensidad: .55, direccion: 'abajo', altura: 20, sombra: 'on', sombra_opacidad: .45, sombra_largo: 40 },
      textura: { valor: 'grano', color: '0b1030', intensidad: .3, mezcla: 'multiplicar', tamano: 96, velocidad: 0 },
    }),
    raid: () => ({
      luz: { color: 'ff3020', intensidad: .65, direccion: 'derecha', altura: 30 },
      textura: { valor: 'nubes', color: 'ff3020', intensidad: .22, mezcla: 'luz suave', velocidad: 30, direccion: 90 },
      despues: [{ tipo: 'emote', valor: 'susto' }],
    }),
  };
  // la nave cambió de color: Orion toma esa luz
  function color(hex, segundos) {
    const f = filtroDeColor(hex);
    if (!f) return false; // verde de siempre: no tocar
    return nuevo() ? tema(TEMAS.color(hex), segundos) : filtro(f, segundos);
  }
  // apagón de la nave: Orion queda en penumbra azul
  function apagon(segundos) {
    return nuevo() ? tema(TEMAS.apagon(), segundos || 20) : filtro('Noche', segundos);
  }
  // arrebato de la IA: un segundo de estática verde sobre Orion, como interferencia
  function glitch() {
    if (!nuevo()) return tiene('Glitch') ? filtro('Glitch', 2) : false;
    return textura({ valor: 'grano', color: '0CEE00', intensidad: .3, mezcla: 'luz suave', tamano: 48, velocidad: 160, segundos: 1 });
  }
  // raid: alarma roja, Orion se asusta y gira
  function raid(segundos) {
    if (nuevo()) return tema(TEMAS.raid(), segundos || 12);
    filtro('Rojo', segundos || 12);
    return emote('susto');
  }

  if (clave()) conectar();

  const api = {
    filtro, emote, expresion, color, apagon, glitch, raid, tema, TEMAS, luz, luzNormal, textura, lugar, macro, cancelarMacros, enviar, filtroDeColor,
    on: (f) => { oyentes.push(f); },
    config: (o) => { over = { ...over, ...o }; estado = null; ruta = '/api/v1/ws'; if (ws) { const w = ws; ws = null; listo = false; w.close(); } conectar(); }
  };
  Object.defineProperty(api, 'conectado', { get: () => listo });
  Object.defineProperty(api, 'estado', { get: () => estado });
  Object.defineProperty(api, 'nuevo', { get: nuevo });
  return api;
})();
