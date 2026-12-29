/* =========================================================
   Evan Gueniot-Collin — Portfolio · animations
   GSAP + ScrollTrigger + Lenis (smooth scroll)
   ========================================================= */
(() => {
  gsap.registerPlugin(ScrollTrigger);
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isDesktop = () => innerWidth > 900;

  /* ---------------- Split text ---------------- */
  function splitWords(el) {
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(' '); return; }
            const w = document.createElement('span');
            w.className = 'w'; w.textContent = part;
            frag.append(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(el);
    return $$('.w', el);
  }
  function splitChars(el) {
    const text = el.textContent;
    el.setAttribute('aria-label', text);
    el.textContent = '';
    text.split(/(\s+)/).forEach(word => {
      if (/^\s+$/.test(word)) { el.append(' '); return; }
      const ww = document.createElement('span');
      ww.style.display = 'inline-block'; ww.style.whiteSpace = 'nowrap';
      ww.setAttribute('aria-hidden', 'true');
      [...word].forEach(ch => {
        const wrap = document.createElement('span'); wrap.className = 'c-wrap';
        const c = document.createElement('span'); c.className = 'c'; c.textContent = ch;
        wrap.append(c); ww.append(wrap);
      });
      el.append(ww);
    });
    return $$('.c', el);
  }
  function splitLines(el) {
    const parts = el.innerHTML.split(/<br\s*\/?>/i);
    el.innerHTML = parts.map(p => `<span class="line"><span>${p.trim()}</span></span>`).join('');
    return $$('.line > span', el);
  }
  $$('[data-split="words"]').forEach(splitWords);
  $$('[data-split="chars"]').forEach(splitChars);
  $$('[data-split="lines"]').forEach(splitLines);

  /* ---------------- Smooth scroll ---------------- */
  const lenis = new Lenis({ lerp: reduce ? 0.12 : 0.075, wheelMultiplier: 0.95 });
  window.lenis = lenis;
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();

  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const t = $(id); if (!t) return;
    e.preventDefault();
    lenis.scrollTo(t, { duration: 1.6, easing: x => 1 - Math.pow(1 - x, 4) });
  }));

  /* ---------------- Header : cache / montre + contraste ---------------- */
  const header = $('.header');
  lenis.on('scroll', ({ scroll, direction }) => {
    header.classList.toggle('is-hidden', direction === 1 && scroll > innerHeight * 0.6);
  });

  /* ---------------- Curseur ---------------- */
  const cursor = $('.cursor');
  if (matchMedia('(hover:hover)').matches) {
    const dot = $('.cursor__dot'), ring = $('.cursor__ring'), label = $('.cursor__label');
    const dx = gsap.quickTo(dot, 'x', { duration: 0.1 }), dy = gsap.quickTo(dot, 'y', { duration: 0.1 });
    const rx = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' }), ry = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
    addEventListener('pointermove', e => { cursor.classList.add('is-active'); dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); });
    document.addEventListener('pointerover', e => {
      const lab = e.target.closest('[data-cursor]');
      const hov = e.target.closest('[data-hover], a, button');
      cursor.classList.toggle('has-label', !!lab);
      cursor.classList.toggle('is-hover', !!hov && !lab);
      if (lab) label.textContent = lab.dataset.cursor;
    });
  }

  /* ---------------- Boutons magnétiques ---------------- */
  $$('[data-magnetic]').forEach(btn => {
    const xTo = gsap.quickTo(btn, 'x', { duration: 0.6, ease: 'elastic.out(1,0.4)' });
    const yTo = gsap.quickTo(btn, 'y', { duration: 0.6, ease: 'elastic.out(1,0.4)' });
    btn.addEventListener('pointermove', e => {
      const r = btn.getBoundingClientRect();
      xTo((e.clientX - r.left - r.width / 2) * 0.3);
      yTo((e.clientY - r.top - r.height / 2) * 0.4);
    });
    btn.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });

  /* ---------------- Compteurs ---------------- */
  function countUp(el, dur = 1.6) {
    if (el.dataset.done) return; el.dataset.done = 1;
    const o = { v: 0 }, end = +el.dataset.count;
    gsap.to(o, { v: end, duration: dur, ease: 'power3.out', onUpdate: () => (el.textContent = Math.round(o.v)) });
  }

  /* =========================================================
     1. PRELOADER + INTRO HERO
     ========================================================= */
  const heroChars = $$('.hero__name .c');
  gsap.set(heroChars, { yPercent: 110 });
  gsap.set('.hero__kicker .line > span', { yPercent: 110 });
  gsap.set(['.hero__cards > *', '.hero__video'], { autoAlpha: 0, y: 30 });
  gsap.set('.header .pill', { yPercent: -160 });

  const imgs = $$('img');
  let loaded = 0;
  const counter = { v: 0 };
  const countEl = $('.js-count');
  const progress = () => Math.max(loaded / imgs.length, 0);
  imgs.forEach(img => {
    if (img.complete) loaded++;
    else img.addEventListener('load', () => loaded++, { once: true }), img.addEventListener('error', () => loaded++, { once: true });
  });

  // arrivée depuis une autre page du site : pas de preloader, le rideau de transition suffit
  const fromPage = document.documentElement.classList.contains('pt-on');
  const loadTl = gsap.timeline({ paused: fromPage });
  if (fromPage) requestAnimationFrame(() => intro(true));
  loadTl.to(counter, {
    v: 100, duration: reduce ? 0.2 : 2, ease: 'power2.inOut',
    onUpdate() {
      const v = Math.min(counter.v, 40 + progress() * 60);
      countEl.textContent = Math.round(v);
      gsap.set('.loader__bar span', { scaleX: v / 100 });
    }
  });
  loadTl.call(() => {
    const go = () => intro();
    if (loaded >= imgs.length) go(); else {
      const iv = setInterval(() => { if (loaded >= imgs.length) { clearInterval(iv); go(); } }, 80);
      setTimeout(() => { clearInterval(iv); go(); }, 4000);
    }
  });

  let introDone = false;
  function intro(fromRoom) {
    if (introDone) return; introDone = true;
    countEl.textContent = 100;
    gsap.set('.loader__bar span', { scaleX: 1 });
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    if (fromRoom) tl.set('.loader', { display: 'none' });
    else tl.to('.loader__inner', { yPercent: -40, autoAlpha: 0, duration: 0.6, ease: 'power3.in' })
      .to('.loader', { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut' }, '-=0.1');
    tl.from('.hero__bg', { scale: 1.35, duration: 2, ease: 'expo.out' }, fromRoom ? 0.2 : '-=0.75')
      .to('.header .pill', { yPercent: 0, duration: 1.2, stagger: 0.08 }, '-=1.6')
      .to('.hero__kicker .line > span', { yPercent: 0, duration: 1.1, stagger: 0.08 }, '-=1.4')
      .to(heroChars, { yPercent: 0, duration: 1.3, stagger: 0.025 }, '-=1.2')
      .to(['.hero__cards > *', '.hero__video'], { autoAlpha: 1, y: 0, duration: 1.2, stagger: 0.1 }, '-=1.1')
      .add(() => {
        document.body.classList.remove('is-loading');
        $('.loader').style.display = 'none';
        lenis.start();
        ScrollTrigger.sort(); ScrollTrigger.refresh();
      }, '-=1.4');
  }

  /* =========================================================
     2. HERO — parallax au scroll
     ========================================================= */
  gsap.to('.hero__bg', {
    yPercent: 22, scale: 1.08, ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
  });
  gsap.to('.hero__bottom', {
    y: () => -innerHeight * 0.25, autoAlpha: 0.2, ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
  });

  /* =========================================================
     3. TEXTES « statement » qui passent en blanc au scroll
     ========================================================= */
  $$('.statement').forEach(sec => {
    const words = $$('.w', sec);
    const tl = gsap.timeline({
      scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 0.6 }
    });
    // les mots passent en blanc sur les 2 premiers tiers du scroll, puis le texte reste blanc (pause)
    tl.to(words, { color: '#fafafa', stagger: 0.55 / words.length, duration: 0.12, ease: 'none' }, 0)
      .to({}, { duration: 0.35 });
  });

  /* ---- Transition parallax en sortie des textes (marche dans les deux sens) ---- */
  $$('.statement').forEach(sec => {
    gsap.fromTo($('.statement__sticky', sec), { y: 0 }, {
      y: () => innerHeight * 0.45, ease: 'none',
      scrollTrigger: { trigger: sec, start: 'bottom bottom', end: 'bottom top', scrub: 1, invalidateOnRefresh: true }
    });
    gsap.fromTo($('.statement__sticky', sec), { opacity: 1 }, {
      opacity: 0.25, ease: 'none',
      scrollTrigger: { trigger: sec, start: 'bottom 70%', end: 'bottom top', scrub: 1 }
    });
  });

  /* =========================================================
     4. PROFIL — mac à droite, mains en bas, tête qui se relève
        puis la photo se transforme en photo de profil
     ========================================================= */
  const profile = $('.profile');
  const frame = $('.js-ph-frame'), stage = $('.js-ph-stage');
  const slot = $('.js-about-slot'), portrait = $('.js-ph-portrait');
  const sticky = $('.profile__sticky');
  const aboutWords = $$('.about__text .w');
  const geo = {};
  function measure() {
    const s = sticky.getBoundingClientRect(), r = slot.getBoundingClientRect();
    geo.vw = s.width; geo.vh = s.height;
    geo.l = r.left - s.left; geo.t = r.top - s.top; geo.w = r.width; geo.h = r.height;
    geo.W = stage.offsetWidth; geo.H = stage.offsetHeight;
    Object.assign(portrait.style, { left: geo.l + 'px', top: geo.t + 'px', width: geo.w + 'px', height: geo.h + 'px' });
    // la dernière image de la séquence doit se poser exactement sur le portrait :
    // on aligne l'oreille et le bout du nez des deux photos
    const F = { w: 1672, ear: [605, 355], nose: [920, 295] };          // dernière image de la séquence
    const P = { w: 1312, h: 1240, ear: [500, 560], nose: [1100, 480] }; // portrait (object-fit: cover)
    const c = Math.max(geo.w / P.w, geo.h / P.h);
    const ox = (geo.w - P.w * c) / 2, oy = (geo.h - P.h * c) / 2;
    const k = geo.W / F.w;
    const dF = Math.hypot(F.nose[0] - F.ear[0], F.nose[1] - F.ear[1]) * k;
    const dP = Math.hypot(P.nose[0] - P.ear[0], P.nose[1] - P.ear[1]) * c;
    geo.s = dP / dF;
    const mF = [(F.ear[0] + F.nose[0]) / 2 * k, (F.ear[1] + F.nose[1]) / 2 * k];
    const mP = [geo.l + ox + (P.ear[0] + P.nose[0]) / 2 * c, geo.t + oy + (P.ear[1] + P.nose[1]) / 2 * c];
    geo.x = mP[0] - geo.vw / 2 - (mF[0] - geo.W / 2) * geo.s;
    geo.y = mP[1] - geo.vh / 2 - (mF[1] - geo.H / 2) * geo.s;
  }
  measure();
  ScrollTrigger.addEventListener('refreshInit', measure);
  gsap.set(stage, { xPercent: -50, yPercent: -50 });
  gsap.set(frame, { clipPath: 'inset(0px 0px 0px 0px round 0px)' });
  gsap.set('.about__line', { scaleX: 0, transformOrigin: 'left' });
  gsap.set('.stat', { autoAlpha: 0, y: 30 });
  gsap.set('.about .flower', { scale: 0, rotate: -90 });

  /* --- Séquence d'images pilotée par le scroll (canvas) --- */
  const seqCanvas = $('.js-seq'), ctx = seqCanvas.getContext('2d');
  const N = +seqCanvas.dataset.frames;
  const pad = n => String(n).padStart(3, '0');
  const frames = [];
  const seq = { f: 0 };
  let drawn = -1;
  function drawFrame(i, force) {
    i = Math.max(0, Math.min(N - 1, Math.round(i)));
    if (i === drawn && !force) return;
    let img = frames[i];
    if (!img || !img.naturalWidth) {               // image pas encore chargée : la plus proche
      for (let d = 1; d < N; d++) {
        const a = frames[i - d], b = frames[i + d];
        if (a && a.naturalWidth) { img = a; break; }
        if (b && b.naturalWidth) { img = b; break; }
      }
    }
    if (!img || !img.naturalWidth) return;
    ctx.drawImage(img, 0, 0, seqCanvas.width, seqCanvas.height);
    drawn = i;
  }
  function sizeCanvas() {
    // la séquence fait 1672 px de large : inutile de calculer bien plus que ça
    const dpr = Math.max(0.75, Math.min(devicePixelRatio || 1, 2, 2600 / Math.max(1, stage.offsetWidth)));
    seqCanvas.width = Math.round(stage.offsetWidth * dpr);
    seqCanvas.height = Math.round(stage.offsetHeight * dpr);
    ctx.imageSmoothingQuality = 'high';
    drawFrame(seq.f, true);
  }
  // première image en priorité, puis le reste
  for (let i = 0; i < N; i++) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { if (Math.round(seq.f) === i || drawn === -1) drawFrame(seq.f, true); };
    frames[i] = img;
  }
  frames[0].src = `${seqCanvas.dataset.path}${pad(0)}.${seqCanvas.dataset.ext}`;
  frames[N - 1].src = `${seqCanvas.dataset.path}${pad(N - 1)}.${seqCanvas.dataset.ext}`;
  // le reste de la séquence se charge après la page (le hero passe en priorité)
  const loadRest = () => { for (let i = 1; i < N - 1; i++) frames[i].src = `${seqCanvas.dataset.path}${pad(i)}.${seqCanvas.dataset.ext}`; };
  if (document.readyState === 'complete') setTimeout(loadRest, 300); else addEventListener('load', () => setTimeout(loadRest, 300), { once: true });
  sizeCanvas();
  addEventListener('resize', sizeCanvas);

  const ptl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: profile, start: 'top top', end: 'bottom bottom', scrub: 0.6,
      invalidateOnRefresh: true,
      onUpdate(self) {
      }
    }
  });
  // Phase A : la séquence (mac à droite, mains en bas, tête qui se relève)
  ptl.to(seq, { f: N - 1, duration: 1.4, ease: 'none', onUpdate: () => drawFrame(seq.f) }, 0)
     .to({}, { duration: 0.2 })
  // Phase B : la photo rétrécit jusqu'au cadre « profil »
     .to(frame, {
        clipPath: () => `inset(${geo.t}px ${geo.vw - geo.l - geo.w}px ${geo.vh - geo.t - geo.h}px ${geo.l}px round 24px)`,
        duration: 1.1, ease: 'power3.inOut'
     }, 'shrink')
     .to(stage, { x: () => geo.x, y: () => geo.y, scale: () => geo.s, duration: 1.1, ease: 'power3.inOut' }, 'shrink')
     .to(portrait, { opacity: 1, duration: 0.15 }, 'shrink+=1.02')
  // Phase C : le texte « à propos » se révèle
     .to(aboutWords, { color: '#151515', stagger: 1.3 / aboutWords.length, duration: 0.2 }, 'shrink+=0.9')
     .to('.about__line', { scaleX: 1, duration: 0.4, ease: 'power2.out' }, '>-0.2')
     .to('.stat', { autoAlpha: 1, y: 0, stagger: 0.06, duration: 0.3, ease: 'power2.out' }, '<0.05')
     .to($$('.about [data-count]').map(el => { const o = { v: 0 }; o.el = el; return o; }),
         { v: i => +$$('.about [data-count]')[i].dataset.count, duration: 0.55, stagger: 0.06, ease: 'power2.out',
           onUpdate() { this.targets().forEach(o => (o.el.textContent = Math.round(o.v))); } }, '<0.1')
     .to('.about .flower', { scale: 1, rotate: 0, duration: 0.35, ease: 'back.out(2)' }, '>0.05')
     .to({}, { duration: 1.1 });   // pause : tout est affiché, on a le temps de lire
  gsap.set(aboutWords, { color: '#cfcfcf' });

  /* =========================================================
     5. TITRES DE SECTION — lignes qui montent
     ========================================================= */
  $$('.sec-title').forEach(t => {
    gsap.fromTo($$('.line > span', t), { yPercent: 110 }, {
      yPercent: 0, duration: reduce ? 0.3 : 1.2, stagger: 0.1, ease: 'expo.out',
      scrollTrigger: { trigger: t, start: 'top 85%' }
    });
  });
  $$('.sec-head .btn').forEach(b => gsap.fromTo(b, { autoAlpha: 0, x: 40 }, {
    autoAlpha: 1, x: 0, duration: reduce ? 0.3 : 1, ease: 'expo.out', scrollTrigger: { trigger: b, start: 'top 90%' }
  }));

  /* =========================================================
     7. COMPÉTENCES — sticker qu'on décolle
     ========================================================= */
  const dot = (p, u) => p[0] * u[0] + p[1] * u[1];
  function clipHalf(poly, u, d, keepAbove) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const da = dot(a, u) - d, db = dot(b, u) - d;
      const ina = keepAbove ? da >= 0 : da < 0, inb = keepAbove ? db >= 0 : db < 0;
      if (ina) out.push(a);
      if (ina !== inb) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    return out;
  }
  const toPoly = (pts, ox = 0, oy = 0) =>
    pts.length < 3 ? 'polygon(0 0, 0 0, 0 0)' : `polygon(${pts.map(p => `${(p[0] + ox).toFixed(1)}px ${(p[1] + oy).toFixed(1)}px`).join(',')})`;

  $$('.js-peel').forEach(skill => {
    const peel = $('.peel', skill), cover = $('.peel__cover', skill), back = $('.peel__back', skill);
    const sticker = $('.sticker', skill);
    const body = $$('.skill__title, .skill__desc, .tags, .link-arrow', skill);
    let busy = false;

    // le dos du sticker est 3x plus grand pour pouvoir déborder de la card
    Object.assign(back.style, { inset: '-100%', borderRadius: '0' });

    // géométrie du décollement (depuis le coin haut gauche)
    let w, h, u, rect, max;
    const st = { d: 0 };
    const geom = () => {
      w = peel.offsetWidth; h = peel.offsetHeight;
      u = [1, 0.62]; const n = Math.hypot(...u); u = [u[0] / n, u[1] / n];
      rect = [[0, 0], [w, 0], [w, h], [0, h]];
      max = w * u[0] + h * u[1];
      const ang = Math.atan2(u[0], -u[1]) * 180 / Math.PI;
      back.style.background = `linear-gradient(${ang + 180}deg, #f7f7f7 0%, #e9e9e9 35%, #ffffff 55%, #cfcfcf 100%)`;
    };
    const render = () => {
      const d = st.d;
      cover.style.clipPath = toPoly(clipHalf(rect, u, d, true));
      const peeled = clipHalf(rect, u, d, false).map(p => {
        const k = 2 * (d - dot(p, u));
        return [p[0] + k * u[0], p[1] + k * u[1]];
      });
      back.style.clipPath = toPoly(peeled, w, h);
    };
    // petite languette déjà décollée en haut à gauche : on comprend que ça se décolle
    const TAB = () => Math.min(56, max * 0.06);
    const rest = () => { geom(); st.d = TAB(); render(); };
    requestAnimationFrame(rest); addEventListener('resize', () => { if (!busy) rest(); });
    cover.addEventListener('mouseenter', () => { if (!busy) gsap.to(st, { d: TAB() * 1.7, duration: 0.45, ease: 'power3.out', onUpdate: render }); });
    cover.addEventListener('mouseleave', () => { if (!busy) gsap.to(st, { d: TAB(), duration: 0.5, ease: 'power3.out', onUpdate: render }); });

    const start = () => {
      if (busy) return; busy = true;
      gsap.killTweensOf(st);
      gsap.timeline({ onComplete: () => { skill.classList.add('is-revealed'); cursor.classList.remove('has-label'); } })
        .to(sticker, { scale: 0.94, rotate: 2, duration: 0.18, ease: 'power2.out' })
        .to(st, { d: max * 0.12, duration: 0.3, ease: 'power2.out', onUpdate: render }, '<0.05')
        .to(st, { d: max * 1.02, duration: 1.05, ease: 'power3.inOut', onUpdate: render })
        .to(back, { autoAlpha: 0, x: w * 0.12, y: h * 0.25, rotate: 4, duration: 0.45, ease: 'power2.in' }, '-=0.32')
        .from(body, { autoAlpha: 0, y: 14, stagger: 0.05, duration: 0.7, ease: 'expo.out', clearProps: 'all' }, '-=1.0');
    };
    cover.addEventListener('click', start);
  });

  // entrée des cards
  // valeurs de départ ET d'arrivée explicites : les cards finissent toujours visibles
  gsap.fromTo('.skill', { y: 60, autoAlpha: 0 }, {
    y: 0, autoAlpha: 1, stagger: 0.1, duration: reduce ? 0.3 : 1.2, ease: 'expo.out', clearProps: 'transform,opacity,visibility',
    scrollTrigger: { trigger: '.skills__grid', start: 'top 85%', once: true }
  });

  // la section marque un arrêt : on ne peut pas la traverser d'un seul coup de molette
  gsap.matchMedia().add('(min-width: 901px)', () => {
    // le blocage se cale sur le contenu (titre + compétences) centré sous le menu, pas sur le bas de la section
    const box = $('.skills > .container');
    ScrollTrigger.create({ trigger: box, pin: '.skills', start: () => (box.offsetHeight > innerHeight - 140 ? 'top top+=110' : 'center center+=45'), end: '+=40%', pinSpacing: true, anticipatePin: 1, invalidateOnRefresh: true, refreshPriority: 30 });
  });

  /* =========================================================
     6. PROJETS — chaque card passe par-dessus la précédente
     ========================================================= */
  const projects = $$('.project');
  // voile sombre posé sur chaque bloc (et pas sur toute la card) : rien ne grise l'espace entre les 2 blocs
  const shades = projects.map(p => $$('.project__info, .project__media', p).map(b => {
    const sh = document.createElement('div'); sh.className = 'project__shade'; b.append(sh); return sh;
  }));
  const mm = gsap.matchMedia();
  mm.add('(min-width: 901px)', () => {
    gsap.set(projects, { zIndex: i => i + 1 });
    const steps = projects.length - 1;
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: '.projects__pin', start: 'top top',
        end: () => '+=' + innerHeight * 1.2 * steps,
        pin: true, scrub: 0.8, anticipatePin: 1, invalidateOnRefresh: true, refreshPriority: 20
      }
    });
    // chaque projet reste un moment à l'écran (lecture + bouton « voir les détails ») avant le suivant
    const HOLD = 0.55;
    for (let k = 1; k <= steps; k++) {
      const at = HOLD + (k - 1) * (1 + HOLD);
      tl.fromTo(projects[k], { y: () => innerHeight * 0.75 }, { y: 0, duration: 1, ease: 'power2.out', immediateRender: true }, at);
      // superposition : les projets précédents reculent et dépassent légèrement en haut
      // superposition légère : seul le projet précédent dépasse un peu, les plus anciens disparaissent
      tl.to(projects[k - 1], { scale: 0.97, y: -14, duration: 1, ease: 'power2.out' }, at)
        .to(shades[k - 1], { opacity: 0.35, duration: 1, ease: 'power2.out' }, at);
      if (k >= 2) tl.to(projects[k - 2], { autoAlpha: 0, duration: 0.4, ease: 'power1.in' }, at);
    }
    tl.to({}, { duration: HOLD });
  });
  mm.add('(max-width: 900px)', () => {
    projects.forEach(p => gsap.fromTo(p, { y: 60, autoAlpha: 0 }, {
      y: 0, autoAlpha: 1, duration: reduce ? 0.3 : 1, ease: 'expo.out',
      scrollTrigger: { trigger: p, start: 'top 88%' }
    }));
  });

  /* =========================================================
     8. TÉMOIGNAGES — parallax simple
     ========================================================= */
  /* le bloc témoignages reste statique ; transition parallax entre compétences et témoignages */
  gsap.fromTo('.skills > .container', { y: 0, opacity: 1 }, {
    y: () => innerHeight * 0.4, opacity: 0.35, ease: 'none',
    scrollTrigger: { trigger: '.projects', start: 'top bottom', end: 'top top', scrub: 1, invalidateOnRefresh: true }
  });
  gsap.fromTo('.reviews .flower', { rotate: -180, scale: 0 }, {
    rotate: 0, scale: 1, duration: reduce ? 0.3 : 1.2, ease: 'back.out(1.6)',
    scrollTrigger: { trigger: '.reviews__head', start: 'top 80%' }
  });
  ScrollTrigger.create({
    trigger: '.r-card__stats', start: 'top 90%', once: true,
    onEnter: () => $$('.r-card [data-count]').forEach(el => countUp(el))
  });

  // léger arrêt sur les avis avant d'arriver au footer
  gsap.matchMedia().add('(min-width: 901px)', () => {
    ScrollTrigger.create({ trigger: '.reviews', pin: true, start: 'bottom bottom', end: '+=35%', pinSpacing: true, anticipatePin: 1, invalidateOnRefresh: true, refreshPriority: 10 });
  });

  /* =========================================================
     9. FOOTER
     ========================================================= */
  gsap.fromTo('.footer__title .c', { yPercent: 110 }, {
    yPercent: 0, duration: reduce ? 0.3 : 1.1, stagger: 0.022, ease: 'expo.out',
    scrollTrigger: { trigger: '.footer__title', start: 'top 85%' }
  });
  gsap.fromTo('.footer .btn--xl', { autoAlpha: 0, scale: 0.8 }, {
    autoAlpha: 1, scale: 1, duration: reduce ? 0.3 : 1, ease: 'back.out(1.7)',
    scrollTrigger: { trigger: '.footer .btn--xl', start: 'top 92%' }
  });
    gsap.fromTo('.footer__giant span', { yPercent: 100 }, {
    yPercent: 0, stagger: 0.06, ease: 'none',
    scrollTrigger: { trigger: '.footer__giant', start: 'top bottom', end: 'bottom bottom', scrub: 0.6 }
  });

  /* ---------------- Header lisible sur fonds clairs ---------------- */
  $$('.profile, .skills, .reviews, .footer').forEach(sec => {
    ScrollTrigger.create({
      trigger: sec, start: 'top 6%', end: 'bottom 6%',
      onToggle: self => header.classList.toggle('is-on-light', self.isActive)
    });
  });

  // les déclencheurs créés avant l'épinglage des projets doivent tenir compte de l'espace qu'il ajoute
  ScrollTrigger.sort();
  ScrollTrigger.refresh();
  addEventListener('load', () => { ScrollTrigger.sort(); ScrollTrigger.refresh(); });
})();

/* ===== Survol des projets Karadoc et Casa Hinata : le site défile dans un écran ===== */
(() => {
  if (!matchMedia('(hover: hover)').matches) return;
  document.querySelectorAll('.project__media').forEach(media => {
    const v = media.querySelector('.project__preview video');
    if (!v) return;
    let leaveT;
    media.addEventListener('mouseenter', () => {
      clearTimeout(leaveT);
      if (!v.src) { v.src = v.dataset.src; v.preload = 'auto'; }
      media.classList.add('is-previewing');
      const p = v.play(); if (p && p.catch) p.catch(() => {});
    });
    media.addEventListener('mouseleave', () => {
      media.classList.remove('is-previewing');
      leaveT = setTimeout(() => { v.pause(); v.currentTime = 0; }, 600);
    });
  });
})();

/* Vidéo de fond du hero : ralentie pour suivre le rythme du site */
(() => {
  const v = document.querySelector('.hero__vid');
  if (!v) return;
  const slow = () => { v.playbackRate = 0.45; };
  slow(); v.addEventListener('loadedmetadata', slow); v.addEventListener('play', slow);
  // relance si le navigateur n'a pas démarré la lecture tout seul (économie d'énergie, onglet en arrière-plan…)
  v.muted = true;
  const kick = () => { if (v.paused && !document.hidden) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } };
  ['canplay', 'loadeddata', 'stalled', 'suspend'].forEach(ev => v.addEventListener(ev, kick));
  document.addEventListener('visibilitychange', kick);
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => addEventListener(ev, kick, { passive: true }));
  new IntersectionObserver(([e]) => { if (e.isIntersecting) kick(); }).observe(v);
  setTimeout(kick, 1500);
})();

/* =========================================================
   Témoignages : clic sur la 2e photo -> l'avis suivant
   ========================================================= */
(() => {
  const row = document.querySelector('.reviews__row');
  const btn = row && row.querySelector('.js-review-switch');
  if (!btn) return;
  const REVIEWS = [
    { img: 'assets/temoin-alexis.webp', name: 'Alexis Limouzin', role: 'CEO, NightPass',
      brand: '<img src="assets/projets/logo-nightpass.webp" alt="NightPass">',
      quote: "“Evan a fait preuve d'un sens aigu de l'esthétique et d'une réelle capacité à traduire l'identité visuelle de NightPass en supports cohérents et impactants”",
      stats: [['+', 10, ''], ['+', 45, '%'], ['+', 15, '%']] },
    { img: 'assets/temoin-2.webp', name: 'Matheo Gomez', role: 'CEO, Wevos Agency',
      brand: '<p class="r-card__brand">Wevos Agency</p>',
      quote: "“Evan a su concevoir des sites web modernes et impactants, reflétant parfaitement ma vision des choses et l'identité visuelle de Wevos Agency.”",
      stats: [['', 3, '+'], ['+', 25, '%'], ['+', 11, '%']] }
  ];
  let cur = 0, busy = false;
  const card = row.querySelector('.r-card'), main = row.querySelector('.r-photo--main');
  const parts = () => [card.querySelector('.r-card__logo'), card.querySelector('.r-card__quote'), card.querySelector('.r-card__name'), card.querySelector('.r-card__role'), ...card.querySelectorAll('.r-card__stats > div')];
  // slide horizontal : l'ancienne image part à gauche, la nouvelle arrive de la droite
  function slide(box, src, alt) {
    const old = box.querySelector('img'); const img = new Image(); img.src = src; img.alt = alt;
    box.appendChild(img);
    return gsap.timeline({ onComplete: () => old.remove() })
      .fromTo(img, { xPercent: 100 }, { xPercent: 0, duration: 1, ease: 'expo.inOut' })
      .to(old, { xPercent: -100, duration: 1, ease: 'expo.inOut' }, 0);
  }
  function fill(r) {
    card.querySelector('.r-card__logo').innerHTML = r.brand;
    card.querySelector('.r-card__quote').textContent = r.quote;
    card.querySelector('.r-card__name').textContent = r.name;
    card.querySelector('.r-card__role').textContent = r.role;
    card.querySelectorAll('.r-card__num').forEach((el, i) => {
      const [pre, n, suf] = r.stats[i];
      el.innerHTML = `${pre}<span>0</span>${suf}`;
      const o = { v: 0 }, sp = el.querySelector('span');
      gsap.to(o, { v: n, duration: 1.4, delay: 0.2 + i * 0.08, ease: 'power3.out', onUpdate: () => (sp.textContent = Math.round(o.v)) });
    });
  }
  btn.addEventListener('click', () => {
    if (busy) return; busy = true;
    const next = (cur + 1) % REVIEWS.length, prev = cur; cur = next;
    const tl = gsap.timeline({ onComplete: () => (busy = false) });
    tl.to(parts(), { x: -60, autoAlpha: 0, stagger: 0.03, duration: 0.4, ease: 'power2.in' })
      .add(() => fill(REVIEWS[next]))
      .fromTo(parts(), { x: 60, autoAlpha: 0 }, { x: 0, autoAlpha: 1, stagger: 0.05, duration: 0.8, ease: 'expo.out' });
    tl.add(slide(main, REVIEWS[next].img, REVIEWS[next].name), 0);
    tl.add(slide(btn, REVIEWS[prev].img, REVIEWS[prev].name), 0.06);
  });
})();

/* vidéo du hero : clic -> lecture en grand avec le son des contrôles */
(() => {
  const btn = document.querySelector('.hero__video'), lb = document.querySelector('.reel-lb');
  if (!btn || !lb) return;
  const v = lb.querySelector('video');
  const open = () => {
    gsap.to(lb, { autoAlpha: 1, duration: 0.5, ease: 'power2.out' });
    gsap.fromTo(v, { scale: 0.9, y: 40 }, { scale: 1, y: 0, duration: 0.8, ease: 'expo.out' });
    v.currentTime = 0; v.play().catch(() => {});
    window.lenis && window.lenis.stop && window.lenis.stop();
  };
  const close = () => {
    v.pause(); gsap.to(lb, { autoAlpha: 0, duration: 0.4, ease: 'power2.in' });
    window.lenis && window.lenis.start && window.lenis.start();
  };
  btn.addEventListener('click', open);
  lb.querySelector('.reel-lb__close').addEventListener('click', close);
  lb.addEventListener('click', e => { if (e.target === lb) close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
})();

/* clic sur l'image / la preview d'un projet -> sa page détails */
(() => {
  document.querySelectorAll('.project').forEach(p => {
    const media = p.querySelector('.project__media'), link = p.querySelector('.project__info .link-arrow');
    if (!media || !link) return;
    media.style.cursor = 'pointer';
    media.setAttribute('role', 'link');
    media.addEventListener('click', () => { const h = link.getAttribute('href'); window.pageGo ? window.pageGo(new URL(h, location.href).href) : (location.href = h); });
  });
})();

/* arrivée depuis une autre page vers une section (ex. « Compétences ») : on y descend sans #ancre dans l'adresse */
(() => {
  let g = null;
  try { g = sessionStorage.getItem('goto'); sessionStorage.removeItem('goto'); } catch (e) {}
  if (!g && location.hash) g = location.hash;
  if (!g || g === '#accueil') return;
  const go = () => {
    const t = document.querySelector(g); if (!t) return;
    ScrollTrigger.refresh();
    if (window.lenis) window.lenis.scrollTo(t, { immediate: true, force: true }); else t.scrollIntoView();
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  };
  if (document.readyState === 'complete') setTimeout(go, 700); else addEventListener('load', () => setTimeout(go, 700), { once: true });
})();

