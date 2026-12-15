/* Puente con DrageSound (el reproductor de música): lee lo que está sonando por su API local
   (solo lectura). Lo usan el monitor de música de la nave y la capa "Música".

   Opciones por URL (el panel las agrega; la clave va después del #):
     ?dskey=CLAVE      DrageSound → Ajustes → Perfil → API para desarrolladores. Sin clave no se conecta.
     ?dspuerto=7766    el puerto de DrageSound, si lo cambiaste
     ?demo=1           sin clave, muestra canciones de ejemplo (para las vistas previas)

   Ojo: la página tiene que abrirse como archivo de tu PC (file:///…). Si se abre desde internet,
   el navegador no la deja hablar con programas de la PC. */
window.DrageSound = (function () {
  const q = new URLSearchParams(location.search);
  new URLSearchParams(location.hash.replace(/^#/, '')).forEach((v, k) => q.set(k, v));
  let over = {};
  const opt = (k, d) => (k in over ? over[k] : (q.has(k) && q.get(k) !== '' ? q.get(k) : d));
  const clave = () => String(opt('dskey', '')).trim();
  const API = () => `http://127.0.0.1:${+opt('dspuerto', 7766) || 7766}`;

  let es = null, timer = 0, demoT = 0, conectado = false, estado = null, previoId = null, espera = 5000;
  const oyentes = [];
  const avisar = (tipo, d) => oyentes.forEach((f) => { try { f(tipo, d); } catch (e) {} });

  function recibir(s) {
    estado = s;
    const id = s && s.sonando ? s.sonando.id : null;
    avisar('estado', s);
    if (id !== previoId) { previoId = id; avisar('cancion', s && s.sonando); }
  }

  function conectar() {
    clearTimeout(timer);
    if (es) { es.close(); es = null; }
    if (!clave()) { conectado = false; return; }
    try { es = new EventSource(`${API()}/v1/eventos?clave=${encodeURIComponent(clave())}`); } catch (e) { es = null; return; }
    const este = es;
    es.onopen = () => { conectado = true; espera = 5000; avisar('conexion', true); };
    es.addEventListener('sonando', (e) => { try { recibir(JSON.parse(e.data)); } catch (err) {} });
    es.onerror = () => {
      if (conectado) { conectado = false; avisar('conexion', false); }
      // clave mala (401) o DrageSound cerrado: EventSource se rinde solo, así que reintento a mano
      if (este.readyState === 2) { este.close(); if (es === este) es = null; timer = setTimeout(conectar, espera); espera = Math.min(espera * 2, 60000); }
    };
  }

  // canciones de ejemplo para las vistas previas
  const DEMO = [
    { titulo: 'Señal desde la órbita', artista: 'CAT Studio', album: 'Bitácora', duracion: 184, fuente: 'local', color: [12, 238, 0] },
    { titulo: 'Neón en el hangar', artista: 'Los Tripulantes', album: 'Turno noche', duracion: 203, fuente: 'youtube', color: [255, 45, 143] },
    { titulo: 'Lluvia sobre Firefly', artista: 'Orion & la flota', album: 'Ventanales', duracion: 176, fuente: 'spotify', color: [42, 107, 255] }
  ];
  let demoI = 0;
  function demo() {
    clearTimeout(demoT);
    if (clave() || !opt('demo')) return;
    const c = DEMO[demoI++ % DEMO.length], sig = DEMO[demoI % DEMO.length];
    recibir({ version: 1, sonando: { id: 'demo' + demoI, enlace: null, portada: null, meGusta: true, ...c },
      reproduciendo: true, posicion: 20 + Math.random() * 40, actualizado: Date.now(), velocidad: 1, volumen: .8,
      siguiente: { titulo: sig.titulo, artista: sig.artista }, cola: [] });
    demoT = setTimeout(demo, 14000);
  }

  // posición en vivo, como dice la documentación de DrageSound
  function posicion() {
    if (!estado || !estado.sonando) return 0;
    let p = +estado.posicion || 0;
    if (estado.reproduciendo) p += (Date.now() - (+estado.actualizado || Date.now())) / 1000 * (+estado.velocidad || 1);
    const d = +estado.sonando.duracion || 0;
    return d ? Math.max(0, Math.min(d, p)) : Math.max(0, p);
  }
  function portadaURL(s) {
    s = s || (estado && estado.sonando);
    if (!s || !s.portada || !clave()) return null;
    return `${API()}${s.portada}${s.portada.includes('?') ? '&' : '?'}clave=${encodeURIComponent(clave())}`;
  }
  const tiempo = (seg) => { seg = Math.max(0, Math.floor(seg || 0)); return `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`; };

  setTimeout(() => { if (clave()) conectar(); else demo(); }, 0);

  const api = {
    on: (f) => { oyentes.push(f); if (estado) { try { f('estado', estado); f('cancion', estado.sonando); } catch (e) {} } },
    posicion, portadaURL, tiempo,
    config: (o) => { over = { ...over, ...o }; previoId = null; estado = null; clearTimeout(demoT); conectar(); demo(); }
  };
  Object.defineProperty(api, 'conectado', { get: () => conectado });
  Object.defineProperty(api, 'estado', { get: () => estado });
  Object.defineProperty(api, 'sonando', { get: () => (estado && estado.sonando) || null });
  Object.defineProperty(api, 'reproduciendo', { get: () => !!(estado && estado.sonando && estado.reproduciendo) });
  return api;
})();
