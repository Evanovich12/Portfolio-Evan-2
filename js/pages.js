/* =========================================================
   Pages détails projets + contact : scroll fluide, apparitions,
   parallax des images, curseur, footer, formulaire.
   ========================================================= */
(() => {
  document.documentElement.classList.add('js');
  gsap.registerPlugin(ScrollTrigger);
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- scroll fluide ---- */
  const lenis = new Lenis({ lerp: reduce ? 0.12 : 0.075, wheelMultiplier: 0.95 });
  window.lenis = lenis;
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  /* ---- header : se cache en descendant, reste lisible sur fond clair ---- */
  const header = $('.header');
  if (document.body.classList.contains('is-light')) header.classList.add('is-on-light');
  lenis.on('scroll', ({ scroll, direction }) => {
    header.classList.toggle('is-hidden', direction === 1 && scroll > 200);
  });
  ScrollTrigger.create({
    trigger: '.footer', start: 'top 6%', end: 'bottom top',
    onToggle: self => header.classList.toggle('is-on-light', self.isActive || document.body.classList.contains('is-light'))
  });

  /* ---- entrée du header ---- */
  gsap.fromTo('.header .pill', { yPercent: -160 }, { yPercent: 0, duration: 1.2, stagger: 0.08, ease: 'expo.out', delay: 0.1 });

  /* ---- curseur ---- */
  const cursor = $('.cursor');
  if (cursor && matchMedia('(hover:hover)').matches) {
    const dot = $('.cursor__dot'), ring = $('.cursor__ring'), label = $('.cursor__label');
    const dx = gsap.quickTo(dot, 'x', { duration: 0.1 }), dy = gsap.quickTo(dot, 'y', { duration: 0.1 });
    const rx = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' }), ry = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
    addEventListener('pointermove', e => { cursor.classList.add('is-active'); dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); });
    document.addEventListener('pointerover', e => {
      const lab = e.target.closest('[data-cursor]'), hov = e.target.closest('[data-hover], a, button, input, textarea');
      cursor.classList.toggle('has-label', !!lab);
      cursor.classList.toggle('is-hover', !!hov && !lab);
      if (lab) label.textContent = lab.dataset.cursor;
    });
  }

  /* ---- boutons magnétiques ---- */
  $$('[data-magnetic]').forEach(btn => {
    const xTo = gsap.quickTo(btn, 'x', { duration: 0.6, ease: 'elastic.out(1,0.4)' });
    const yTo = gsap.quickTo(btn, 'y', { duration: 0.6, ease: 'elastic.out(1,0.4)' });
    btn.addEventListener('pointermove', e => { const r = btn.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * 0.3); yTo((e.clientY - r.top - r.height / 2) * 0.4); });
    btn.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });

  /* ---- apparitions au scroll ---- */
  if (reduce) gsap.set('.reveal', { opacity: 1, y: 0 });
  else ScrollTrigger.batch('.reveal', {
    start: 'top 88%', once: true,
    onEnter: els => gsap.to(els, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08 })
  });

  /* ---- parallax des grandes images ---- */
  $$('.js-parallax').forEach(img => {
    gsap.fromTo(img, { yPercent: -7 }, {
      yPercent: 0, ease: 'none',
      scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true }
    });
  });

  /* ---- footer ---- */
  const ft = $('.footer__title');
  if (ft) {
    const text = ft.textContent; ft.setAttribute('aria-label', text); ft.textContent = '';
    text.split(/(\s+)/).forEach(word => {
      if (/^\s+$/.test(word)) { ft.append(' '); return; }
      const ww = document.createElement('span'); ww.style.display = 'inline-block'; ww.style.whiteSpace = 'nowrap'; ww.setAttribute('aria-hidden', 'true');
      [...word].forEach(ch => { const w = document.createElement('span'); w.className = 'c-wrap'; const c = document.createElement('span'); c.className = 'c'; c.style.display = 'inline-block'; c.textContent = ch; w.append(c); ww.append(w); });
      ft.append(ww);
    });
    gsap.fromTo('.footer__title .c', { yPercent: 110 }, { yPercent: 0, duration: 1.1, stagger: 0.022, ease: 'expo.out', scrollTrigger: { trigger: ft, start: 'top 85%' } });
  }
  gsap.fromTo('.footer__giant span', { yPercent: 100 }, { yPercent: 0, stagger: 0.06, ease: 'none', scrollTrigger: { trigger: '.footer__giant', start: 'top bottom', end: 'bottom bottom', scrub: 0.6 } });

  /* ---- formulaire de contact : ouvre le logiciel de mail avec le message ---- */
  // ---------- Questionnaire de projet (brief.html) ----------
  const brief = $('#brief-form');
  if (brief) {
    const status = $('.form__status', brief);
    brief.addEventListener('submit', e => {
      e.preventDefault();
      let ok = true;
      $$('.field input[required], .field textarea[required]', brief).forEach(f => {
        const bad = !f.value.trim() || (f.type === 'email' && !/^\S+@\S+\.\S+$/.test(f.value));
        f.closest('.field').classList.toggle('is-error', bad); if (bad) ok = false;
      });
      if (!ok) { status.textContent = 'Merci de remplir les champs marqués d’une étoile.'; $('.is-error', brief).scrollIntoView({ block: 'center' }); return; }
      if (brief.elements._honey.value) return;
      const v = n => (brief.elements[n] ? brief.elements[n].value.trim() : '');
      const fields = {};
      $$('.field', brief).forEach(el => {
        if (el.matches('fieldset')) {
          const picked = $$('input:checked', el).map(i => i.value);
          if (picked.length) fields[el.dataset.label] = picked.join(', ');
        } else {
          const f = el.querySelector('input, textarea');
          if (f && !['prenom', 'nom', 'email', 'tel'].includes(f.name) && f.value.trim()) fields[f.dataset.label] = f.value.trim();
        }
      });
      const d = { kind: 'brief', prenom: v('prenom'), nom: v('nom'), email: v('email'), tel: v('tel'), fields };
      const mailto = () => {
        const body = Object.entries(fields).map(([k, x]) => `${k} : ${x}`).join('\n\n') + `\n\n${d.prenom} ${d.nom}\n${d.email}\n${d.tel}`;
        location.href = `mailto:evangc1212@gmail.com?subject=${encodeURIComponent('Questionnaire projet — ' + d.prenom + ' ' + d.nom)}&body=${encodeURIComponent(body)}`;
        status.textContent = 'Votre logiciel de mail va s’ouvrir avec vos réponses.';
      };
      if (!/^https?:$/.test(location.protocol)) return mailto();
      const btn = brief.querySelector('button[type=submit]');
      btn.disabled = true; status.textContent = 'Envoi en cours…';
      const c = 'AbortController' in window ? new AbortController() : null;
      const t = c && setTimeout(() => c.abort(), 15000);
      fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), signal: c ? c.signal : undefined })
        .then(async r => {
          if (r.ok) { brief.reset(); status.textContent = 'Merci ! Vos réponses sont bien arrivées, je reviens vers vous sous 48 h.'; return; }
          const res = await r.json().catch(() => ({}));
          throw new Error(res.error || ('Erreur ' + r.status));
        })
        .catch(err => {
          status.textContent = 'L’envoi direct a échoué (' + ((err && err.name === 'AbortError') ? 'délai dépassé' : err.message) + '). Votre logiciel de mail va s’ouvrir à la place.';
          setTimeout(mailto, 1800);
        })
        .finally(() => { clearTimeout(t); btn.disabled = false; });
    });
  }

  const form = $('#contact-form');
  if (form) {
    const status = $('.form__status', form);
    form.addEventListener('submit', e => {
      e.preventDefault();
      let ok = true;
      // on ne vérifie que les vrais champs (le champ anti-robot caché est ignoré)
      $$('.field input, .field textarea', form).forEach(f => {
        const bad = !f.value.trim() || (f.type === 'email' && !/^\S+@\S+\.\S+$/.test(f.value));
        f.closest('.field').classList.toggle('is-error', bad); if (bad) ok = false;
      });
      if (!ok) { status.textContent = 'Merci de remplir tous les champs.'; return; }
      const fd = new FormData(form);
      const d = Object.fromEntries(fd);
      const mailto = () => {
        const subject = `Projet — ${d.prenom} ${d.nom}`;
        const body = `${d.message}\n\n${d.prenom} ${d.nom}\n${d.email}\n${d.tel}`;
        location.href = `mailto:evangc1212@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        status.textContent = 'Votre logiciel de mail va s’ouvrir avec votre message.';
      };
      if (d._honey) return; // robot
      // en ligne : envoi direct vers evangc1212@gmail.com (FormSubmit) ; sinon, repli sur le logiciel de mail
      if (!/^https?:$/.test(location.protocol)) return mailto();
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true; status.textContent = 'Envoi en cours…';
      const done = () => {
        form.reset(); status.textContent = 'Merci ! Votre message est bien envoyé, je vous réponds très vite.';
        form.classList.add('is-sent');
      };
      // délai max par tentative, pour ne jamais rester bloqué sur « Envoi en cours… »
      const post = (url, body, ms) => {
        const c = 'AbortController' in window ? new AbortController() : null;
        const t = c && setTimeout(() => c.abort(), ms);
        return fetch(url, {
          method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(body), signal: c ? c.signal : undefined
        }).finally(() => clearTimeout(t));
      };
      // 1) fonction du site (Resend) ; 2) FormSubmit en secours si elle n'est pas configurée
      const viaFormSubmit = () => post('https://formsubmit.co/ajax/evangc1212@gmail.com', {
        _subject: `Nouveau message du portfolio — ${d.prenom} ${d.nom}`, _template: 'table', _captcha: 'false', _replyto: d.email,
        'Prénom': d.prenom, 'Nom': d.nom, 'Email': d.email, 'Téléphone': d.tel, 'Message': d.message
      }, 20000).then(async r => {
        const res = await r.json().catch(() => ({}));
        if (String(res.success) === 'true') return done();
        if (/activat/i.test(res.message || '')) throw new Error('formulaire FormSubmit pas encore activé');
        throw new Error(res.message || ('Erreur ' + r.status));
      });
      post('/api/contact', d, 15000)
        .then(async r => {
          if (r.ok) return done();
          const res = await r.json().catch(() => ({}));
          if (r.status === 501 || r.status === 404 || res.fallback) return viaFormSubmit();
          throw new Error(res.error || ('Erreur ' + r.status));
        })
        .catch(err => {
          const m = err && err.name === 'AbortError' ? 'délai dépassé' : ((err && err.message) || 'réseau');
          console.warn('Envoi du formulaire impossible :', m);
          status.textContent = 'L’envoi direct a échoué (' + m + '). Votre logiciel de mail va s’ouvrir à la place.';
          setTimeout(mailto, 1800);
        })
        .finally(() => { btn.disabled = false; });
    });
  }

  addEventListener('load', () => ScrollTrigger.refresh());
})();
