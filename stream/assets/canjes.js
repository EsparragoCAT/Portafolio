/* Canjes de puntos del canal: lo que comparten la nave (habitacion.html) y las alertas (alertas.html).

   Meld congela las capas de las escenas que no están al aire, y la nave solo está en la escena del cuarto. Por eso:
     · alertas.html (al aire en todas las escenas) hace lo que tiene que pasar al instante: la voz de la IA y la
       reacción de Orion en Dragetube.
     · habitacion.html hace los efectos de la nave (apagón, color, chispas, dron, flota, agua) y muestra en el monitor
       lo que dice la IA, sin sonido. Si estaba fuera del aire, los guarda y los muestra al volver.
   Las dos reciben el mismo canje por separado: todo lo que se elige al azar (la frase, el color de las chispas…)
   sale de una semilla con el id del canje, así las dos eligen lo mismo. */
window.Canjes = (function () {
  const sinTilde = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const COLORES = { verde: '#0CEE00', rojo: '#ff2020', azul: '#2a6bff', celeste: '#14d4ff', cian: '#14d4ff', turquesa: '#19e3c0', rosa: '#ff2d8f', fucsia: '#ff2d8f', violeta: '#a347ff', morado: '#a347ff', lila: '#b77dff', purpura: '#a347ff', naranja: '#ff7a1a', amarillo: '#ffe11a', dorado: '#ffc21a', lima: '#c6ff00', blanco: '#e8fff0' };
  const CHISPAS = ['#c6ff00', '#ff2d8f', '#14d4ff', '#ffc21a'];
  const ROJO = '#ff2020'; // el de la alerta roja (el mismo de la raid en la nave)

  function azar(semilla) {
    let a = 2166136261; const s = String(semilla);
    for (let i = 0; i < s.length; i++) a = Math.imul(a ^ s.charCodeAt(i), 16777619);
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  function tipo(titulo) {
    const s = sinTilde(titulo);
    if (/habl|mensaje|deci|tts|voz|\bia\b|transmi/.test(s)) return 'hablar';
    if (/luz|luces|apag|oscur/.test(s)) return 'luces';
    if (/color|pint|teni|tinte/.test(s)) return 'color';
    if (/gato|dron|michi|acarici|caricia|mimo|miau/.test(s)) return 'gato';
    if (/alerta|sirena|roja/.test(s)) return 'alerta';
    if (/flota|nave|escolta/.test(s)) return 'flota';
    if (/chispa|confeti|fiesta|lluvia/.test(s)) return 'chispas';
    if (/agua|hidrat|beb|tomar/.test(s)) return 'agua';
    return 'otro';
  }

  // lee el canje una sola vez: tipo, color y semilla; d lleva lo que usan las frases de la IA ({c} = nombre del color)
  function leer(c) {
    const semilla = c.rid || [c.name, c.titulo, c.text].join('|');
    const r = azar(semilla), kind = tipo(c.titulo), d = { ...c };
    let hex = null;
    if (kind === 'color') {
      const s = sinTilde(c.text);
      let hit = Object.entries(COLORES).find(([n]) => s.includes(n));
      const h = !hit && s.match(/#([0-9a-f]{6}|[0-9a-f]{3})\b/);
      if (hit) { hex = hit[1]; d.color = hit[0]; }
      else if (h) { hex = '#' + h[1]; d.color = 'un tono a medida'; }
      else { const ns = Object.keys(COLORES), n = ns[Math.floor(r() * ns.length)]; hex = COLORES[n]; d.color = n; d.raro = true; }
    } else if (kind === 'chispas') hex = CHISPAS[Math.floor(r() * CHISPAS.length)];
    else if (kind === 'alerta') hex = ROJO;
    return { kind, d, hex, semilla };
  }

  // la frase de la IA para este canje (la misma en las dos capas)
  function linea(L, IA) {
    if (!IA) return { linea: '', mostrar: '', arrebato: false };
    const max = +((window.CAT && CAT.opt('iamax', 200)) || 200);
    if (IA.semilla) IA.semilla(L.semilla);
    let txt = '', mostrar = '', arrebato = false;
    try {
      if (L.kind === 'hablar') { txt = IA.mensaje(L.d.name, L.d.text); mostrar = IA.limpiar(L.d.text, max); }
      else { txt = IA.frase(L.kind === 'color' && L.d.raro ? 'colorRaro' : L.kind, L.d); arrebato = !!IA.arrebato; }
    } finally { if (IA.semilla) IA.semilla(null); }
    return { linea: txt, mostrar, arrebato };
  }

  // Orion en Dragetube (lo llama alertas.html)
  function orion(L, o = {}) {
    const DT = window.Dragetube; if (!DT) return;
    switch (L.kind) {
      case 'luces': DT.apagon(o.apagon || 25); break;
      case 'color': DT.color(L.hex, 40); break;
      case 'gato': DT.emote('giro'); break;
      case 'alerta': DT.color(L.hex, 9); DT.emote('susto'); break;
      case 'chispas': DT.color(L.hex, 8); DT.emote('saltito'); break;
      case 'agua': DT.emote('asentir'); break;
    }
  }

  return { tipo, leer, linea, orion, COLORES, sinTilde };
})();
