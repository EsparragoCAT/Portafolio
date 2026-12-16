// CAT · comportamiento del sitio. Sin librerías. Todo lo que se mueve usa transform/opacity y se pausa fuera de pantalla.
(function () {
  const root = document.documentElement;
  const RAIZ = document.body.dataset.raiz || './';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  // Idioma de la página: el HTML ya viene traducido; acá solo lo que escribe el script.
  const EN = root.lang === 'en';
  const tx = (es, en) => (EN ? en : es);
  const io = (fn, opt) => ('IntersectionObserver' in window ? new IntersectionObserver(fn, opt) : null);

  /* ---------- sonidos de sistema: sintetizados en el momento (nada que descargar), al estilo de una PC de los 90 ---------- */
  const SON = (() => {
    let ctx = null, activo = true;
    try { activo = localStorage.getItem('sonido') !== '0'; } catch (e) {}
    const listo = () => {
      if (!activo || !window.AudioContext) return null;
      if (!ctx) ctx = new AudioContext();
      if (ctx.state === 'suspended') ctx.resume();
      return ctx.state === 'running' ? ctx : null;
    };
    // una nota: forma de onda, frecuencia (o barrido), duración y volumen
    const nota = (c, t, { f, f2, d = 0.06, v = 0.06, o = 'square' }) => {
      const os = c.createOscillator(), g = c.createGain();
      os.type = o; os.frequency.setValueAtTime(f, t); if (f2) os.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      os.connect(g).connect(c.destination); os.start(t); os.stop(t + d + 0.02);
    };
    const SONIDOS = {
      clic: [{ f: 1900, f2: 900, d: 0.025, v: 0.045 }],
      abrir: [{ f: 520, d: 0.05 }, { f: 780, d: 0.05, at: 0.05 }, { f: 1040, d: 0.08, at: 0.1 }],
      cerrar: [{ f: 900, d: 0.05 }, { f: 600, d: 0.05, at: 0.05 }, { f: 400, d: 0.08, at: 0.1 }],
      menu: [{ f: 660, f2: 990, d: 0.07, v: 0.05 }],
      mensaje: [{ f: 1175, d: 0.06, v: 0.05, o: 'triangle' }, { f: 1568, d: 0.12, v: 0.05, o: 'triangle', at: 0.07 }],
      enviado: [{ f: 700, f2: 1100, d: 0.05, v: 0.04 }],
      error: [{ f: 220, d: 0.22, v: 0.07, o: 'square' }, { f: 233, d: 0.22, v: 0.05, o: 'square' }],
      aviso: [{ f: 880, d: 0.12, v: 0.05, o: 'triangle' }, { f: 1320, d: 0.25, v: 0.05, o: 'triangle', at: 0.1 }],
      arranque: [{ f: 392, d: 0.5, o: 'triangle', v: 0.07 }, { f: 523, d: 0.5, o: 'triangle', v: 0.07, at: 0.16 },
        { f: 659, d: 0.55, o: 'triangle', v: 0.07, at: 0.32 }, { f: 784, d: 1.1, o: 'triangle', v: 0.08, at: 0.5 }, { f: 1046, d: 1.1, o: 'sine', v: 0.04, at: 0.5 }],
      apagar: [{ f: 784, d: 0.3, o: 'triangle' }, { f: 523, d: 0.3, o: 'triangle', at: 0.18 }, { f: 330, d: 0.6, o: 'triangle', at: 0.36 }, { f: 1200, f2: 60, d: 0.5, o: 'sine', v: 0.03, at: 0.7 }],
    };
    const sonar = (n) => { const c = listo(); if (!c || !SONIDOS[n]) return; const t = c.currentTime + 0.005; SONIDOS[n].forEach((x) => nota(c, t + (x.at || 0), x)); };
    const poner = (si) => { activo = si; try { localStorage.setItem('sonido', si ? '1' : '0'); } catch (e) {} if (si) sonar('menu'); };
    return { sonar, poner, get activo() { return activo; } };
  })();
  window.catSonar = SON.sonar;
  const btnSonido = $('.sonido');
  if (btnSonido) {
    btnSonido.setAttribute('aria-pressed', String(SON.activo));
    btnSonido.addEventListener('click', () => { const si = !SON.activo; SON.poner(si); btnSonido.setAttribute('aria-pressed', String(si)); });
  }
  // un clic seco al apretar cualquier cosa que se pueda apretar (las ventanas y el menú tienen el suyo)
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest && e.target.closest('a, button, summary, label, [role=radio], .b, input[type=range]');
    if (el && !el.matches('.sonido, .marca, .power')) SON.sonar('clic');
  }, true);

  /* ---------- pantalla: OFF / SCAN / FULL ---------- */
  const setModo = (m) => {
    root.classList.remove('crt-off', 'crt-scan', 'crt-full'); root.classList.add('crt-' + m);
    $$('.selector button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.m === m)));
  };
  $$('.selector').forEach((s) => {
    s.innerHTML = ['off', 'scan', 'full'].map((m) => `<button type="button" role="radio" data-m="${m}" aria-checked="false">${m.toUpperCase()}</button>`).join('');
    s.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; setModo(b.dataset.m); try { localStorage.setItem('crt', b.dataset.m); } catch (er) {} });
  });
  setModo((root.className.match(/crt-(off|scan|full)/) || [, 'full'])[1]);

  /* ---------- modo PC: la pantalla entra entera y las ventanas flotan ---------- */
  // Solo con script: sin JS el sitio queda como una página común que se desplaza.
  root.classList.add('pc');
  const ES_PC = matchMedia('(min-width: 1024px) and (min-height: 560px)');
  const zona = $('.ventanas');
  const apps = zona ? $$(':scope > [data-app]', zona) : [];
  const enPc = () => ES_PC.matches && apps.length > 0;

  /* ---------- administrador de ventanas: abrir, arrastrar, apilar, achicar ---------- */
  // Tamaños y lugares iniciales, en fracciones del escritorio (x, y, ancho, alto).
  const LUGAR = {
    inicio: [0.03, 0.03, 0.62, 0.94], trabajos: [0.3, 0.04, 0.66, 0.9], ahora: [0.06, 0.08, 0.56, 0.84],
    musica: [0.5, 0.3, 0.46, 0.62], github: [0.5, 0.05, 0.46, 0.6], oficio: [0.12, 0.05, 0.74, 0.88],
    ficha: [0.42, 0.08, 0.54, 0.82], contacto: [0.2, 0.18, 0.6, 0.62],
  };
  let tope = 10;
  const tareas = document.createElement('nav');
  const guardar = () => {
    if (!enPc()) return;
    const estado = {};
    apps.forEach((a) => {
      if (!a.style.width) return;
      estado[a.dataset.app] = { abierta: a.classList.contains('abierta'), max: a.classList.contains('maxi'), x: parseFloat(a.style.left), y: parseFloat(a.style.top), w: parseFloat(a.style.width), h: parseFloat(a.style.height), z: +a.style.zIndex || 0 };
    });
    try { sessionStorage.setItem('ventanas2', JSON.stringify(estado)); } catch (e) {}
  };
  const marcarTareas = () => $$('button', tareas).forEach((b) => {
    const a = apps.find((x) => x.dataset.app === b.dataset.ir);
    b.setAttribute('aria-pressed', String(a.classList.contains('abierta') && a.classList.contains('foco')));
    b.classList.toggle('abierta', a.classList.contains('abierta'));
  });
  const enfocar = (a) => {
    apps.forEach((x) => x.classList.toggle('foco', x === a));
    a.style.zIndex = ++tope; marcarTareas();
  };
  const ubicar = (a, x, y, w, h) => {
    const W = zona.clientWidth, H = zona.clientHeight;
    const mw = Math.min(a._minW || 320, W), mh = Math.min(a._minH || 200, H);
    w = Math.min(Math.max(w, mw), W); h = Math.min(Math.max(h, mh), H);
    x = Math.min(Math.max(x, 0), W - w); y = Math.min(Math.max(y, 0), H - h);
    Object.assign(a.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  };
  const abrir = (a, animar = true) => {
    const nCarpeta = apps.filter((x) => x.hasAttribute('data-temporal')).indexOf(a);
    const deCarpeta = nCarpeta >= 0 ? [0.12 + nCarpeta * 0.04, 0.04 + nCarpeta * 0.05, 0.66, 0.84] : null;
    const yaEstaba = a.classList.contains('abierta');
    a.classList.add('abierta');
    if (!a.style.width) {
      const [fx, fy, fw, fh] = LUGAR[a.dataset.app] || deCarpeta || [0.2, 0.15, 0.5, 0.55];
      const W = zona.clientWidth, H = zona.clientHeight;
      // el alto sale del contenido: la ventana mide lo que necesita (sin pasarse del lugar que tiene)
      Object.assign(a.style, { left: fx * W + 'px', top: fy * H + 'px', width: fw * W + 'px', height: 'auto' });
      const natural = a.offsetHeight + 2;
      a._minH = Math.min(natural, 200 + 0);
      ubicar(a, fx * W, fy * H, fw * W, Math.min(natural, fh * H));
    }
    if (animar && !yaEstaba && !reduce) { a.classList.remove('abre'); void a.offsetWidth; a.classList.add('abre'); }
    $$('.rv', a).forEach((el) => el.classList.add('in')); a.classList.add('in');
    if (animar && !yaEstaba) SON.sonar('abrir');
    enfocar(a); dispatchEvent(new Event('resize')); guardar();
  };
  const cerrar = (a) => { SON.sonar('cerrar'); a.classList.remove('abierta', 'foco'); marcarTareas(); guardar(); };
  const porNombre = (id) => apps.find((a) => a.dataset.app === id);

  if (apps.length) {
    tareas.className = 'tareas';
    tareas.setAttribute('aria-label', tx('Programas', 'Programs'));
    tareas.innerHTML = apps.map((a) => `<button type="button" data-ir="${a.dataset.app}"${a.hasAttribute('data-temporal') ? ' class="temp"' : ''}>${(($('.barra-t', a) || {}).textContent || a.dataset.app).trim()}</button>`).join('');
    zona.after(tareas);
    tareas.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const a = porNombre(b.dataset.ir);
      if (a.classList.contains('abierta') && a.classList.contains('foco')) cerrar(a); else abrir(a);
    });

    apps.forEach((a) => {
      const barraV = $('.barra', a);
      // un agarre abajo a la derecha para cambiar el tamaño
      const agarre = document.createElement('span'); agarre.className = 'agarre'; agarre.setAttribute('aria-hidden', 'true'); a.append(agarre);
      a.addEventListener('pointerdown', () => { if (enPc()) enfocar(a); });

      // arrastrar desde la barra de título (o achicar desde el agarre)
      const arrastre = (e, modo) => {
        if (!enPc() || e.button !== 0 || a.classList.contains('maxi')) return;
        if (modo === 'mover' && e.target.closest('a, button, .vbtn')) return;
        e.preventDefault();
        const x0 = e.clientX, y0 = e.clientY, l = a.offsetLeft, t = a.offsetTop, w = a.offsetWidth, h = a.offsetHeight;
        a.classList.add('moviendo');
        let ult = null, cuadro = 0;
        const pintar = () => {
          cuadro = 0; if (!ult) return;
          const dx = ult.clientX - x0, dy = ult.clientY - y0;
          if (modo === 'mover') ubicar(a, l + dx, t + dy, w, h); else ubicar(a, l, t, w + dx, h + dy);
        };
        const mover = (ev) => { ult = ev; if (!cuadro) cuadro = requestAnimationFrame(pintar); };
        const soltar = () => { if (cuadro) { cancelAnimationFrame(cuadro); pintar(); } a.classList.remove('moviendo'); document.removeEventListener('pointermove', mover); document.removeEventListener('pointerup', soltar); dispatchEvent(new Event('resize')); guardar(); };
        document.addEventListener('pointermove', mover); document.addEventListener('pointerup', soltar);
      };
      if (barraV) barraV.addEventListener('pointerdown', (e) => arrastre(e, 'mover'));
      agarre.addEventListener('pointerdown', (e) => arrastre(e, 'tam'));
      if (barraV) barraV.addEventListener('dblclick', (e) => { if (enPc() && !e.target.closest('a, button')) { a.classList.toggle('maxi'); dispatchEvent(new Event('resize')); guardar(); } });

      // los tres botones de la barra: minimizar, maximizar, cerrar
      $$('.vbtn', a).forEach((v) => {
        const [min, max, x] = v.children;
        min.addEventListener('click', () => cerrar(a));
        x.addEventListener('click', () => cerrar(a));
        max.addEventListener('click', () => { a.classList.toggle('maxi'); dispatchEvent(new Event('resize')); guardar(); });
      });
    });

    $$('.iconos a[data-abre]').forEach((l) => l.addEventListener('click', (e) => {
      const a = porNombre(l.dataset.abre); if (!a || !enPc()) return;
      e.preventDefault(); abrir(a);
    }));

    // los links internos (#trabajos) abren su ventana
    document.addEventListener('click', (e) => {
      const l = e.target.closest('a[href^="#"]'); if (!l || !enPc()) return;
      const d = document.getElementById(l.getAttribute('href').slice(1)); const a = d && d.closest('[data-app]');
      if (a) { e.preventDefault(); abrir(a); }
    });

    // al volver al inicio en la misma visita, las ventanas quedan como estaban
    let previo = null;
    try { previo = JSON.parse(sessionStorage.getItem('ventanas2') || 'null'); } catch (e) {}
    if (previo && enPc()) {
      Object.entries(previo).sort((p, q) => p[1].z - q[1].z).forEach(([id, v]) => {
        const a = porNombre(id); if (!a) return;
        if (v.w > 0 && v.h > 0) ubicar(a, v.x, v.y, v.w, v.h);
        a.classList.toggle('maxi', !!v.max);
        if (v.abierta) abrir(a, false);
      });
    }
    addEventListener('resize', () => { if (enPc()) apps.forEach((a) => a.classList.contains('abierta') && a.style.width && ubicar(a, a.offsetLeft, a.offsetTop, a.offsetWidth, a.offsetHeight)); });
  }
  // el programa de inicio: ESPARRAGO.EXE se abre solo cuando termina de prender
  const programaDeInicio = () => { if (enPc() && !apps.some((a) => a.classList.contains('abierta'))) setTimeout(() => abrir(apps[0]), 650); };

  /* ---------- encendido: apagada, línea, BIOS, logo, escritorio y el programa de inicio ---------- */
  const power = $('.power');
  const prender = $('.prender');
  let pasos = [];
  const terminarArranque = () => {
    pasos.forEach(clearTimeout); pasos = [];
    root.classList.remove('encender'); root.removeAttribute('data-fase');
    try { sessionStorage.setItem('encendido', '1'); } catch (e) {}
    SON.sonar('arranque');
    programaDeInicio();
  };
  const arrancar = () => {
    root.classList.remove('apagado'); if (power) power.setAttribute('aria-pressed', 'false');
    if (reduce) { terminarArranque(); return; }
    root.classList.add('encender');
    const fase = (f, ms) => pasos.push(setTimeout(() => root.setAttribute('data-fase', f), ms));
    root.setAttribute('data-fase', 'negro');
    fase('linea', 500); fase('bios', 1000); fase('logo', 3400); fase('escritorio', 6200);
    pasos.push(setTimeout(terminarArranque, 7000));
  };
  const apagar = (si) => {
    if (!si) { arrancar(); return; }
    pasos.forEach(clearTimeout); root.classList.remove('encender'); root.removeAttribute('data-fase');
    SON.sonar('apagar');
    root.classList.add('apagado'); if (power) power.setAttribute('aria-pressed', 'true');
    if (prender) setTimeout(() => prender.focus(), 600);
  };
  if (power) power.addEventListener('click', () => apagar(!root.classList.contains('apagado')));
  if (prender) prender.addEventListener('click', () => apagar(false));
  // cualquier tecla o clic durante el arranque lo salta
  const saltar = (e) => { if (root.classList.contains('encender') && !(e.target.closest && e.target.closest('.prender'))) terminarArranque(); };
  addEventListener('keydown', saltar); addEventListener('pointerdown', saltar);
  if (root.classList.contains('encender')) arrancar(); else programaDeInicio();

  /* ---------- lente de tubo: la curva de barril de RetroCAT sobre toda la pantalla ---------- */
  // Misma fórmula que crt_final.fsh de RetroCAT (curvatura 0.5): c *= 1 + k·|c|²; c *= 1 - 0.23·k, con k = 0.25.
  // La imagen se dobla con un filtro SVG; como el navegador no dobla los clics, una capa encima los
  // recibe y los manda al punto del contenido que se ve debajo del puntero.
  const tubo = $('.tubo');
  const K = 0.25;
  const doblar = (u, v) => { const cx = u - 0.5, cy = v - 0.5, f = (1 + K * (cx * cx + cy * cy)) * (1 - 0.23 * K); return [cx * f + 0.5, cy * f + 0.5]; };
  if (tubo && !reduce) {
    const armarMapa = () => {
      const W = tubo.offsetWidth, H = tubo.offsetHeight;
      if (!W || !H || !window.catMapa || window.catMapaMedida === W + 'x' + H) return;
      window.catMapa(W, H);
    };

    const capa = document.createElement('div'); capa.className = 'lente'; capa.setAttribute('aria-hidden', 'true'); document.body.append(capa);
    const encendida = () => root.classList.contains('lente-on');
    const actualizar = () => {
      const si = ES_PC.matches && !root.classList.contains('crt-off');
      root.classList.toggle('lente-on', si); if (si) armarMapa();
    };
    new MutationObserver(actualizar).observe(root, { attributes: true, attributeFilter: ['class'] });
    ES_PC.addEventListener('change', actualizar); addEventListener('resize', () => { if (encendida()) armarMapa(); });
    actualizar();

    const aContenido = (x, y) => { const r = tubo.getBoundingClientRect(), [su, sv] = doblar((x - r.left) / r.width, (y - r.top) / r.height); return [r.left + su * r.width, r.top + sv * r.height]; };
    const debajo = (x, y) => document.elementsFromPoint(x, y).find((el) => el !== capa);
    const enviar = (tipo, el, e, x, y, Clase = PointerEvent) => el.dispatchEvent(new Clase(tipo, {
      bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, screenX: e.screenX, screenY: e.screenY, button: e.button, buttons: e.buttons,
      pointerId: e.pointerId, pointerType: e.pointerType || 'mouse', isPrimary: true, detail: e.detail, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey,
    }));
    const rango = (el, x) => {
      const r = el.getBoundingClientRect(), p = Math.min(1, Math.max(0, (x - r.left) / r.width)), min = +el.min || 0, max = el.max === '' ? 100 : +el.max;
      el.value = min + p * (max - min); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    let apretado = null, encima = null, bajoPuntero = null, pulsado = null;
    const INTERACTIVO = '.vbtn i, a, button, .b, label, input, summary, [role=radio], .barra, .agarre, .archivos a';
    const marcarEncima = (el) => {
      const n = el && el.closest(INTERACTIVO);
      if (n === encima) return; if (encima) encima.removeAttribute('data-encima'); encima = n;
      if (n) { n.setAttribute('data-encima', ''); precargar(n); }
    };
    const marcarPulsado = (el) => { if (pulsado) pulsado.removeAttribute('data-apretado'); pulsado = el && el.closest(INTERACTIVO); if (pulsado) pulsado.setAttribute('data-apretado', ''); };
    // las páginas del sitio se preparan apenas el puntero pasa por su link: al hacer clic ya están
    const listas = new Set();
    const precargar = (n) => {
      const a = n.closest('a[href]'); if (!a || a.target || a.hasAttribute('download')) return;
      const u = new URL(a.href, location.href); if (u.origin !== location.origin || u.pathname === location.pathname || listas.has(u.pathname)) return;
      listas.add(u.pathname);
      if (HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) {
        const sr = document.createElement('script'); sr.type = 'speculationrules';
        sr.textContent = JSON.stringify({ prerender: [{ source: 'list', urls: [u.pathname] }] }); document.head.append(sr);
      } else { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = u.pathname; document.head.append(l); }
    };
    let ultMov = null, cuadroMov = 0;
    const procesarMov = () => {
      cuadroMov = 0; const e = ultMov; if (!e) return;
      const [x, y] = aContenido(e.clientX, e.clientY), el = apretado || debajo(x, y); if (!el) return;
      enviar('pointermove', el, e, x, y); enviar('mousemove', el, e, x, y, MouseEvent);
      if (!apretado) { marcarEncima(el); if (el !== bajoPuntero) { bajoPuntero = el; capa.style.cursor = getComputedStyle(el).cursor; } }
      else if (apretado.matches('input[type=range]')) rango(apretado, x);
    };
    capa.addEventListener('pointermove', (e) => { ultMov = e; if (!cuadroMov) cuadroMov = requestAnimationFrame(procesarMov); });
    capa.addEventListener('pointerleave', () => { marcarEncima(null); bajoPuntero = null; });
    capa.addEventListener('mousedown', (e) => e.preventDefault());
    // el clic real cae sobre la capa: no debe llegar al documento (cerraría el menú que el clic reenviado acaba de abrir)
    capa.addEventListener('click', (e) => e.stopPropagation());
    capa.addEventListener('pointerdown', (e) => {
      const [x, y] = aContenido(e.clientX, e.clientY), el = debajo(x, y); if (!el) return;
      if (cuadroMov) { cancelAnimationFrame(cuadroMov); procesarMov(); }
      apretado = el; marcarPulsado(el);
      enviar('pointerdown', el, e, x, y); enviar('mousedown', el, e, x, y, MouseEvent);
      const campo = el.closest('input:not([type=range]), textarea, select');
      if (campo) campo.focus({ preventScroll: true });
      else if (document.activeElement && document.activeElement.matches('input, textarea')) document.activeElement.blur();
      if (el.matches('input[type=range]')) rango(el, x);
    });
    addEventListener('pointerup', (e) => {
      if (!apretado) return;
      if (cuadroMov) { cancelAnimationFrame(cuadroMov); procesarMov(); }
      const p = apretado; apretado = null; marcarPulsado(null);
      if (e.target !== capa) return;
      const [x, y] = aContenido(e.clientX, e.clientY), el = debajo(x, y) || p;
      enviar('pointerup', p, e, x, y); enviar('mouseup', p, e, x, y, MouseEvent);
      if (el === p || p.contains(el) || el.contains(p)) enviar('click', el, e, x, y, MouseEvent);
    });
    capa.addEventListener('dblclick', (e) => { const [x, y] = aContenido(e.clientX, e.clientY), el = debajo(x, y); if (el) enviar('dblclick', el, e, x, y, MouseEvent); });
    const destinos = new Map();
    const deslizar = (el, dx, dy) => {
      let d = destinos.get(el);
      if (!d) { d = { x: el.scrollLeft, y: el.scrollTop }; destinos.set(el, d); requestAnimationFrame(function paso() {
        const maxX = el.scrollWidth - el.clientWidth, maxY = el.scrollHeight - el.clientHeight;
        d.x = Math.min(Math.max(d.x, 0), maxX); d.y = Math.min(Math.max(d.y, 0), maxY);
        const nx = el.scrollLeft + (d.x - el.scrollLeft) * 0.3, ny = el.scrollTop + (d.y - el.scrollTop) * 0.3;
        el.scrollLeft = Math.abs(d.x - nx) < 0.6 ? d.x : nx; el.scrollTop = Math.abs(d.y - ny) < 0.6 ? d.y : ny;
        if (Math.abs(el.scrollTop - d.y) < 0.6 && Math.abs(el.scrollLeft - d.x) < 0.6) destinos.delete(el); else requestAnimationFrame(paso);
      }); }
      d.x += dx; d.y += dy;
    };
    capa.addEventListener('wheel', (e) => {
      e.preventDefault();
      const [x, y] = aContenido(e.clientX, e.clientY); let el = debajo(x, y);
      const f = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
      while (el && el !== document.body) {
        const cs = getComputedStyle(el);
        if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1 && e.deltaY) { deslizar(el, e.deltaX * f, e.deltaY * f); return; }
        if (/(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1 && (e.deltaX || e.shiftKey)) { deslizar(el, (e.deltaX || e.deltaY) * f, 0); return; }
        el = el.parentElement;
      }
    }, { passive: false });
  }

  /* ---------- menú CAT-OS (solo en modo PC; en celular el logo sigue llevando al inicio) ---------- */
  const marca = $('.inicio-cat .marca'), menuCat = $('#menu-cat');
  if (marca && menuCat) {
    const cerrarMenu = () => { menuCat.hidden = true; marca.setAttribute('aria-expanded', 'false'); };
    marca.addEventListener('click', (e) => {
      if (!ES_PC.matches) return;
      e.preventDefault();
      const abrirlo = menuCat.hidden; menuCat.hidden = !abrirlo; SON.sonar(abrirlo ? 'menu' : 'clic'); marca.setAttribute('aria-expanded', String(abrirlo));
      if (abrirlo) { const p = $('a, button', menuCat); if (p) p.focus(); }
    });
    document.addEventListener('click', (e) => { if (!menuCat.hidden && !e.target.closest('.inicio-cat')) cerrarMenu(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menuCat.hidden) { cerrarMenu(); marca.focus(); } });
    menuCat.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cat]'); if (!b) return;
      cerrarMenu();
      if (b.dataset.cat === 'terminal') { const c = $('#cli'); if (c) c.focus(); }
      if (b.dataset.cat === 'apagar') apagar(true);
    });
  }

  /* ---------- protector de pantalla: el gato rebota tras dos minutos sin tocar nada ---------- */
  const prot = $('.protector');
  if (prot && !reduce) {
    let quieto;
    const despertar = () => { root.classList.remove('protegido'); clearTimeout(quieto); quieto = setTimeout(() => { if (ES_PC.matches && !root.classList.contains('apagado')) root.classList.add('protegido'); }, 120000); };
    ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((ev) => addEventListener(ev, despertar, { passive: true }));
    despertar();
  }

  /* ---------- reloj de la barra de tareas ---------- */
  const relojes = $$('[data-reloj]');
  const hora = () => { const d = new Date(); relojes.forEach((r) => (r.textContent = d.toLocaleTimeString(EN ? 'en-US' : 'es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }))); };
  if (relojes.length) { hora(); setInterval(hora, 20000); }

  /* ---------- entradas: cada bloque aparece una vez, los hermanos escalonados ---------- */
  const obs = io((es) => {
    const nuevos = es.filter((e) => e.isIntersecting).map((e) => e.target);
    nuevos.forEach((el, k) => { obs.unobserve(el); el.style.setProperty('--d', Math.min(k, 8) * 60 + 'ms'); el.classList.add('in'); });
  }, { rootMargin: '0px 0px -8% 0px' });
  if (obs && !reduce) $$('.rv').forEach((el) => obs.observe(el)); else $$('.rv').forEach((el) => el.classList.add('in'));
  // red de seguridad: si el navegador no avisa (pestaña en segundo plano, captura, lector), lo visible aparece igual
  // carruseles de Progreso: las flechas corren una pantalla y se apagan en los bordes
  $$('.carrusel-v').forEach((v) => {
    const pista = $('.carrusel', v), bs = $$('.car-b', v);
    const marcar = () => { const max = pista.scrollWidth - pista.clientWidth - 2; bs.forEach((b) => { b.disabled = b.dataset.dir < 0 ? pista.scrollLeft <= 2 : pista.scrollLeft >= max; }); };
    bs.forEach((b) => b.addEventListener('click', () => pista.scrollBy({ left: b.dataset.dir * pista.clientWidth * 0.9 })));
    pista.addEventListener('scroll', marcar, { passive: true }); addEventListener('resize', marcar); marcar();
  });
  setTimeout(() => $$('.rv:not(.in)').forEach((el) => { const r = el.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) el.classList.add('in'); }), 1500);

  /* ---------- títulos: nunca se cortan; si una palabra no entra, se achica la letra ---------- */
  const ajustar = (el) => {
    el.style.fontSize = '';
    let px = parseFloat(getComputedStyle(el).fontSize);
    // baja de a 2 px hasta que nada desborde (con un piso de 20 px)
    while (el.scrollWidth > el.clientWidth + 1 && px > 20) { px -= 2; el.style.fontSize = px + 'px'; }
  };
  const titulos = $$('.titulo-pag, .nombre, .grande');
  const ajustarTodos = () => titulos.forEach(ajustar);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(ajustarTodos); else ajustarTodos();
  if ('ResizeObserver' in window) { let t; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(ajustarTodos, 80); }).observe(document.body); }

  /* ---------- contadores que suben ---------- */
  const contar = (el, n) => {
    if (reduce || !n) { el.textContent = n; return; }
    const t0 = performance.now(), d = 700;
    const f = (t) => { const k = Math.min(1, (t - t0) / d); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  };
  $$('[data-cuenta]').forEach((el) => contar(el, +el.dataset.cuenta));

  /* ---------- GitHub: repos públicos (datos reales, se guardan una hora) ---------- */
  const usuario = ($('[data-gh-repos]') || $('[data-gh-lista]') || {}).dataset;
  const gh = usuario && (usuario.ghRepos || usuario.ghLista);
  if (gh) {
    const pintar = (repos) => {
      $$('[data-gh-repos]').forEach((el) => contar(el, repos.length));
      $$('[data-gh-lista]').forEach((ul) => {
        ul.innerHTML = repos.slice(0, 6).map((r) => {
          const dias = Math.round((Date.now() - new Date(r.pushed_at)) / 864e5);
          return `<li class="r"><a class="n" href="${r.html_url}">${r.name}</a><span class="d">${(r.description || '').replace(/</g, '&lt;')}</span><span class="chico">${dias < 1 ? tx('hoy', 'today') : dias === 1 ? tx('ayer', 'yesterday') : tx('hace ' + dias + ' d', dias + 'd ago')}</span></li>`;
        }).join('') || `<li class="chico">${tx('sin repos públicos', 'no public repos')}</li>`;
      });
    };
    let c = null;
    try { c = JSON.parse(sessionStorage.getItem('gh') || 'null'); } catch (e) {}
    if (c && Date.now() - c.t < 36e5) pintar(c.r);
    else fetch(`https://api.github.com/users/${gh}/repos?sort=pushed&per_page=100`).then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((r) => { r = r.filter((x) => !x.fork); try { sessionStorage.setItem('gh', JSON.stringify({ t: Date.now(), r: r.map(({ name, html_url, description, pushed_at }) => ({ name, html_url, description, pushed_at })) })); } catch (e) {} pintar(r); })
      .catch(() => { $$('[data-gh-repos]').forEach((el) => (el.textContent = '—')); $$('[data-gh-lista]').forEach((ul) => (ul.innerHTML = `<li class="chico">${tx('GitHub no respondió', 'GitHub did not answer')}</li>`)); });
  }

  /* ---------- videos: solo corren mientras se ven ---------- */
  const vo = io((es) => es.forEach((e) => (e.isIntersecting && !reduce ? e.target.play().catch(() => {}) : e.target.pause())), { threshold: 0.2 });
  $$('video[data-auto]').forEach((v) => { if (vo) vo.observe(v); });

  /* ---------- parallax de la captura (mouse o inclinación, sin rAF constante) ---------- */
  const par = $('[data-parallax]');
  if (par && !reduce && matchMedia('(pointer:fine)').matches) {
    let pend = false, x = 0, y = 0;
    par.addEventListener('pointermove', (e) => {
      const r = par.getBoundingClientRect(); x = (e.clientX - r.left) / r.width - 0.5; y = (e.clientY - r.top) / r.height - 0.5;
      if (pend) return; pend = true;
      requestAnimationFrame(() => { par.style.setProperty('--px', (x * -14).toFixed(1) + 'px'); par.style.setProperty('--py', (y * -10).toFixed(1) + 'px'); pend = false; });
    });
    par.addEventListener('pointerleave', () => { par.style.setProperty('--px', '0px'); par.style.setProperty('--py', '0px'); });
  }

  /* ---------- reproductor: capas sincronizadas y ecualizador que reacciona al audio ---------- */
  let temas = [];
  try { temas = JSON.parse(($('#temas') || {}).textContent || '[]'); } catch (e) {}
  const rep = { i: 0, pistas: [], sonando: false, ctx: null, an: null, datos: null, raf: 0 };
  const NOMBRE_CAPA = EN ? { base: 'base', rhythm: 'rhythm', ritmo: 'rhythm', lead: 'lead', melodia: 'lead', bajo: 'bass', bateria: 'drums', pad: 'pad', voz: 'vocals', mezcla: 'mix' } : { base: 'base', rhythm: 'ritmo', ritmo: 'ritmo', lead: 'melodía', melodia: 'melodía', bajo: 'bajo', bateria: 'batería', pad: 'pad', voz: 'voz', mezcla: 'mezcla' };
  function cargar(i) {
    rep.pistas.forEach((a) => { a.pause(); a.src = ''; });
    const t = temas[i];
    rep.pistas = t.capas.map((c) => { const a = new Audio(c.src); a.loop = true; a.preload = 'none'; a.crossOrigin = 'anonymous'; a.volume = 0.7; return a; });
    if (rep.ctx) rep.pistas.forEach((a) => rep.ctx.createMediaElementSource(a).connect(rep.an));
    $$('[data-rep-titulo]').forEach((el) => (el.textContent = t.titulo));
    $$('[data-rep-meta]').forEach((el) => (el.textContent = `${t.proyecto}${t.capas.length > 1 ? ' · ' + t.capas.length + tx(' capas', ' layers') : ''}`));
    $$('[data-rep-bpm]').forEach((el) => (el.textContent = t.bpm || '--'));
    $$('[data-rep-capas]').forEach((el) => {
      el.innerHTML = t.capas.length > 1 ? t.capas.map((c, k) => `<label>${NOMBRE_CAPA[c.capa] || c.capa}<input type="range" min="0" max="1" step="0.01" value="0.7" data-capa="${k}" aria-label="${tx('Volumen de ', 'Volume: ')}${NOMBRE_CAPA[c.capa] || c.capa}"></label>`).join('') : '';
    });
    $$('[data-rep-sig]').forEach((b) => (b.hidden = temas.length < 2));
  }
  function medir() {
    if (!rep.sonando || document.hidden) { rep.raf = 0; return; }
    rep.an.getByteFrequencyData(rep.datos);
    $$('.rep .eq').forEach((e) => e.classList.add('reactivo'));
    const bandas = [2, 5, 10, 20, 40];
    $$('.rep .eq i, .menu-eq i').forEach((el, k) => el.style.setProperty('--n', Math.max(0.15, rep.datos[bandas[k % 5]] / 255).toFixed(2)));
    rep.raf = requestAnimationFrame(medir);
  }
  function play(on) {
    rep.sonando = on;
    if (on && !rep.ctx && window.AudioContext) {
      try {
        rep.ctx = new AudioContext(); rep.an = rep.ctx.createAnalyser(); rep.an.fftSize = 128; rep.datos = new Uint8Array(rep.an.frequencyBinCount);
        rep.an.connect(rep.ctx.destination);
        rep.pistas.forEach((a) => rep.ctx.createMediaElementSource(a).connect(rep.an));
      } catch (e) { rep.ctx = null; }
    }
    if (rep.ctx && rep.ctx.state === 'suspended') rep.ctx.resume();
    const t0 = rep.pistas[0] ? rep.pistas[0].currentTime : 0;
    rep.pistas.forEach((a) => { if (on) { a.currentTime = t0; a.play().catch(() => {}); } else a.pause(); });
    $$('.rep').forEach((r) => r.classList.toggle('sonando', on));
    $$('[data-rep-play]').forEach((b) => { b.textContent = on ? tx('Pausa', 'Pause') : tx('Escuchar', 'Play'); b.setAttribute('aria-pressed', String(on)); });
    if (on && rep.an && !rep.raf) rep.raf = requestAnimationFrame(medir);
    if (!on) $$('.eq i').forEach((el) => el.style.removeProperty('--n'));
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && rep.sonando && rep.an && !rep.raf) rep.raf = requestAnimationFrame(medir); });
  if (temas.length) {
    cargar(0);
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-rep-play]')) play(!rep.sonando);
      if (e.target.closest('[data-rep-sig]')) { const s = rep.sonando; play(false); rep.i = (rep.i + 1) % temas.length; cargar(rep.i); if (s) play(true); }
    });
    document.addEventListener('input', (e) => { const r = e.target.closest('[data-capa]'); if (r && rep.pistas[+r.dataset.capa]) rep.pistas[+r.dataset.capa].volume = +r.value; });
  }

  /* ---------- filtros de sección ---------- */
  $$('.filtros').forEach((f) => {
    const items = $$('[data-estado]', f.parentElement).filter((el) => el.matches('.card, tr'));
    f.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      $$('button', f).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const [tipo, val] = b.dataset.f ? b.dataset.f.split(/:(.*)/) : ['', ''];
      items.forEach((el) => {
        const ok = !tipo || (tipo === 'e' ? el.dataset.estado === val : el.dataset.tags.split('|').includes(val));
        el.classList.toggle('oculta', !ok);
      });
      // los que quedan entran de nuevo, escalonados
      if (!reduce) items.filter((el) => !el.classList.contains('oculta')).forEach((el, k) => {
        el.classList.toggle('in', false); el.style.setProperty('--d', Math.min(k, 10) * 35 + 'ms');
        void el.offsetWidth; el.classList.add('in');
      });
    });
  });

  /* ---------- visor del proyecto ---------- */
  $$('[data-visor]').forEach((v) => {
    const pant = $('.visor-pant', v);
    v.addEventListener('click', (e) => {
      const b = e.target.closest('.miniaturas button'); if (!b) return;
      $$('.miniaturas button', v).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const pix = $('img', b).classList.contains('px');
      pant.innerHTML = b.dataset.tipo === 'v'
        ? `<video controls playsinline autoplay poster="${b.dataset.poster || ''}" src="${b.dataset.src}"></video>`
        : `<img src="${b.dataset.src}" alt="" class="${pix ? 'px' : ''}">`;
      if (!reduce) pant.firstElementChild.animate([{ opacity: 0, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.16,1,.3,1)' });
    });
  });

  /* ---------- videos de YouTube: solo la miniatura hasta que lo tocan ---------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-yt]'); if (!b) return;
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1&rel=0`;
    f.title = b.getAttribute('aria-label') || 'Video de YouTube';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true;
    b.replaceWith(f);
  });

  /* ---------- consola: navega y busca ---------- */
  const cli = $('#cli'), resp = $('#cli-resp');
  let indice = null;
  const cargarIndice = () => indice ? Promise.resolve(indice) : fetch(RAIZ + 'indice.json').then((r) => r.json()).then((j) => (indice = j)).catch(() => ({ secciones: [], trabajos: [] }));
  const decir = (html, abierta = false) => { resp.innerHTML = html; resp.classList.toggle('abierta', abierta); };
  const ir = (u) => { location.href = RAIZ + u; };
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const COMANDOS = {
    help: () => decir(tx('ls · cd &lt;sección&gt; · buscar &lt;algo&gt; · neofetch · ando · contacto · play · crt off|scan|full · arriba · clear', 'ls · cd &lt;section&gt; · search &lt;something&gt; · neofetch · now · contact · play · crt off|scan|full · top · clear'), true),
    ls: async () => { const j = await cargarIndice(); decir(j.secciones.map((s) => `<a href="${RAIZ}${s.slug}/">${s.slug}/</a>`).join('  ') + '  <a href="' + RAIZ + 'progreso/">en-que-ando/</a>  <a href="' + RAIZ + 'contacto/">contacto/</a>'); },
    cd: async (a) => {
      if (!a || a === '~' || a === '/') return ir('');
      if (a === '..') return ir(location.pathname.split('/').filter(Boolean).length > 1 ? '../' : '');
      const j = await cargarIndice(); const s = j.secciones.find((x) => x.slug.startsWith(norm(a)));
      if (s) ir(s.slug + '/'); else if (/^(contacto|ando|en-que-ando|progres)/.test(a)) ir(a.startsWith('cont') ? 'contacto/' : 'progreso/'); else SON.sonar('error'), decir(tx(`cd: ${a}: no existe. Probá ls`, `cd: ${a}: not found. Try ls`));
    },
    buscar: async (a) => {
      if (!a) return decir(tx('buscar qué? por ejemplo: buscar neoforge', 'search what? for example: search neoforge'));
      const j = await cargarIndice(); const q = norm(a);
      const palabras = q.split(/\s+/).filter(Boolean);
      const r = j.trabajos.filter((t) => { const h = norm(`${t.t} ${t.s} ${t.r} ${t.k} ${t.e} ${t.e === 'publicado' ? 'completado completed' : ''}`); return palabras.every((w) => h.includes(w)); }).slice(0, 8);
      decir(r.length ? r.map((t) => `<a href="${RAIZ}${t.u}">${t.s}/${t.t}</a> <span class="dato">${t.e === 'publicado' ? tx('completado', 'completed') : (t.e || '')}</span>`).join('<br>') : tx(`nada con "${a.replace(/</g, '')}"`, `nothing for "${a.replace(/</g, '')}"`), r.length > 1);
    },
    ando: () => ir('progreso/'), progreso: () => ir('progreso/'), progress: () => ir('progreso/'), contacto: () => ir('contacto/'), mail: () => ir('contacto/'), talk: () => ir('contacto/'),
    play: () => { const b = $('[data-rep-play]'); if (!b) return decir('acá no hay música. Probá en el inicio'); b.click(); decir(b.getAttribute('aria-pressed') === 'true' ? 'sonando' : 'en pausa'); },
    crt: (a) => { const m = ['off', 'scan', 'full'].includes(a) ? a : 'full'; $(`.selector button[data-m="${m}"]`).click(); decir(tx('modo ', 'mode ') + m.toUpperCase()); },
    arriba: () => { scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); decir(''); },
    clear: () => decir(''), whoami: () => decir(tx('visitante · bienvenido a la terminal de Esparrago', "visitor · welcome to Esparrago's terminal")),
    sudo: () => decir(tx('buen intento.', 'nice try.')),
    neofetch: async () => {
      const j = await cargarIndice();
      const pub = j.trabajos.filter((t) => t.e === 'publicado').length;
      const filas = [
        ['OS', 'CAT-OS v3.0'], ['Host', tx('Nave CAT-01', 'Ship CAT-01')], ['User', 'esparrago'],
        [tx('Rol', 'Role'), tx('Manager, Compositor y Diseñador', 'Manager, Composer & Designer')], [tx('Equipo', 'Team'), 'Elysis Creative'],
        [tx('Lenguajes', 'Languages'), 'Java, Rust, TypeScript'], [tx('Trabajos', 'Works'), `${j.trabajos.length} (${pub} ${tx('completados', 'completed')})`],
        [tx('Pantalla', 'Display'), (root.className.match(/crt-(\w+)/) || [, ''])[1].toUpperCase()],
      ];
      decir(filas.map(([k, v]) => `<span><span class="v">${k}</span>: ${v}</span>`).join(""), true);
    },
  };
  Object.assign(COMANDOS, { search: COMANDOS.buscar, find: COMANDOS.buscar, now: COMANDOS.ando, contact: COMANDOS.contacto, top: COMANDOS.arriba });
  if (cli) {
    $('#consola').addEventListener('submit', async (e) => {
      e.preventDefault(); const v = cli.value.trim(); cli.value = ''; if (!v) return;
      const [c, ...resto] = v.split(/\s+/); const a = resto.join(' ');
      const f = COMANDOS[norm(c)];
      if (f) await f(norm(a).trim() && !['buscar', 'search', 'find'].includes(c) ? norm(a) : a);
      else await COMANDOS.buscar(v); // si no es un comando, se busca
    });
    // atajo: "/" enfoca la consola
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && !/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); cli.focus(); }
      if (e.key === 'Escape' && document.activeElement === cli) { decir(''); cli.blur(); }
    });
    cli.addEventListener('focus', cargarIndice, { once: true });
  }

  /* ---------- contacto: chat que me llega ---------- */
  const chat = $('#chat');
  if (chat) {
    const form = $('#chat-in'), txt = $('#chat-txt'), chips = $('#chat-chips'), estado = $('[data-chat-estado]');
    // el webhook de Discord viene dado vuelta y en base64, para que no lo levanten los bots que leen el código
    const discord = (() => { try { return chat.dataset.dc ? atob(chat.dataset.dc).split('').reverse().join('') : ''; } catch (e) { return ''; } })();
    const destino = discord || chat.dataset.endpoint, correo = chat.dataset.email;
    const datos = {};
    const PASOS = [
      { k: 'nombre', p: tx('Hola, soy Esparrago. ¿Cómo te llamas?', "Hi, I'm Esparrago. What should I call you?"), ph: tx('tu nombre o alias', 'your name or nickname') },
      { k: 'tipo', p: (d) => tx(`Mucho gusto, ${d.nombre}. ¿En qué tipo de proyecto estás pensando?`, `Hey, ${d.nombre}. What do you have in mind?`), chips: EN ? ['A mod', 'An event', 'A model or art', 'Music', 'Something else'] : ['Un mod', 'Un evento', 'Un modelo o arte', 'Música', 'Otra cosa'], ph: tx('elige una opción o escribe', 'pick one or type') },
      { k: 'idea', p: tx('Cuéntame tu idea con el detalle que tengas. No hace falta que esté definida del todo.', 'Tell me the idea. Whatever you have, even if it is still rough.'), ph: tx('shift + enter para una nueva línea', 'shift + enter for a new line'), largo: true },
      { k: 'contacto', p: tx('¿Por qué medio prefieres que te responda? Discord, correo o el que uses.', 'Where should I reply? Discord, email or whatever you use.'), ph: tx('tu Discord o tu correo', 'your Discord or email') },
    ];
    let paso = 0;
    const cabEstado = $('[data-kim-escribe]');
    // la charla sobrevive si te vas a otra página y volvés
    const guardarChat = () => { try { sessionStorage.setItem('kim2-' + (EN ? 'en' : 'es'), JSON.stringify({ paso, datos, log: chat.innerHTML, op: chips.innerHTML })); } catch (e) {} };
    const recuperarChat = () => {
      try {
        const g = JSON.parse(sessionStorage.getItem('kim2-' + (EN ? 'en' : 'es')) || 'null'); if (!g || !g.log) return false;
        paso = g.paso; Object.assign(datos, g.datos); chat.innerHTML = g.log; chips.innerHTML = g.op || '';
        chat.querySelectorAll('.escribe').forEach((x) => x.remove()); chat.scrollTop = chat.scrollHeight;
        if (paso < PASOS.length) txt.placeholder = PASOS[paso].ph; else form.hidden = !chips.innerHTML;
        return true;
      } catch (e) { return false; }
    };
    const reiniciar = () => { chat.innerHTML = ''; paso = 0; Object.keys(datos).forEach((k) => delete datos[k]); form.hidden = false; pintarChips(); preguntar(); };
    const agregar = (cls, quien, texto) => {
      const m = document.createElement('div'); m.className = 'msg ' + cls;
      const h = new Date().toLocaleTimeString(EN ? 'en-US' : 'es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
      m.innerHTML = quien ? `<time>[${h}]</time><span class="quien">${quien}:</span>` : ''; m.append(document.createTextNode(texto));
      chat.append(m); chat.scrollTo({ top: chat.scrollHeight, behavior: reduce ? 'auto' : 'smooth' });
      if (cls.includes('yo')) SON.sonar('mensaje'); else if (cls.includes('vos')) SON.sonar('enviado');
      guardarChat(); return m;
    };
    const decirYo = (texto, despues) => {
      const e = document.createElement('div'); e.className = 'escribe'; e.innerHTML = tx('esparrago está escribiendo', 'esparrago is typing') + '<i>.</i><i>.</i><i>.</i>'; chat.append(e); chat.scrollTop = chat.scrollHeight;
      if (cabEstado) { cabEstado.textContent = tx('escribiendo…', 'typing…'); cabEstado.classList.add('escribiendo'); }
      setTimeout(() => { e.remove(); if (cabEstado) { cabEstado.textContent = tx('en línea', 'online'); cabEstado.classList.remove('escribiendo'); } agregar('yo', 'esparrago', texto); despues && despues(); }, reduce ? 0 : 450 + Math.min(texto.length * 12, 900));
    };
    const pintarChips = (lista) => { chips.innerHTML = (lista || []).map((c, i) => `<button type="button" data-v="${c}"><kbd>${i + 1}</kbd><span>${c}</span></button>`).join(''); guardarChat(); };
    const preguntar = () => {
      const p = PASOS[paso];
      decirYo(typeof p.p === 'function' ? p.p(datos) : p.p, () => { pintarChips(p.chips); txt.placeholder = p.ph; txt.focus({ preventScroll: true }); });
    };
    const enviar = async () => {
      form.hidden = true; chips.innerHTML = '';
      const resumen = `${tx('De', 'From')}: ${datos.nombre}\n${tx('Sobre', 'About')}: ${datos.tipo}\n${tx('Contacto', 'Contact')}: ${datos.contacto}\n\n${datos.idea}`;
      agregar('sistema', '', tx('— enviando —', '— sending —'));
      if (destino) {
        try {
          const cuerpo = discord ? {
            username: 'CAT Messenger',
            // etiqueta solo a quien figura en contacto_discord_usuario, nunca a @everyone
            ...(/^\d{15,22}$/.test(chat.dataset.dcu || '') ? { content: `<@${chat.dataset.dcu}>`, allowed_mentions: { users: [chat.dataset.dcu] } } : { allowed_mentions: { parse: [] } }),
            embeds: [{ title: `${datos.tipo} · ${datos.nombre}`.slice(0, 250), description: String(datos.idea || '').slice(0, 4000), color: 0x0cee00, timestamp: new Date().toISOString(),
              fields: [{ name: tx('Contacto', 'Contact'), value: String(datos.contacto || '-').slice(0, 1000), inline: true }, { name: 'Web', value: EN ? 'EN' : 'ES', inline: true }] }],
          } : null;
          const r = cuerpo ? await fetch(destino, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }) : await fetch(destino, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ ...datos, _subject: `Portafolio: ${datos.tipo} de ${datos.nombre}`, mensaje: resumen }) });
          if (!r.ok) throw 0;
          const j = await r.json().catch(() => ({}));
          if (j.success === false || j.success === 'false') throw 0;
          estado && (estado.textContent = tx('enviado', 'sent'));
          return decirYo(tx('Recibido. Te responderé por ' + datos.contacto + '. Gracias por escribir.', 'Got it. I will reply via ' + datos.contacto + '. Thanks for writing.'), () => chat.lastChild.classList.add('ok'));
        } catch (e) { /* cae al plan B */ }
      }
      if (correo) {
        decirYo(tx('No pude enviarlo desde aquí. Abriré tu correo con el mensaje ya escrito; solo tienes que pulsar enviar.', "I couldn't send it from here. I'll open your email with everything written, just hit send."));
        setTimeout(() => (location.href = `mailto:${correo}?subject=${encodeURIComponent('Portafolio: ' + datos.tipo)}&body=${encodeURIComponent(resumen)}`), 900);
      } else {
        decirYo(tx('El chat todavía no está conectado. Copia este mensaje y envíamelo por el medio que prefieras:', "The chat isn't connected yet. Copy this and send it to me wherever suits you:"));
        setTimeout(() => agregar('vos', tx('tu mensaje', 'your message'), resumen), reduce ? 0 : 1400);
      }
    };
    const responder = (v) => {
      v = v.trim(); if (!v) return;
      agregar('vos', tx('tú', 'you'), v); datos[PASOS[paso].k] = v; pintarChips(); paso++;
      if (paso < PASOS.length) preguntar();
      else decirYo(tx(`Resumen: ${datos.tipo.toLowerCase()}; te responderé por ${datos.contacto}. ¿Envío el mensaje?`, `To sum up: ${datos.tipo.toLowerCase()}, I'll reply via ${datos.contacto}. Send it?`), () => pintarChips([tx('Enviar mensaje', 'Send it'), tx('Empezar de nuevo', 'Start over')]));
    };
    form.addEventListener('submit', (e) => { e.preventDefault(); const v = txt.value; txt.value = ''; txt.style.height = ''; if (paso >= PASOS.length) return; responder(v); });
    txt.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
    txt.addEventListener('input', () => { txt.style.height = 'auto'; txt.style.height = txt.scrollHeight + 'px'; });
    chips.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const v = b.dataset.v || b.textContent;
      if (v === tx('Enviar mensaje', 'Send it')) return enviar();
      if (v === tx('Empezar de nuevo', 'Start over')) return reiniciar();
      responder(v);
    });
    // las respuestas se eligen también con las teclas 1 a 9 (si no estás escribiendo)
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !/^[1-9]$/.test(e.key)) return;
      if (document.activeElement === txt && txt.value) return;
      if (/input|textarea/i.test(document.activeElement.tagName) && document.activeElement !== txt) return;
      const b = chips.querySelectorAll('button')[+e.key - 1]; if (b) { e.preventDefault(); b.click(); }
    });
    const btnReset = $('[data-kim-reset]'); if (btnReset) btnReset.addEventListener('click', reiniciar);
    if (!recuperarChat()) preguntar();
  }
})();
