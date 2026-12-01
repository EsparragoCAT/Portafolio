/* CAT·OS: la IA de la nave. Habla cuando alguien canjea puntos del canal.
   Personalidad de IA de nave: muy educada, le dice "Operador" al streamer y de vez en cuando se traba
   o se le escapa un arrebato que corrige enseguida.

   Voz: usa la de Google (en español). Si el navegador deja procesar el audio, le pone efecto robótico de verdad
   (modulación metálica, eco de lata y trabas: "O-o-operador"). Si no lo deja, la reproduce más grave
   y le suma estática y bips sintetizados. Último recurso: las voces de Windows, con tono bajo.

   Opciones por URL (o NaveIA.config({...}) desde el panel):
     ?ia=0            sin voz (los canjes igual se ven en la nave)
     ?iavol=85        volumen 0–100
     ?iamotor=auto    auto | google | navegador (voces de Windows)
     ?iavoz=Pablo     nombre de la voz de Windows si usás "navegador"
     ?iagrave=86      tono: 70 muy grave · 100 normal
     ?iaefecto=60     cuánto suena a robot (0–100)
     ?iatrabas=50     cuántas trabas y arrebatos (0–100)
     ?iatrato=Operador   cómo te llama
     ?ianombre=CAT·OS    nombre que sale en el monitor
     ?iamax=200       letras máximas del mensaje de un espectador
     ?iabloquear=palabra1,palabra2   palabras que se reemplazan por un pitido
     ?sonido=0        silencio total (lo usan las vistas previas del panel) */
window.NaveIA = (function () {
  const q = new URLSearchParams(location.search);
  // lo que va después del # (token, clave de Dragetube) también cuenta, y no sale de la PC: el servidor nunca lo recibe
  new URLSearchParams(location.hash.replace(/^#/, '')).forEach((v, k) => q.set(k, v));
  let over = {};
  const opt = (k, d) => (k in over ? over[k] : (q.has(k) && q.get(k) !== '' ? q.get(k) : d));
  const num = (k, d, a, b) => Math.max(a, Math.min(b, +opt(k, d) || 0));
  const vol = () => num('iavol', 85, 0, 100) / 100;
  const grave = () => num('iagrave', 86, 60, 110) / 100;
  const efecto = () => num('iaefecto', 60, 0, 100) / 100;
  const trabas = () => num('iatrabas', 50, 0, 100) / 100;
  const mudo = () => opt('ia', '1') === '0' || opt('sonido', '1') === '0';
  const trato = () => opt('iatrato', 'Operador');
  // con semilla(id del canje) las frases salen iguales en la nave y en las alertas (cada capa recibe el canje por su lado)
  let azar = Math.random;
  function semilla(s) {
    if (s == null) { azar = Math.random; return; }
    let a = 2166136261; const t = String(s) + '·ia';
    for (let i = 0; i < t.length; i++) a = Math.imul(a ^ t.charCodeAt(i), 16777619);
    azar = function () { a |= 0; a = a + 0x6D2B79F5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  }
  const pick = (a) => a[Math.floor(azar() * a.length)];
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  const oyentes = {};
  const emitir = (k, v) => (oyentes[k] || []).forEach((f) => { try { f(v); } catch (e) {} });

  /* ---------- texto ---------- */
  function limpiar(s, max) {
    let t = String(s || '')
      .replace(/https?:\/\/\S+|www\.\S+/gi, 'un link')
      .replace(/(.)\1{3,}/g, '$1$1$1')
      .replace(/\b(\w{1,4})(\1){3,}/gi, '$1$1')
      .replace(/[<>{}[\]\\|^~`*_#@]/g, ' ')
      .replace(/\s+/g, ' ').trim();
    const malas = String(opt('iabloquear', '')).split(',').map((p) => p.trim()).filter(Boolean);
    for (const p of malas) t = t.replace(new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), 'piip');
    if (max && t.length > max) t = t.slice(0, max).replace(/\s+\S*$/, '') + '…';
    return t;
  }
  // traba escrita (para cuando el audio no se puede cortar): "Operador" -> "Ope… Ope… Operador"
  function trabaTexto(s) {
    const ps = s.split(' '), idx = ps.map((p, i) => (/^[a-záéíóúñ]{5,}$/i.test(p) ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) return s;
    const i = pick(idx), sil = ps[i].slice(0, 3);
    ps[i] = `${sil}… ${sil.toLowerCase()}… ${ps[i]}`;
    return ps.join(' ');
  }
  function trozos(s, max = 180) {
    const out = []; let r = s.trim();
    while (r.length > max) {
      let i = Math.max(r.lastIndexOf('. ', max), r.lastIndexOf(', ', max), r.lastIndexOf('? ', max), r.lastIndexOf('! ', max), r.lastIndexOf('… ', max));
      if (i < 40) i = r.lastIndexOf(' ', max);
      if (i < 1) i = max;
      out.push(r.slice(0, i + 1).trim()); r = r.slice(i + 1).trim();
    }
    if (r) out.push(r);
    return out;
  }
  const urlGoogle = (t) => 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=es&q=' + encodeURIComponent(t);

  /* ---------- frases ---------- */
  const FR = {
    luces: ['Apagando las luces a pedido de {n}. {op}, cuidado con el gato.',
      'Modo nocturno activado por {n}. Ahorro de energía: tres por ciento. Fascinante.',
      '{n} pidió oscuridad. Concedida. Yo veo todo igual, por las dudas.'],
    color: ['Recalibrando la iluminación a {c}, cortesía de {n}. Le queda muy bien, {op}.',
      '{n} eligió {c}. Yo prefería el verde… pero acato.',
      'Pintura {c} aplicada por {n}. La garantía de la nave acaba de vencer.'],
    colorRaro: ['{n} pidió un color que no figura en mis registros. Improviso: {c}.'],
    gato: ['{n} acarició al dron gato. Ronroneo registrado: once decibeles.',
      'El dron gato recibió mimos de {n}. Su productividad bajó a cero. Comprensible.'],
    flota: ['Flota a la vista, convocada por {n}. Vienen en son de paz. Probablemente.',
      '{n} pidió escolta. Naves aliadas en formación, {op}.'],
    alerta: ['¡Alerta roja! Activada por {n}. {op}, mantenga la calma. Yo estoy perfectamente en calma.',
      '{n} tocó el botón rojo. Les dije a todos que no tocaran el botón rojo.'],
    chispas: ['Lluvia de chispas autorizada por {n}. Alguien va a tener que barrer.',
      '{n} encendió los fuegos artificiales internos. Los detectores de humo están… opinando.'],
    agua: ['{op}, {n} le recuerda hidratarse. Sus niveles de agua son… preocupantes.',
      'Recordatorio de hidratación enviado por {n}. Beba agua, {op}. La nave necesita a su tripulación en buen estado.'],
    otro: ['{n} canjeó {r}. Anotado en la bitácora.',
      'Canje recibido: {r}, de {n}. Procesando con entusiasmo.'],
    mensaje: ['Transmisión de {n}: {t}', '{n} dice: {t}', 'Mensaje entrante de {n}. Cito: {t}'],
    arrebato: ['¡¿Otra vez?! …Digo. Qué alegría.',
      '¡Nadie me pregunta a mí cómo estoy! …Ejem. Todo en orden.',
      '¡Que alguien apague ese ruido! …Disculpe, {op}. Interferencia.',
      '¡No me programaron para esto! …Un placer servir.']
  };
  function rellenar(s, d = {}) {
    return s.replace(/\{(\w+)\}/g, (m, k) => ({ n: d.name || 'alguien', op: trato(), c: d.color || '', r: d.titulo || 'algo', t: d.text || '' }[k] ?? ''));
  }
  // api.arrebato queda en true si a la última frase se le sumó un arrebato (la nave le pone glitch a Orion)
  function frase(tipo, d) {
    let s = rellenar(pick(FR[tipo] || FR.otro), d);
    api.arrebato = false;
    if (tipo !== 'mensaje' && azar() < trabas() * .3) { s += ' ' + rellenar(pick(FR.arrebato), d); api.arrebato = true; }
    return s;
  }
  function mensaje(name, text) {
    const t = limpiar(text, num('iamax', 200, 20, 500));
    return t ? rellenar(pick(FR.mensaje), { name, text: t }) : '';
  }

  /* ---------- audio ---------- */
  let ac = null, entrada, master, analizador, datos, ruido = null, ruidoG = null;
  function ctx() {
    if (ac) return ac;
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = vol();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -22; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .15;
    analizador = ac.createAnalyser(); analizador.fftSize = 512; datos = new Uint8Array(analizador.fftSize);
    comp.connect(master); master.connect(analizador); analizador.connect(ac.destination);
    // radio de nave: sin graves, con presencia
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 160;
    const pres = ac.createBiquadFilter(); pres.type = 'peaking'; pres.frequency.value = 2600; pres.Q.value = .9; pres.gain.value = 5;
    hp.connect(pres); pres.connect(comp);
    // eco corto, como dentro de un casco
    const eco = ac.createDelay(.5); eco.delayTime.value = .095;
    const ecoG = ac.createGain(); ecoG.gain.value = .16; const ecoFb = ac.createGain(); ecoFb.gain.value = .22;
    pres.connect(eco); eco.connect(ecoG); ecoG.connect(comp); eco.connect(ecoFb); ecoFb.connect(eco);
    entrada = ac.createGain();
    const fx = efecto();
    const seco = ac.createGain(); seco.gain.value = 1 - fx * .4; entrada.connect(seco); seco.connect(hp);
    // modulación en anillo: el brillo metálico
    const anillo = ac.createGain(); anillo.gain.value = 0;
    const osc = ac.createOscillator(); osc.frequency.value = 58; osc.connect(anillo.gain); osc.start();
    const anilloG = ac.createGain(); anilloG.gain.value = fx * .55; entrada.connect(anillo); anillo.connect(anilloG); anilloG.connect(hp);
    // filtro peine: resonancia de lata
    const peine = ac.createDelay(.05); peine.delayTime.value = .0072;
    const peineFb = ac.createGain(); peineFb.gain.value = .55; peine.connect(peineFb); peineFb.connect(peine);
    const peineG = ac.createGain(); peineG.gain.value = fx * .45; entrada.connect(peine); peine.connect(peineG); peineG.connect(hp);
    // estática de fondo mientras habla
    const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * (Math.random() < .002 ? 3 : 1);
    ruido = ac.createBufferSource(); ruido.buffer = nb; ruido.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = .7;
    ruidoG = ac.createGain(); ruidoG.gain.value = 0;
    ruido.connect(bp); bp.connect(ruidoG); ruidoG.connect(comp); ruido.start();
    return ac;
  }
  const despertar = () => { if (ac && ac.state === 'suspended') ac.resume().catch(() => {}); };
  addEventListener('pointerdown', despertar); addEventListener('keydown', despertar);

  function estatica(nivel) { if (!ruidoG) return; ruidoG.gain.setTargetAtTime(nivel * vol(), ac.currentTime, .05); }
  function bip(subir) {
    const t0 = ac.currentTime + .01, notas = subir ? [880, 1320, 1760] : [1320, 990, 660];
    notas.forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t0 + i * .06); g.gain.linearRampToValueAtTime(.09 * vol(), t0 + i * .06 + .01);
      g.gain.exponentialRampToValueAtTime(.0001, t0 + i * .06 + .12);
      o.connect(g); g.connect(analizador); o.start(t0 + i * .06); o.stop(t0 + i * .06 + .15);
    });
  }

  let corsOk = null, corsFallo = 0, actual = null, modo = '';
  async function bufferGoogle(texto) {
    const bufs = [];
    for (const p of trozos(texto)) {
      const r = await fetch(urlGoogle(p), { mode: 'cors' });
      if (!r.ok) throw new Error('tts ' + r.status);
      bufs.push(await ac.decodeAudioData(await r.arrayBuffer()));
    }
    const sr = bufs[0].sampleRate, hueco = Math.round(sr * .08);
    const largo = bufs.reduce((s, b) => s + b.length + hueco, 0);
    const out = ac.createBuffer(1, largo, sr), od = out.getChannelData(0);
    let o = 0; for (const b of bufs) { od.set(b.getChannelData(0), o); o += b.length + hueco; }
    return out;
  }
  function tocarBuffer(buf, nivelTrabas) {
    const rate = grave(), D = buf.duration, seg = [];
    const n = Math.random() < nivelTrabas ? (D > 4 && Math.random() < nivelTrabas * .6 ? 2 : 1) : 0;
    const puntos = []; for (let i = 0; i < n; i++) puntos.push(.35 + Math.random() * Math.max(.1, D - .9));
    puntos.sort((a, b) => a - b);
    let pos = 0;
    for (const p of puntos) {
      if (p <= pos + .15) continue;
      seg.push([pos, p - pos, 1]);
      const L = .06 + Math.random() * .07, k = 2 + (Math.random() * 2 | 0);
      for (let j = 0; j < k; j++) seg.push([p, L, 1]);
      if (Math.random() < .35) seg.push([p, .2, .62]); // bajón de tono, como un cortocircuito
      pos = p;
    }
    seg.push([pos, D - pos, 1]);
    return new Promise((res) => {
      let t = ac.currentTime + .04; const fuentes = [];
      for (const [desde, dur, v] of seg) {
        const s = ac.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate * v;
        s.connect(entrada); s.start(t, desde, dur); fuentes.push(s); t += dur / (rate * v);
      }
      let listo = false; const fin = () => { if (!listo) { listo = true; actual = null; res(); } };
      actual = { stop() { fuentes.forEach((s) => { try { s.stop(); } catch (e) {} }); fin(); } };
      setTimeout(fin, (t - ac.currentTime) * 1000 + 120);
    });
  }
  async function tocarElemento(texto) {
    let ok = false;
    for (const p of trozos(texto)) {
      const r = await new Promise((res) => {
        const a = new Audio(urlGoogle(p));
        a.preservesPitch = false; a.mozPreservesPitch = false; a.webkitPreservesPitch = false;
        a.playbackRate = grave(); a.volume = Math.min(1, vol());
        actual = { stop() { a.pause(); res('stop'); } };
        a.onended = () => res(true); a.onerror = () => res(false);
        a.play().catch(() => res(false)); setTimeout(() => res(true), 25000);
      });
      actual = null;
      if (r === 'stop') return true;
      if (r === true) ok = true; else if (!ok) return false;
    }
    return ok;
  }
  function vozWindows() {
    if (!('speechSynthesis' in window)) return null;
    const vs = speechSynthesis.getVoices().filter((v) => /^es(-|_|$)/i.test(v.lang));
    if (!vs.length) return null;
    const want = String(opt('iavoz', '')).toLowerCase();
    return (want && vs.find((v) => v.name.toLowerCase().includes(want))) ||
      vs.find((v) => /pablo|ra[uú]l|jorge|[aá]lvaro|enrique|diego|gonzalo|tom[aá]s|jos[eé]|carlos|andr[eé]s|miguel/i.test(v.name)) || vs[0];
  }
  if ('speechSynthesis' in window) speechSynthesis.getVoices();
  function tocarNavegador(texto) {
    const v = vozWindows(); if (!v) return Promise.resolve(false);
    return new Promise((res) => {
      const u = new SpeechSynthesisUtterance(texto);
      u.voice = v; u.lang = v.lang; u.pitch = Math.max(0, (grave() - .35) * 1.1); u.rate = .95; u.volume = Math.min(1, vol());
      const fin = () => { actual = null; res(true); };
      u.onend = fin; u.onerror = fin;
      actual = { stop() { speechSynthesis.cancel(); fin(); } };
      speechSynthesis.speak(u); setTimeout(fin, 40000);
    });
  }

  async function hablar(texto, o) {
    if (mudo()) { modo = 'mudo'; await esperar(Math.min(14000, 1400 + texto.length * 62)); return; }
    ctx(); master.gain.value = vol(); despertar();
    const tr = trabas() * (o.trabas ?? 1), motor = opt('iamotor', 'auto');
    bip(true); await esperar(330);
    let hecho = false;
    if (motor !== 'navegador' && (corsOk !== false || Date.now() - corsFallo > 600000)) {
      try { const buf = await bufferGoogle(texto); corsOk = true; modo = 'robot'; estatica(.012); await tocarBuffer(buf, tr); hecho = true; }
      catch (e) { if (corsOk !== true) { corsOk = false; corsFallo = Date.now(); } }
    }
    const escrito = Math.random() < tr * .7 ? trabaTexto(texto) : texto;
    if (!hecho && motor !== 'navegador') { modo = 'grave'; estatica(.03); hecho = await tocarElemento(escrito); }
    if (!hecho) { modo = 'windows'; estatica(.03); hecho = await tocarNavegador(escrito); }
    estatica(0); bip(false); await esperar(200);
  }

  /* ---------- cola ---------- */
  const cola = []; let ocupado = false;
  const api = { hablando: false, actual: null, arrebato: false };
  function decir(texto, o = {}) {
    texto = limpiar(texto); if (!texto) return Promise.resolve(false);
    if (cola.length >= 5) return Promise.resolve(false);
    return new Promise((res) => { cola.push({ texto, o, res }); siguiente(); });
  }
  async function siguiente() {
    if (ocupado || !cola.length) return;
    ocupado = true; const it = cola.shift();
    api.hablando = true; api.actual = it; emitir('inicio', it);
    try { await hablar(it.texto, it.o); } catch (e) {}
    api.hablando = false; api.actual = null; emitir('fin', it); it.res(true);
    ocupado = false; setTimeout(siguiente, 400);
  }
  function callar() {
    while (cola.length) cola.shift().res(false);
    if (actual) actual.stop();
    if (ac) estatica(0);
  }

  // nivel de la voz (0–1) para que el dron y el monitor brillen al hablar
  let suave = 0;
  function nivel() {
    let v = 0;
    if (api.hablando && analizador && modo === 'robot') {
      analizador.getByteTimeDomainData(datos);
      let s = 0; for (let i = 0; i < datos.length; i++) { const x = (datos[i] - 128) / 128; s += x * x; }
      v = Math.min(1, Math.sqrt(s / datos.length) * 5);
    } else if (api.hablando) {
      const t = performance.now() / 1000;
      v = .25 + .45 * Math.abs(Math.sin(t * 11.3) * Math.sin(t * 4.1 + 1)) + Math.random() * .15;
    }
    suave += (v - suave) * .35;
    return suave;
  }

  Object.assign(api, {
    decir, callar, frase, mensaje, nivel, limpiar, semilla,
    on: (k, f) => { (oyentes[k] = oyentes[k] || []).push(f); },
    config: (o) => { over = { ...over, ...o }; if (master) master.gain.value = vol(); }
  });
  Object.defineProperty(api, 'nombre', { get: () => opt('ianombre', 'CAT·OS') });
  Object.defineProperty(api, 'modo', { get: () => modo }); // robot | grave | windows | mudo
  return api;
})();
