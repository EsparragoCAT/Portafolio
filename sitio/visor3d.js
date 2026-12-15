// Visor de modelos. WebGL a mano, sin librerías. Lee dos formatos:
//  - CustomPlayerModels (.cpmproject convertido por armar.mjs): con todas sus animaciones.
//  - piezas (los generadores de los mods, vía herramientas/piezas_a_visor.py): movimiento hecho acá, liviano.
// Para no gastar placa: carga recién cuando se acerca a la pantalla, dibuja a ~30 cuadros
// y se apaga solo cuando sale de la vista o la pestaña queda atrás.
(function () {
  // Los nombres de los botones están en español; en la versión en inglés se traducen acá.
  const INGLES = document.documentElement.lang === 'en';
  const EN_VISOR = { Quieto: 'Idle', Caminar: 'Walk', Correr: 'Run', Saltar: 'Jump', Agachado: 'Sneak', Nadar: 'Swim', Volar: 'Fly', Dormir: 'Sleep', Saludar: 'Wave', Girar: 'Spin',
    Normal: 'Normal', Feliz: 'Happy', 'Ojos cerrados': 'Eyes closed', Sorpresa: 'Surprised', Sigilo: 'Stealth', Débil: 'Weak', Dolor: 'Hurt', Dormido: 'Asleep', Gruñón: 'Grumpy', Furioso: 'Furious', Fastidiado: 'Annoyed', Avergonzado: 'Ashamed', Terminal: 'Terminal' };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PI = Math.PI, RAD = PI / 180;
  const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  function mul(a, b) { const r = new Array(16); for (let c = 0; c < 4; c++) for (let f = 0; f < 4; f++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + f] * b[c * 4 + k]; r[c * 4 + f] = s; } return r; }
  const T = (x, y, z) => { const m = I(); m[12] = x; m[13] = y; m[14] = z; return m; };
  const E = (x, y, z) => { const m = I(); m[0] = x; m[5] = y; m[10] = z; return m; };
  function rot(e, a) { const c = Math.cos(a), s = Math.sin(a), m = I(), i = (e + 1) % 3, j = (e + 2) % 3; m[i * 4 + i] = c; m[i * 4 + j] = s; m[j * 4 + i] = -s; m[j * 4 + j] = c; return m; }
  const giro3 = (r) => mul(mul(rot(2, r[2] * RAD), rot(1, r[1] * RAD)), rot(0, r[0] * RAD));
  function persp(f, a, n, l) { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (l + n) / (n - l), -1, 0, 0, 2 * l * n / (n - l), 0]; }
  const v3 = (o) => [o.x, o.y, o.z];
  const hex = (h) => { const c = parseInt(h, 16) || 0; return [c >> 16 & 255, c >> 8 & 255, c & 255]; };
  // Los modelos de Minecraft tienen y hacia abajo y el frente en -z: se dan vuelta para verlos parados.
  const BASE = mul(T(0, 24, 0), mul(rot(1, PI), E(-1, -1, 1)));

  /* ---------- lo común: GL, cajas, piso, cámara ---------- */
  function nucleo(cv) {
    const gl = cv.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) return null;
    const prog = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, `attribute vec3 p,n;attribute vec2 t;uniform mat4 mvp,mod;varying vec2 u;varying float l;
void main(){gl_Position=mvp*vec4(p,1.);u=t;vec3 w=normalize(mat3(mod)*n);l=min(1.,.5+.6*(max(0.,dot(w,normalize(vec3(.2,1.,-.7))))+max(0.,dot(w,normalize(vec3(-.2,1.,.7))))));}`],
    [gl.FRAGMENT_SHADER, `precision mediump float;uniform sampler2D s;uniform vec4 col;uniform float modo;varying vec2 u;varying float l;
void main(){if(modo>1.5){gl_FragColor=col;return;}vec4 c=texture2D(s,u);if(c.a<.1)discard;gl_FragColor=vec4(modo>.5?c.rgb*col.rgb:c.rgb*l*col.rgb,1.);}`]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(prog, h);
    }
    gl.linkProgram(prog); gl.useProgram(prog);
    const at = ['p', 'n', 't'].map((a) => gl.getAttribLocation(prog, a));
    const un = Object.fromEntries(['mvp', 'mod', 'col', 'modo'].map((a) => [a, gl.getUniformLocation(prog, a)]));
    at.forEach((a) => gl.enableVertexAttribArray(a));

    // Una caja con el reparto de textura de Minecraft. Con fondo 0 es un plano de una sola cara.
    function caja([w, h, d], [ox, oy, oz], inf, u, v, tw, th, fu) {
      const [x, y, z] = [ox - inf, oy - inf, oz - inf], g = 2 * inf, X = x + w + g, Y = y + h + g, Z = z + d + g, b = []; let n = 0;
      const q = (nr, f, a) => { if (!f) return; n += 6; const [u1, v1, u2, v2] = f, uv = [[u2, v1], [u1, v1], [u1, v2], [u2, v2]]; for (const i of [0, 1, 2, 0, 2, 3]) b.push(...a[i], ...nr, uv[i][0] / tw, uv[i][1] / th); };
      const a0 = [x, y, z], a1 = [X, y, z], a2 = [X, Y, z], a3 = [x, Y, z], b0 = [x, y, Z], b1 = [X, y, Z], b2 = [X, Y, Z], b3 = [x, Y, Z], m = u + d, k = m + w, j = v + d;
      const F = fu || (d === 0 ? { north: [u, v, u + w, v + h] } : { up: [m, v, k, j], down: [k, j, k + w, v], west: [u, j, m, j + h], north: [m, j, k, j + h], east: [k, j, k + d, j + h], south: [k + d, j, k + d + w, j + h] });
      q([0, -1, 0], F.up, [b1, b0, a0, a1]); q([0, 1, 0], F.down, [a2, a3, b3, b2]); q([-1, 0, 0], F.west, [a0, b0, b3, a3]); q([0, 0, -1], F.north, [a1, a0, a3, a2]); q([1, 0, 0], F.east, [b1, a1, a2, b2]); q([0, 0, 1], F.south, [b0, b1, b2, b3]);
      const o = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, o); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b), gl.STATIC_DRAW); o.n = n; return o;
    }
    function dib(b, vp, m, modo, col, tipo) {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([i, k, o]) => gl.vertexAttribPointer(at[i], k, gl.FLOAT, false, 32, o));
      gl.uniformMatrix4fv(un.mvp, false, mul(vp, m)); gl.uniformMatrix4fv(un.mod, false, m); gl.uniform1f(un.modo, modo); gl.uniform4fv(un.col, col);
      gl.drawArrays(tipo || gl.TRIANGLES, 0, b.n);
    }
    function textura(src) {
      return new Promise((ok, mal) => {
        const im = new Image();
        im.onload = () => {
          const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
          for (const [k, v] of [['MIN_FILTER', 'NEAREST'], ['MAG_FILTER', 'NEAREST'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
          ok(t);
        };
        im.onerror = mal; im.src = src;
      });
    }
    const piso = gl.createBuffer();
    { const l = []; for (let i = -1.5; i <= 1.5; i++) l.push([i * 16, 0, -24, i * 16, 0, 24], [-24, 0, i * 16, 24, 0, i * 16]); const v = []; for (const s of l) for (const k of [0, 3]) v.push(s[k], s[k + 1], s[k + 2], 0, 1, 0, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, piso); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); piso.n = v.length / 8; }
    // Limpia, arma la cámara y dibuja el piso. Devuelve la matriz de vista o null si el lienzo no tiene tamaño.
    function empezar(S) {
      const r = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(cv.clientWidth * r), h = Math.round(cv.clientHeight * r);
      if (!w || !h) return null;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      gl.viewport(0, 0, w, h); gl.clearColor(7 / 255, 11 / 255, 7 / 255, 1);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const asp = w / h, dist = S.dist * Math.max(1, 0.9 / asp);
      const vp = mul(persp(38 * RAD, asp, 1, 600), mul(T(0, 0, -dist), mul(rot(0, S.pitch), mul(rot(1, S.yaw), T(0, -S.cy, 0)))));
      dib(piso, vp, I(), 2, [0.15, 0.21, 0.15, 1], gl.LINES);
      return vp;
    }
    // Primero lo opaco; después el brillo, sumado encima.
    function pasadas(opaco, brillo) {
      gl.disable(gl.BLEND); opaco();
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); brillo();
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    const buf = (b) => { const o = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, o); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b), gl.STATIC_DRAW); o.n = b.length / 8; return o; };
    return { gl, caja, buf, dib, textura, empezar, pasadas };
  }

  /* ---------- CustomPlayerModels ---------- */
  const desenrollar = (v, previos) => { let p = null; const f = (k) => { if (p !== null) k += Math.round((p - k) / 360) * 360; p = k; return k; }; previos.forEach(f); return v.map(f); };
  function spl(y, x0) {
    const m = y.length, c = new Array(m).fill(0), mu = [0], z = [0];
    for (let i = 1; i < m - 1; i++) { const g = 4 - mu[i - 1]; mu[i] = 1 / g; z[i] = (3 * (y[i + 1] - 2 * y[i] + y[i - 1]) - z[i - 1]) / g; }
    for (let i = m - 2; i > 0; i--) c[i] = z[i] - mu[i] * c[i + 1];
    return (t) => { t -= x0; const i = Math.max(0, Math.min(m - 2, Math.floor(t))), d = t - i, b = y[i + 1] - y[i] - (c[i + 1] + 2 * c[i]) / 3; return y[i] + b * d + c[i] * d * d + (c[i + 1] - c[i]) / 3 * d * d * d; };
  }
  function interp(tipo, v, ang) {
    const n = v.length, un = (a, b) => (ang ? desenrollar(a, b) : a), trig = tipo.startsWith('trig'), w = (d) => (trig ? (1 - Math.cos(d * PI)) / 2 : d);
    if (tipo === 'no_interpolate') return (t) => v[Math.floor(t) % n];
    if (tipo === 'poly_loop') { const y = []; for (let j = 0; j < n + 5; j++) y.push(v[(j + 2 * n - 2) % n]); return spl(un(y, [v[0], v[n - 1]]), -2); }
    if (tipo === 'poly_single') { const y = []; for (let j = 0; j < n + 2; j++) y.push(v[Math.max(0, Math.min(n - 1, j - 1))]); return spl(un(y, []), -1); }
    if (tipo.endsWith('_single')) { const y = un(v, []); return (t) => { const q = t / n * (n - 1), i = Math.floor(q); return y[Math.min(i, n - 1)] + (y[Math.min(i + 1, n - 1)] - y[Math.min(i, n - 1)]) * w(q - i); }; }
    const y = un(v, [v[(2 * n - 2) % n], v[n - 1]]); return (t) => { const i = Math.floor(t); return y[i % n] + (y[(i + 1) % n] - y[i % n]) * w(t - i); };
  }
  const VANILLA = { head: 0, body: 1, left_arm: 2, right_arm: 3, left_leg: 4, right_leg: 5 };
  const POSES = [['Quieto', 'standing'], ['Caminar', 'walking'], ['Correr', 'running'], ['Saltar', 'jumping'], ['Agachado', 'sneaking'], ['Nadar', 'swimming'], ['Volar', 'creative_flying'], ['Dormir', 'sleeping']];

  function motorCpm(G, D, S, ui) {
    const C = [], porId = {};
    (function baja(l, padre) {
      for (const e of l) {
        const c = { e, padre, id: e.storeID, pos: v3(e.pos), rot: v3(e.rotation), col: parseInt(e.color || '0', 16), oculto: !!e.hidden, buf: null };
        if (e.texture && !e.itemRenderer) c.buf = G.caja(v3(e.size), v3(e.offset), e.mcScale || 0, e.u, e.v, 64, 64, e.faceUV && Object.fromEntries(Object.entries(e.faceUV).map(([k, f]) => [k, [f.sx, f.sy, f.ex, f.ey]])));
        // Las partes del jugador son solo pivotes: sus hijos se dibujan aunque la parte esté apagada.
        if (e.id in VANILLA) { c.id = VANILLA[e.id]; c.oculto = false; c.buf = null; }
        C.push(c); porId[c.id] = c; if (e.children) baja(e.children, c);
      }
    })(D.elementos, null);
    for (const a of D.anims) {
      const ids = new Set(a.frames.flatMap((f) => f.components.map((c) => c.storeID))); a.ch = [];
      for (const id of ids) {
        const c = porId[id]; if (!c) continue;
        const fs = a.frames.map((f) => f.components.find((k) => k.storeID === id)), o = { c };
        const canal = (k, def, rep) => { const v = fs.map((f) => (f && f[k]) || [def, def, def]), z = a.additive || !rep ? [def, def, def] : rep; return v.some((q) => q.some((x, i) => Math.abs(x - z[i]) > 0.01)) ? [0, 1, 2].map((i) => interp(a.interpolator, v.map((q) => q[i]), k === 'rotation')) : null; };
        o.pos = canal('pos', 0, c.pos); o.rot = canal('rotation', 0, c.rot); o.esc = canal('scale', 1);
        if (c.e.recolor && fs.some((f) => f && parseInt(f.color, 16) !== c.col)) { const v = fs.map((f) => hex(f ? f.color : '0')); o.col = [0, 1, 2].map((i) => interp(a.interpolator, v.map((q) => q[i]))); }
        if (fs.some((f) => f && f.show === c.oculto)) o.ver = fs.map((f) => (f ? f.show : !c.oculto));
        a.ch.push(o);
      }
    }
    function aplicar(a, ms, estado) {
      const n = a.frames.length, st = estado != null ? Math.floor(estado * 1000) % 1001 / 1001 * n : (ms % a.duration) / a.duration * n;
      for (const o of a.ch) {
        const c = o.c;
        if (!a.additive) { if (o.pos) c.p = [0, 0, 0]; if (o.rot) c.r = [0, 0, 0]; }
        if (o.pos) for (let i = 0; i < 3; i++) c.p[i] += o.pos[i](st);
        if (o.rot) for (let i = 0; i < 3; i++) c.r[i] += o.rot[i](st);
        if (o.esc) for (let i = 0; i < 3; i++) { const v = o.esc[i](st); if (v) c.s[i] *= v; }
        if (o.col) c.k = o.col.map((f) => Math.max(0, Math.min(255, f(st) | 0)));
        if (o.ver) c.v = o.ver[Math.floor(st)];
      }
    }
    const V = (p) => D.anims.filter((a) => a.archivo.startsWith('v_' + p + '_'));
    const N = (n) => D.anims.find((a) => a.name === n), NN = (n) => D.anims.filter((a) => a.name === n);
    const ESTADO = { head_rotation_yaw: () => S.mx, head_rotation_pitch: () => S.my, light: () => 1, health: () => 1 };
    const TRANS = []; let actual = null, expr = null, act = [], custom = null, poseAct = 'standing';
    const datosPose = (p, c) => ({ play: c ? [N(c)] : V(p), pre: NN(c ? '$pre$c:' + c : '$pre$p:' + p), post: NN(c ? '$post$c:' + c : '$post$p:' + p), t0: S.t });
    function irA(p, c) { if (actual) actual.post.forEach((a) => TRANS.push({ a, t0: S.t })); actual = datosPose(p, c); poseAct = p; custom = c || null; ui.refrescar(); }
    function pose() {
      for (const c of C) { c.p = [...c.pos]; c.r = [...c.rot]; c.s = [1, 1, 1]; c.v = !c.oculto; c.k = hex(c.col.toString(16)); }
      const l = [], mete = (a, ms, e) => a && l.push({ a, ms, e });
      V('global').forEach((a) => mete(a, S.t));
      const q = S.t - actual.t0, e = actual.pre.length ? actual.pre[0].duration : 0;
      if (q < e) actual.pre.forEach((a) => mete(a, q)); else actual.play.forEach((a) => mete(a, q - e));
      for (let i = TRANS.length - 1; i >= 0; i--) { const g = TRANS[i], ms = S.t - g.t0; if (ms >= g.a.duration) TRANS.splice(i, 1); else mete(g.a, ms); }
      for (const k in ESTADO) V(k).forEach((a) => mete(a, 0, ESTADO[k]()));
      if (expr) mete(N('$layer$' + expr), S.t);
      const antes = act.length; act = act.filter((g) => g.a.loop || S.t - g.t0 < g.a.duration); if (act.length !== antes) ui.refrescar();
      act.forEach((g) => mete(g.a, S.t - g.t0));
      l.sort((a, b) => a.a.priority - b.a.priority); l.forEach((x) => aplicar(x.a, x.ms, x.e));
      for (const c of C) { c.m = mul(mul(T(...c.p), giro3(c.r)), E(...c.s.map((x) => Math.max(x, 0.01)))); c.on = c.v; if (c.padre) { c.m = mul(c.padre.m, c.m); c.on = c.on && c.padre.on; } }
    }

    for (const [n, p] of POSES) if (V(p).length) ui.boton(n, 'poses', () => irA(p), () => !custom && poseAct === p);
    D.anims.filter((a) => a.archivo.startsWith('c_')).forEach((a) => ui.boton(a.name, 'poses', () => irA('standing', a.name), () => custom === a.name));
    D.anims.filter((a) => a.archivo.startsWith('g_') && !a.name.startsWith('$')).sort((a, b) => a.order - b.order)
      .forEach((a) => ui.boton(a.name, 'gestos', () => { if (a.loop && act.some((g) => g.a === a)) act = act.filter((g) => g.a !== a); else { act = act.filter((g) => g.a !== a); act.push({ a, t0: S.t }); } ui.refrescar(); }, () => act.some((g) => g.a === a)));
    const caras = D.anims.filter((a) => a.group);
    if (caras.length) {
      ui.boton('Normal', 'caras', () => { expr = null; ui.refrescar(); }, () => !expr);
      caras.forEach((a) => { const n = a.name.slice(7); ui.boton(n, 'caras', () => { expr = n; ui.refrescar(); }, () => expr === n); });
    }

    return G.textura(new URL(D.tex, S.base).href).then((tex) => {
      actual = datosPose('standing'); actual.t0 = -1000;
      return (vp) => {
        pose();
        const k = custom ? 0 : poseAct === 'sleeping' ? 1 : poseAct === 'swimming' ? -1 : 0;
        const b = mul(k ? mul(T(0, k > 0 ? 4 : 14, k > 0 ? 16 : 16 * k * -1 - 30), rot(0, k > 0 ? -PI / 2 : PI / 2)) : I(), BASE);
        G.gl.bindTexture(G.gl.TEXTURE_2D, tex);
        const pasa = (gl_) => { for (const q of C) if (q.on && q.buf && q.buf.n && !!q.e.glow === gl_) G.dib(q.buf, vp, mul(b, q.m), gl_ ? 1 : 0, q.e.recolor ? [...q.k.map((x) => x / 255), 1] : [1, 1, 1, 1]); };
        G.pasadas(() => pasa(false), () => pasa(true));
      };
    });
  }

  /* ---------- piezas (generadores de los mods) ---------- */
  const NOMBRE_CARA = { open: 'Normal', happy: 'Feliz', closed: 'Ojos cerrados', wide: 'Sorpresa', sneak: 'Sigilo', weak: 'Débil', hurt: 'Dolor', asleep: 'Dormido', grumpy: 'Gruñón', furious: 'Furioso', annoyed: 'Fastidiado', ashamed: 'Avergonzado', terminal: 'Terminal' };
  const sua = (x) => x * x * (3 - 2 * x);

  // Movimiento hecho a mano para los modelos sin animaciones, según el nombre de cada pieza:
  // respira, la cabeza sigue al puntero, cola, orejas y antenas se mecen, parpadea y tiene tres gestos.
  // Los giros van como en Minecraft (grados, y hacia abajo).
  function movimiento(S, ui, nombres, conParpadeo, caraActual) {
    const colas = nombres.filter((n) => /^tail/.test(n));
    let gesto = null, parpadeo = 0, proximo = 2500, hx = 0, hy = 0;
    [['Saltar', 'saltar', 700, true], ['Saludar', 'saludar', 1700, nombres.includes('right_arm')], ['Girar', 'girar', 900, true]]
      .forEach(([n, k, dur, hay]) => { if (hay) ui.boton(n, 'gestos', () => { gesto = { k, t0: S.t, dur }; ui.refrescar(); }, () => gesto && gesto.k === k); });
    const raiz = nombres.includes('body') ? 'body' : nombres[0];
    return {
      paso() {
        hx += ((S.mx - 0.5) * -50 - hx) * 0.15; hy += ((S.my - 0.5) * 30 - hy) * 0.15;
        if (gesto && S.t - gesto.t0 > gesto.dur) { gesto = null; ui.refrescar(); }
        if (S.t > proximo) { if (conParpadeo && caraActual() === 'open') parpadeo = S.t + 140; proximo = S.t + 2600 + Math.random() * 3000; }
        const s = S.t / 1000, k = gesto ? Math.min(1, (S.t - gesto.t0) / gesto.dur) : 0;
        return {
          parpadeo: parpadeo > S.t,
          de(n) {
            const r = [0, 0, 0], d = [0, 0, 0];
            if (n === 'torso') { r[0] = Math.sin(s * 1.6) * 1.2; d[1] = Math.sin(s * 1.6) * 0.15; }
            if (n === 'head') { r[1] = hx; r[0] = hy + Math.sin(s * 1.6 + 0.6) * 1.5; }
            if (/_arm$/.test(n)) r[2] = Math.sin(s * 1.6) * 3 * (n.startsWith('left') ? 1 : -1);
            if (/_ear$/.test(n)) r[2] = Math.max(0, Math.sin(s * 0.9 + (n.startsWith('left') ? 0 : 1.7)) - 0.92) * 120 * (n.startsWith('left') ? 1 : -1);
            if (/_antenna(_end)?$/.test(n)) r[0] = Math.sin(s * 2.1 + (n.length % 3)) * 6;
            const i = colas.indexOf(n); if (i >= 0) r[1] = Math.sin(s * 2.2 - i * 0.7) * (6 + i * 3);
            if (gesto) {
              if (gesto.k === 'saltar' && n === raiz) d[1] = -Math.sin(k * PI) * 7;
              if (gesto.k === 'saltar' && /_foot$/.test(n)) r[0] = Math.sin(k * PI) * 25;
              if (gesto.k === 'girar' && n === raiz) r[1] = sua(k) * 360;
              if (gesto.k === 'saludar' && n === 'right_arm') { const sube = sua(Math.min(1, k * 4)) * sua(Math.min(1, (1 - k) * 4)); r[2] = 115 * sube + Math.sin(s * 14) * 18 * sube; }
            }
            return [r, d];
          },
        };
      },
    };
  }

  function motorPiezas(G, D, S, ui) {
    const [tw, th] = D.tex, P = [];
    (function baja(p, padre) {
      const q = { n: p.n, pos: p.pos, rot: p.rot, padre, cajas: p.cajas.map((c) => ({ buf: G.caja(c.m, c.a, c.inf || 0, c.uv[0], c.uv[1], tw, th), brilla: !!c.brilla })) };
      P.push(q); p.hijas.forEach((h) => baja(h, q));
    })(D.raiz, null);
    let cara = D.cara;
    (D.caras || []).filter((c) => c !== 'blink').forEach((c) => ui.boton(NOMBRE_CARA[c] || c, 'caras', () => { cara = c; ui.refrescar(); }, () => cara === c));
    const anim = movimiento(S, ui, P.map((p) => p.n), (D.caras || []).includes('blink'), () => cara);

    return Promise.all([G.textura(D.color), G.textura(D.brillo)]).then(([tc, tb]) => (vp) => {
      const fx = anim.paso();
      for (const p of P) {
        const [r, d] = fx.de(p.n);
        p.m = mul(T(p.pos[0] + d[0], p.pos[1] + d[1], p.pos[2] + d[2]), giro3([p.rot[0] + r[0], p.rot[1] + r[1], p.rot[2] + r[2]]));
        p.on = !(p.n.startsWith('face_') && p.n !== 'face_' + (fx.parpadeo ? 'blink' : cara));
        if (p.padre) { p.m = mul(p.padre.m, p.m); p.on = p.on && p.padre.on; }
      }
      const pasa = (brillo) => { for (const p of P) if (p.on) for (const c of p.cajas) if (c.buf.n && (!brillo || c.brilla)) G.dib(c.buf, vp, mul(BASE, p.m), brillo ? 1 : 0, [1, 1, 1, 1]); };
      G.pasadas(() => { G.gl.bindTexture(G.gl.TEXTURE_2D, tc); pasa(false); }, () => { G.gl.bindTexture(G.gl.TEXTURE_2D, tb); pasa(true); });
    });
  }

  /* ---------- Blockbench ---------- */
  // Esquinas de cada cara vistas desde afuera: arriba izq, arriba der, abajo der, abajo izq. y hacia arriba.
  const CARAS_BB = {
    north: [[1, 1, 0], [0, 1, 0], [0, 0, 0], [1, 0, 0], [0, 0, -1]],
    south: [[0, 1, 1], [1, 1, 1], [1, 0, 1], [0, 0, 1], [0, 0, 1]],
    east: [[1, 1, 1], [1, 1, 0], [1, 0, 0], [1, 0, 1], [1, 0, 0]],
    west: [[0, 1, 0], [0, 1, 1], [0, 0, 1], [0, 0, 0], [-1, 0, 0]],
    up: [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1], [0, 1, 0]],
    down: [[0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 0, 0], [0, -1, 0]],
  };
  const pivote = (o, r) => mul(T(o[0], o[1], o[2]), mul(giro3(r), T(-o[0], -o[1], -o[2])));

  function motorBb(G, D, S, ui) {
    const tex = D.texturas || [], G2 = [];
    // Cada cubo queda en un buffer por textura; el brillo usa las mismas caras con la otra textura.
    // Con box UV se arma como en Minecraft (x al revés, y hacia abajo desde 24) y se da vuelta al dibujar.
    const MC = mul(T(0, 24, 0), E(-1, -1, 1));
    function cubo(c) {
      if (c.box) {
        const t = tex[(Object.values(c.caras)[0] || {}).tex || 0] || { w: D.res[0], h: D.res[1] };
        const s = [0, 1, 2].map((i) => c.a[i] - c.de[i]);
        return { m: mul(pivote(c.o, c.r), MC), ver: c.ver, bufs: [{ tex: (Object.values(c.caras)[0] || {}).tex || 0, b: G.caja(s, [-c.a[0], 24 - c.a[1], c.de[2]], c.inf || 0, c.box[0], c.box[1], D.res[0], D.res[1]) }] };
      }
      const por = {}, inf = c.inf || 0, A = c.de.map((x) => x - inf), B = c.a.map((x) => x + inf);
      for (const [n, f] of Object.entries(c.caras)) {
        const k = CARAS_BB[n]; if (!k) continue;
        const t = tex[f.tex] || { w: D.res[0], h: D.res[1] };
        const [u1, v1, u2, v2] = f.uv, uv = [[u1, v1], [u2, v1], [u2, v2], [u1, v2]];
        const g = ((f.rot || 0) / 90) & 3, q = uv.map((_, i) => uv[(i - g + 4) % 4]);
        const p = k.slice(0, 4).map((e) => e.map((b, i) => (b ? B[i] : A[i]))), nr = k[4];
        (por[f.tex] = por[f.tex] || []).push(...[0, 1, 2, 0, 2, 3].flatMap((i) => [...p[i], ...nr, q[i][0] / t.w, q[i][1] / t.h]));
      }
      return { m: pivote(c.o, c.r), ver: c.ver, bufs: Object.entries(por).map(([i, b]) => ({ tex: +i, b: G.buf(b) })) };
    }
    (function baja(g, padre) {
      const q = { n: g.n, o: g.o, r: g.r, ver: g.ver, padre, cubos: g.cubos.map(cubo) };
      G2.push(q); g.hijas.forEach((h) => baja(h, q));
    })(D.raiz, null);
    const caras = G2.filter((g) => /^face_/.test(g.n)).map((g) => g.n.slice(5));
    let cara = caras.includes('open') ? 'open' : (G2.find((g) => /^face_/.test(g.n) && g.ver) || { n: 'face_' + caras[0] }).n.slice(5);
    caras.filter((c) => c !== 'blink').forEach((c) => ui.boton(NOMBRE_CARA[c] || c, 'caras', () => { cara = c; ui.refrescar(); }, () => cara === c));
    const anim = movimiento(S, ui, G2.map((g) => g.n), caras.includes('blink'), () => cara);

    return Promise.all(tex.map((t) => G.textura(t.src))).then((ts) => (vp) => {
      const fx = anim.paso();
      const parpadea = fx.parpadeo;
      for (const g of G2) {
        // los giros están pensados para Minecraft (y hacia abajo): se pasan al sistema de Blockbench
        const [r, d] = fx.de(g.n);
        g.mm = mul(T(-d[0], -d[1], d[2]), pivote(g.o, [g.r[0] - r[0], g.r[1] - r[1], g.r[2] + r[2]]));
        // las caras se prenden según la elegida, aunque en Blockbench estén ocultas
        g.on = /^face_/.test(g.n) ? g.n === 'face_' + (parpadea ? 'blink' : cara) : g.ver !== false;
        if (g.padre) { g.mm = mul(g.padre.mm, g.mm); g.on = g.on && g.padre.on; }
      }
      const b0 = rot(1, PI);
      const pasa = (brillo) => {
        for (const g of G2) if (g.on) for (const c of g.cubos) if (c.ver) for (const x of c.bufs) {
          const t = tex[x.tex]; if (!t) continue;
          const usar = brillo ? tex.findIndex((y) => y.brillo) : x.tex; if (usar < 0) continue;
          G.gl.bindTexture(G.gl.TEXTURE_2D, ts[usar]);
          G.dib(x.b, vp, mul(b0, mul(g.mm, c.m)), brillo ? 1 : 0, [1, 1, 1, 1]);
        }
      };
      G.pasadas(() => pasa(false), () => pasa(true));
    });
  }

  /* ---------- armado de cada visor ---------- */
  function iniciar(caja, D, base) {
    const cv = caja.querySelector('canvas');
    const G = nucleo(cv);
    if (!G) return Promise.reject();
    const piezas = D.formato === 'piezas', cajas = piezas || D.formato === 'bb';
    const S = { yaw: -0.55, pitch: 0.16, dist: cajas ? 60 : 50, cy: cajas ? 14 : 13, t: 0, mx: 0.5, my: 0.5, base };
    const marco = caja.closest('.proy') || caja.parentElement;
    const BT = [];
    const ui = {
      boton(txt, donde, fn, on) {
        const cont = marco.querySelector(`[data-m="${donde}"]`); if (!cont) return;
        const b = document.createElement('button'); b.type = 'button'; b.textContent = (INGLES && EN_VISOR[txt]) || txt;
        b.onclick = () => { fn(); if (reduce) una(); }; cont.append(b); if (on) BT.push([b, on]);
      },
      refrescar() { BT.forEach(([b, on]) => b.setAttribute('aria-pressed', String(!!on()))); },
    };
    const motor = piezas ? motorPiezas(G, D, S, ui) : D.formato === 'bb' ? motorBb(G, D, S, ui) : motorCpm(G, D, S, ui);
    marco.querySelectorAll('[data-m]').forEach((c) => { if (!c.children.length) c.closest('.m3d-grupo').hidden = true; });

    let dibujar = null, visible = false, raf = 0, prev = 0, ultimo = 0;
    const escena = () => { const vp = G.empezar(S); if (vp && dibujar) dibujar(vp); };
    const una = () => requestAnimationFrame(escena); // un cuadro suelto (movimiento reducido o al tocar algo)
    function cuadro(t) {
      raf = 0;
      if (!visible || document.hidden) return;
      raf = requestAnimationFrame(cuadro);
      if (t - ultimo < 31) return;
      const dt = prev ? Math.min(60, t - prev) : 16; prev = t; ultimo = t;
      if (!reduce) S.t += dt;
      escena();
    }
    const arrancar = () => { if (dibujar && !raf && visible && !document.hidden) { prev = 0; raf = requestAnimationFrame(cuadro); } };
    if ('IntersectionObserver' in window) new IntersectionObserver((es) => { visible = es[0].isIntersecting; arrancar(); }, { threshold: 0.05 }).observe(cv);
    else visible = true;
    document.addEventListener('visibilitychange', arrancar);

    // arrastrar gira; sin arrastrar, la cabeza sigue al puntero
    let m = null;
    cv.addEventListener('pointerdown', (e) => { m = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); caja.classList.add('tocado'); });
    cv.addEventListener('pointermove', (e) => {
      if (m) {
        S.yaw += (e.clientX - m[0]) * 0.01;
        if (e.pointerType === 'mouse') S.pitch = Math.max(-0.3, Math.min(1.2, S.pitch + (e.clientY - m[1]) * 0.01));
        m = [e.clientX, e.clientY]; if (reduce) una();
      } else if (e.pointerType === 'mouse') {
        const r = cv.getBoundingClientRect(); S.mx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); S.my = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
      }
    });
    const soltar = () => (m = null);
    cv.addEventListener('pointerup', soltar); cv.addEventListener('pointercancel', soltar);
    cv.addEventListener('pointerleave', () => { if (!m) { S.mx = 0.5; S.my = 0.5; } });
    cv.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -0.2, ArrowRight: 0.2 }[e.key]; if (d == null) return;
      e.preventDefault(); S.yaw += d; if (reduce) una();
    });

    return motor.then((f) => { dibujar = f; ui.refrescar(); escena(); caja.classList.add('listo'); arrancar(); });
  }

  document.querySelectorAll('[data-modelo]').forEach((caja) => {
    let pedido = false;
    const cargar = () => {
      if (pedido) return; pedido = true;
      const url = new URL(caja.dataset.modelo, location.href);
      fetch(url).then((r) => r.json()).then((D) => iniciar(caja, D, url)).catch(() => caja.classList.add('sin-gl'));
    };
    if ('IntersectionObserver' in window) {
      const o = new IntersectionObserver((es) => { if (es[0].isIntersecting) { o.disconnect(); cargar(); } }, { rootMargin: '300px' });
      o.observe(caja);
    } else cargar();
  });
})();
