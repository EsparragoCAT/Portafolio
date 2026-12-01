/* Puente con Dragetube (el programa del PNGTuber): la nave le pide a Orion filtros rápidos y emotes
   por la API local de Dragetube, así queda iluminado igual que la habitación.

   Usa el WebSocket de la API (la API por HTTP no acepta pedidos desde una página web).
   Opciones por URL (el panel las agrega a la URL de "Fondo: la nave"):
     ?dtkey=CLAVE      la clave de Dragetube → Ajustes → OBS y conexión → API local. Sin clave no hace nada.
     ?dtpuerto=7777    el puerto de Dragetube, si lo cambiaste
   En Dragetube tienen que estar prendidos el addon Stream y la API local, y "Mi avatar" tiene que tener
   estos filtros rápidos: Noche, Glitch, Rojo, Azul, Violeta, Rosa, Naranja y Amarillo. */
window.Dragetube = (function () {
  const q = new URLSearchParams(location.search);
  // lo que va después del # (token, clave de Dragetube) también cuenta, y no sale de la PC: el servidor nunca lo recibe
  new URLSearchParams(location.hash.replace(/^#/, '')).forEach((v, k) => q.set(k, v));
  let over = {};
  const opt = (k, d) => (k in over ? over[k] : (q.has(k) && q.get(k) !== '' ? q.get(k) : d));
  const clave = () => String(opt('dtkey', '')).trim();
  let ws = null, listo = false, reintento = 2000, timer = 0, estado = null;
  const cola = [], oyentes = [];
  const avisar = (m) => oyentes.forEach((f) => { try { f(m); } catch (e) {} });

  function conectar() {
    clearTimeout(timer);
    if (!clave() || ws) return;
    try {
      ws = new WebSocket(`ws://127.0.0.1:${+opt('dtpuerto', 7777) || 7777}/api/ws?key=${encodeURIComponent(clave())}`);
    } catch (e) { ws = null; return; }
    const este = ws;
    ws.onopen = () => { listo = true; reintento = 2000; while (cola.length) este.send(cola.shift()); avisar({ evento: 'conectado' }); };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.evento === 'estado' && m.estado) estado = m.estado;
      avisar(m);
    };
    ws.onerror = () => {};
    ws.onclose = () => {
      if (ws === este) { ws = null; listo = false; }
      avisar({ evento: 'desconectado' });
      if (clave()) { timer = setTimeout(conectar, reintento); reintento = Math.min(reintento * 2, 30000); }
    };
  }
  function enviar(o) {
    if (!clave()) return false;
    const s = JSON.stringify(o);
    if (listo && ws) ws.send(s);
    else { cola.push(s); if (cola.length > 6) cola.shift(); conectar(); }
    return true;
  }
  // solo pide filtros que el avatar tiene (si todavía no llegó el estado, lo intenta igual)
  const tiene = (n) => !estado || (estado.filtros || []).some((f) => f.nombre.toLowerCase() === n.toLowerCase());
  function filtro(nombre, segundos) {
    if (!nombre || !tiene(nombre)) return false;
    return enviar({ tipo: 'filtro', valor: nombre, segundos: Math.max(1, Math.min(86400, Math.round(segundos || 10))) });
  }
  const emote = (valor) => enviar({ tipo: 'emote', valor });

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
  const color = (hex, segundos) => { const f = filtroDeColor(hex); return f ? filtro(f, segundos) : false; };

  if (clave()) conectar();

  const api = {
    filtro, emote, color, enviar, filtroDeColor,
    on: (f) => { oyentes.push(f); },
    config: (o) => { over = { ...over, ...o }; estado = null; if (ws) { const w = ws; ws = null; listo = false; w.close(); } conectar(); }
  };
  Object.defineProperty(api, 'conectado', { get: () => listo });
  Object.defineProperty(api, 'estado', { get: () => estado });
  return api;
})();
