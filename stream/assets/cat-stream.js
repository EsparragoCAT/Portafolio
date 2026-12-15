/* CAT Stream: cliente compartido de los overlays.
   - Chat de Twitch por IRC anónimo (no hace falta login): mensajes, subs, regalos, bits y raids.
   - Follows por EventSub, solo si la URL trae ?cid= (Client ID) y ?token= (se consiguen en el panel).
   - Pruebas: ?demo=1 repite eventos de ejemplo; el panel manda pruebas por postMessage;
     en tu propio chat, "!test" o "!test sub|gift|giftbomb|bits|raid|follow" dispara una alerta (solo vos o mods).
   - Puntos del canal: con el mismo token (permiso channel:read:redemptions) llega un evento 'canje' por cada recompensa
     canjeada: { titulo, name, text, costo }. "!canje luces" (o hablar, color rojo, gato, flota, alerta, chispas, agua)
     simula uno, y "!callar" corta la voz de la nave (solo vos o mods).
   - "!viendo Título | Canal" cambia el título del marco de reacción (solo vos o mods). */
window.CAT = (function () {
  const q = new URLSearchParams(location.search);
  // lo que va después del # (token, clave de Dragetube) también cuenta, y no sale de la PC: el servidor nunca lo recibe
  new URLSearchParams(location.hash.replace(/^#/, '')).forEach((v, k) => q.set(k, v));
  const opt = (k, d) => (q.has(k) && q.get(k) !== '' ? q.get(k) : d);
  const subs = {};
  const on = (type, fn) => { (subs[type] = subs[type] || []).push(fn); };
  const emit = (type, ev) => { (subs[type] || []).forEach((f) => f(ev)); (subs['*'] || []).forEach((f) => f(type, ev)); };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- IRC ---------- */
  function parseTags(raw) {
    const t = {};
    for (const part of raw.split(';')) {
      const i = part.indexOf('=');
      const k = i < 0 ? part : part.slice(0, i);
      const v = i < 0 ? '' : part.slice(i + 1).replace(/\\s/g, ' ').replace(/\\:/g, ';').replace(/\\\\/g, '\\').replace(/\\r/g, '').replace(/\\n/g, '');
      t[k] = v;
    }
    return t;
  }
  function parseLine(line) {
    let rest = line, tags = {}, prefix = '';
    if (rest[0] === '@') { const i = rest.indexOf(' '); tags = parseTags(rest.slice(1, i)); rest = rest.slice(i + 1); }
    if (rest[0] === ':') { const i = rest.indexOf(' '); prefix = rest.slice(1, i); rest = rest.slice(i + 1); }
    const ti = rest.indexOf(' :');
    const trailing = ti >= 0 ? rest.slice(ti + 2) : '';
    const parts = (ti >= 0 ? rest.slice(0, ti) : rest).split(' ');
    return { tags, prefix, command: parts[0], params: parts.slice(1), trailing };
  }
  const badgesOf = (t) => (t.badges || '').split(',').filter(Boolean).map((b) => b.split('/')[0]);
  const nameOf = (m) => m.tags['display-name'] || (m.prefix.split('!')[0]) || 'alguien';

  function handle(m) {
    const t = m.tags;
    if (m.command === 'PRIVMSG') {
      let text = m.trailing;
      let action = false;
      if (text.startsWith('\u0001ACTION ') && text.endsWith('\u0001')) { text = text.slice(8, -1); action = true; }
      const badges = badgesOf(t);
      const msg = { id: t.id, userId: t['user-id'], name: nameOf(m), color: t.color, badges, emotes: t.emotes || '', text, action, bits: +t.bits || 0 };
      // comandos de prueba: solo el dueño del canal o mods
      const boss = badges.includes('broadcaster') || badges.includes('moderator');
      const cmd = text.trim().toLowerCase().match(/^!test(?:\s+(\w+))?$/);
      if (boss && cmd) { emit('alert', demo(cmd[1] || 'sub')); return; }
      const cj = text.trim().match(/^!canje\s+(\S+)(?:\s+(.+))?$/i);
      if (boss && cj) { emit('canje', demoCanje(cj[1].toLowerCase(), cj[2], t.id)); return; }
      if (boss && /^!(callar|silencio|skip)(\s|$)/i.test(text.trim())) { emit('callar', {}); return; }
      // marco de reacción: "!viendo Título del video | Canal" cambia lo que dice; "!viendo" solo lo borra
      const vi = text.trim().match(/^!viendo(?:\s+(.*))?$/i);
      if (boss && vi) { const [titulo, de] = (vi[1] || '').split('|').map((s) => s.trim()); emit('viendo', { titulo: titulo || '', de: de || '' }); return; }
      emit('chat', msg);
      if (msg.bits) emit('alert', { type: 'bits', name: msg.name, amount: msg.bits, text: text.replace(/\b[a-z]+\d+\b/gi, '').trim() });
      return;
    }
    if (m.command === 'USERNOTICE') {
      const id = t['msg-id'], name = nameOf(m);
      const months = +t['msg-param-cumulative-months'] || 1, plan = t['msg-param-sub-plan'] || '1000';
      const tier = plan === 'Prime' ? 'Prime' : plan === '3000' ? 'Nivel 3' : plan === '2000' ? 'Nivel 2' : 'Nivel 1';
      if (id === 'sub' || id === 'resub') emit('alert', { type: 'sub', name, months, tier, text: m.trailing });
      else if (id === 'subgift' || id === 'anonsubgift') emit('alert', { type: 'gift', name: id === 'anonsubgift' ? 'Anónimo' : name, to: t['msg-param-recipient-display-name'] || 'alguien', tier });
      else if (id === 'submysterygift' || id === 'anonsubmysterygift') emit('alert', { type: 'giftbomb', name: id.startsWith('anon') ? 'Anónimo' : name, count: +t['msg-param-mass-gift-count'] || 1, tier });
      else if (id === 'raid') emit('alert', { type: 'raid', name: t['msg-param-displayName'] || name, viewers: +t['msg-param-viewerCount'] || 0 });
      if (m.trailing) emit('chat', { id: t.id, name, color: t.color, badges: badgesOf(t), emotes: t.emotes || '', text: m.trailing, system: true });
      return;
    }
    if (m.command === 'CLEARMSG') emit('clear', { id: t['target-msg-id'] });
    else if (m.command === 'CLEARCHAT') emit('clear', { userId: t['target-user-id'] || null });
  }

  let ws = null, retry = 1000;
  function connectChat(channel) {
    channel = String(channel || '').toLowerCase().replace(/^#/, '').trim();
    if (!channel) { emit('status', 'sin canal'); return; }
    ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443');
    ws.onopen = () => {
      ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
      ws.send('PASS SCHMOOPIIE');
      ws.send('NICK justinfan' + Math.floor(10000 + Math.random() * 80000));
      ws.send('JOIN #' + channel);
    };
    ws.onmessage = (e) => {
      for (const line of String(e.data).split('\r\n')) {
        if (!line) continue;
        if (line.startsWith('PING')) { ws.send('PONG :tmi.twitch.tv'); continue; }
        const m = parseLine(line);
        if (m.command === 'JOIN') { retry = 1000; emit('status', 'conectado a #' + channel); }
        handle(m);
      }
    };
    ws.onclose = () => { emit('status', 'reconectando…'); setTimeout(() => connectChat(channel), retry); retry = Math.min(retry * 2, 30000); };
  }

  /* ---------- follows y puntos del canal (EventSub) ----------
     Solo se suscribe a lo que la página escucha (Twitch permite 3 conexiones por token: alertas, barra y la nave). */
  async function connectEventSub(cid, token) {
    const H = { 'Client-Id': cid, Authorization: 'Bearer ' + token };
    let uid;
    try {
      const r = await fetch('https://api.twitch.tv/helix/users', { headers: H });
      if (!r.ok) throw new Error(r.status);
      uid = (await r.json()).data[0].id;
    } catch (e) { emit('status', 'twitch: token inválido o vencido'); return; }
    const quiero = [];
    if (subs.alert) quiero.push(['channel.follow', '2', { broadcaster_user_id: uid, moderator_user_id: uid }, 'follows']);
    if (subs.canje) quiero.push(['channel.channel_points_custom_reward_redemption.add', '1', { broadcaster_user_id: uid }, 'puntos del canal']);
    if (!quiero.length) return;
    const open = (url) => {
      const es = new WebSocket(url);
      es.onmessage = async (e) => {
        const m = JSON.parse(e.data), kind = m.metadata && m.metadata.message_type;
        if (kind === 'session_welcome') {
          if (url !== 'wss://eventsub.wss.twitch.tv/ws') return; // reconexión: las suscripciones siguen
          const ok = [], mal = [];
          for (const [type, version, condition, nombre] of quiero) {
            const r = await fetch('https://api.twitch.tv/helix/eventsub/subscriptions', {
              method: 'POST', headers: { ...H, 'Content-Type': 'application/json' },
              body: JSON.stringify({ type, version, condition, transport: { method: 'websocket', session_id: m.payload.session.id } })
            }).catch(() => null);
            (r && r.ok ? ok : mal).push(nombre);
          }
          if (ok.length) emit('status', ok.join(' y ') + ' conectados');
          if (mal.length) emit('status', mal.join(' y ') + ': sin permiso (volvé a tocar Conectar en el panel)');
        } else if (kind === 'notification') {
          const ty = m.payload.subscription.type, ev = m.payload.event;
          if (ty === 'channel.follow') emit('alert', { type: 'follow', name: ev.user_name });
          else if (ty.startsWith('channel.channel_points_custom_reward_redemption')) {
            emit('canje', { titulo: ev.reward.title, id: ev.reward.id, rid: ev.id, costo: ev.reward.cost, name: ev.user_name, text: ev.user_input || '' });
          }
        } else if (kind === 'session_reconnect') {
          open(m.payload.session.reconnect_url);
          setTimeout(() => es.close(), 1000);
        }
      };
      es.onclose = (e) => { if (e.code !== 1000) setTimeout(() => open('wss://eventsub.wss.twitch.tv/ws'), 5000); };
    };
    open('wss://eventsub.wss.twitch.tv/ws');
  }

  /* ---------- pruebas ---------- */
  const NAMES = ['NuevoGato', 'PixelFeliz', 'Orion_42', 'MiauMaster', 'Lucecita', 'ByteNegro'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  function demo(type) {
    const n = pick(NAMES);
    switch (type) {
      case 'follow': return { type: 'follow', name: n };
      case 'gift': return { type: 'gift', name: n, to: pick(NAMES), tier: 'Nivel 1' };
      case 'giftbomb': return { type: 'giftbomb', name: n, count: 5, tier: 'Nivel 1' };
      case 'bits': return { type: 'bits', name: n, amount: 500, text: '¡Arriba CAT!' };
      case 'raid': return { type: 'raid', name: n, viewers: 37 };
      default: return { type: 'sub', name: n, months: 6, tier: 'Nivel 1', text: 'Seis meses con el gato' };
    }
  }
  // canjes de prueba: el título es el que tendría la recompensa en Twitch
  const CANJES = {
    hablar: ['Hablale a la nave', 'Hola Orion, ¿cómo viene la nave hoy?'], luces: ['Apagar las luces', ''],
    color: ['Pintar la nave', 'violeta'], gato: ['Acariciar al dron gato', ''], flota: ['Llamar a la flota', ''],
    alerta: ['Alerta roja', ''], chispas: ['Lluvia de chispas', ''], agua: ['Hidratate, Orion', '']
  };
  // rid: el id del mensaje de !canje, así cada capa que lo recibe arma el mismo canje (mismo nombre, misma frase)
  function demoCanje(kind, text, rid) {
    if (!kind) kind = pick(Object.keys(CANJES));
    const c = CANJES[kind];
    let h = 0; for (const ch of String(rid || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const name = rid ? NAMES[h % NAMES.length] : pick(NAMES);
    return { titulo: c ? c[0] : kind, name, text: text || (c ? c[1] : ''), costo: 500, rid: rid || 'd' + Date.now() + Math.random() };
  }
  const DEMO_CHAT = [
    'Hola gente, llegué justo', 'ese mod está buenísimo', 'CAT CAT CAT', '¿Qué versión de Minecraft es?',
    'jajaja no puede ser', 'el diseño del overlay 🔥', 'GG', '¿Cuándo sale CATStage?'
  ];
  function demoChat() {
    const badges = [[], ['subscriber'], ['moderator'], ['vip'], ['subscriber'], []][Math.floor(Math.random() * 6)];
    return { id: 'd' + Date.now() + Math.random(), name: pick(NAMES), color: pick(['#0CEE00', '#9dff8a', '#ffd166', '#7ad7ff', '#ff8ab3', '']), badges, emotes: '', text: pick(DEMO_CHAT) };
  }
  // el panel de control manda pruebas a las vistas previas
  window.addEventListener('message', (e) => {
    const d = e.data || {};
    if (d.cat === 'alert') emit('alert', demo(d.kind));
    else if (d.cat === 'chat') emit('chat', demoChat());
    else if (d.cat === 'canje') emit('canje', demoCanje(d.kind, d.text));
  });

  /* ---------- texto con emotes ---------- */
  function renderText(text, emotes) {
    const chars = Array.from(text);
    const ranges = [];
    for (const part of (emotes || '').split('/').filter(Boolean)) {
      const [id, pos] = part.split(':');
      for (const r of (pos || '').split(',')) { const [a, b] = r.split('-').map(Number); ranges.push([a, b, id]); }
    }
    ranges.sort((x, y) => x[0] - y[0]);
    let out = '', i = 0;
    for (const [a, b, id] of ranges) {
      out += esc(chars.slice(i, a).join(''));
      out += `<img class="emote" alt="${esc(chars.slice(a, b + 1).join(''))}" src="https://static-cdn.jtvnw.net/emoticons/v2/${id}/default/dark/2.0">`;
      i = b + 1;
    }
    return out + esc(chars.slice(i).join(''));
  }

  /* ---------- sonidos sintetizados (sin archivos) ---------- */
  let ac = null;
  function blip(notes, wave = 'square', vol = 0.12) {
    if (opt('sonido', '1') === '0') return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = ac.currentTime + 0.02;
      notes.forEach(([f, at, dur]) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = wave; o.frequency.value = f;
        g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(vol * (+opt('volumen', 100) / 100), t0 + at + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
        o.connect(g); g.connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02);
      });
    } catch (e) {}
  }

  /* ---------- sonidos de las alertas (assets/sonidos/<tipo>.ogg) ----------
     ?sonido=0 los apaga · ?volumen=80 · ?snd_sub=https://... reemplaza el de un tipo por otro archivo */
  const cache = {};
  function play(name, gain = 1, fallback) {
    if (opt('sonido', '1') === '0') return;
    const src = opt('snd_' + name, 'assets/sonidos/' + name + '.ogg');
    let a = cache[src];
    if (!a) { a = cache[src] = new Audio(src); a.preload = 'auto'; }
    const node = a.paused ? a : a.cloneNode();
    node.volume = Math.max(0, Math.min(1, gain * (+opt('volumen', 100) / 100)));
    const p = node.play();
    if (p && p.catch) p.catch(() => { if (fallback) blip(fallback); });
  }
  function preload(names) { if (opt('sonido', '1') !== '0') names.forEach((n) => { const s = opt('snd_' + n, 'assets/sonidos/' + n + '.ogg'); if (!cache[s]) { cache[s] = new Audio(s); cache[s].preload = 'auto'; } }); }

  /* ---------- voz (TTS en español) ----------
     ?tts=0 la apaga · ?ttsmotor=auto|navegador|google · ?ttsvol=100 · ?ttsvel=1 · ?ttsvoz=Sabina
     ?ttstipos=follow,sub,gift,giftbomb,bits,raid · ?ttsmax=180 (letras máximas del mensaje del espectador) */
  const ttsOn = () => opt('tts', '1') !== '0';
  const ttsTypes = () => new Set(opt('ttstipos', 'follow,sub,gift,giftbomb,bits,raid').split(','));
  function cleanText(s) {
    return String(s || '')
      .replace(/https?:\/\/\S+|www\.\S+/gi, 'un link')
      .replace(/(.)\1{3,}/g, '$1$1$1')            // aaaaaa -> aaa
      .replace(/\b(\w{1,4})(\1){3,}/gi, '$1$1')     // jajajajaja -> jaja
      .replace(/[<>{}[\]\\|^~`*_#]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function spanishVoice() {
    if (!('speechSynthesis' in window)) return null;
    const vs = speechSynthesis.getVoices().filter((v) => /^es(-|_|$)/i.test(v.lang));
    if (!vs.length) return null;
    const want = opt('ttsvoz', '').toLowerCase();
    return (want && vs.find((v) => v.name.toLowerCase().includes(want))) ||
      vs.find((v) => /es-(ar|mx|us|419)/i.test(v.lang)) || vs[0];
  }
  if ('speechSynthesis' in window) { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices(); }
  function sayBrowser(text, voice) {
    return new Promise((res) => {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice; u.lang = voice.lang; u.rate = +opt('ttsvel', 1); u.volume = Math.min(1, +opt('ttsvol', 100) / 100);
      const done = () => res(); u.onend = done; u.onerror = done;
      speechSynthesis.speak(u);
      setTimeout(done, 30000);
    });
  }
  // devuelve false si Google no respondió (sin internet, bloqueado): así "auto" puede pasar a las voces de Windows
  async function sayGoogle(text) {
    // el servicio acepta hasta ~200 letras por pedido: se parte por frases
    const parts = text.match(/[^.!?¡¿,;]{1,180}[.!?,;]?/g) || [text];
    let sono = false;
    for (const part of parts) {
      const ok = await new Promise((res) => {
        const a = new Audio('https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=es&ttsspeed=' + (+opt('ttsvel', 1) < 0.9 ? '0.24' : '1') + '&q=' + encodeURIComponent(part.trim()));
        a.volume = Math.min(1, +opt('ttsvol', 100) / 100);
        a.playbackRate = Math.max(0.8, Math.min(1.5, +opt('ttsvel', 1)));
        let empezo = false; a.onplaying = () => { empezo = true; };
        a.onended = () => res(true); a.onerror = () => res(empezo); a.play().catch(() => res(false));
        setTimeout(() => res(empezo), 20000);
      });
      if (!ok && !sono) return false;
      sono = sono || ok;
    }
    return true;
  }
  // dice el texto y avisa cuando termina (para que la alerta no se cierre a mitad de frase)
  /* Google primero: es audio de la página, así que sale por la capa del navegador y entra al stream.
     Las voces de Windows suenan directo en la PC, por fuera de Meld: no llegan al stream (y Meld no las controla). */
  async function say(text, type) {
    if (!ttsOn() || (type && !ttsTypes().has(type))) return;
    text = cleanText(text); if (!text) return;
    const motor = opt('ttsmotor', 'auto');
    if (motor === 'navegador') { const v = spanishVoice(); if (v) await sayBrowser(text, v); return; }
    const ok = await sayGoogle(text);
    if (!ok && motor === 'auto') { const v = spanishVoice(); if (v) await sayBrowser(text, v); }
  }
  const userMsg = (s) => { const m = cleanText(s); const max = +opt('ttsmax', 180); return m.length > max ? m.slice(0, max) + '…' : m; };

  /* ---------- escala ----------
     El contenido se arma como si la fuente fuera del tamaño de diseño y después se achica o agranda para entrar.
     <body data-base="1920"> escala sola según el ancho de la fuente; si no, ?zoom=0.667 (lo pone el panel para 720p). */
  function fitScale() {
    const z = document.getElementById('z'); if (!z) return;
    const base = +document.body.dataset.base || 0;
    const k = +opt('zoom', 0) || (base ? innerWidth / base : 1);
    if (Math.abs(k - 1) < 0.001) { z.removeAttribute('style'); return; }
    z.style.cssText = `position:absolute;left:0;top:0;width:${100 / k}%;height:${100 / k}%;transform:scale(${k});transform-origin:0 0`;
  }
  addEventListener('resize', fitScale);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fitScale); else fitScale();

  function start({ chat = true } = {}) {
    if (opt('demo')) {
      const every = +opt('cada', 7) * 1000;
      const kinds = ['follow', 'sub', 'bits', 'gift', 'raid', 'giftbomb'];
      let k = 0;
      if (subs.alert) setInterval(() => emit('alert', demo(kinds[k++ % kinds.length])), every);
      if (subs.chat) setInterval(() => emit('chat', demoChat()), 1600);
      const ck = Object.keys(CANJES); let j = 0;
      if (subs.canje) setInterval(() => emit('canje', demoCanje(ck[j++ % ck.length])), every * 2.4);
      emit('status', 'modo demo');
      return;
    }
    if (chat) connectChat(opt('canal'));
    if (opt('cid') && opt('token')) connectEventSub(opt('cid'), opt('token'));
  }

  return { opt, on, emit, esc, start, demo, demoChat, demoCanje, renderText, blip, play, preload, say, userMsg, spanishVoice, _parse: (l) => { handle(parseLine(l)); } };
})();
