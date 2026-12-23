/* Transition entre les pages : un rideau sombre monte, on change de page, il repart vers le haut */
(() => {
  const html = document.documentElement;
  const pt = document.querySelector('.pt');
  if (!pt) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const D = reduce ? 0.01 : 0.75;
  const ease = 'cubic-bezier(.77,0,.18,1)';
  const set = (clip, t) => { pt.style.transition = t ? `clip-path ${t}s ${ease}` : 'none'; pt.style.clipPath = clip; };

  // arrivée : le rideau couvre la page puis se retire vers le haut
  function enter() {
    if (!html.classList.contains('pt-on')) return;
    try { sessionStorage.removeItem('pt'); } catch (e) {}
    set('inset(0 0 0 0)');
    void pt.offsetHeight;
    setTimeout(() => {
      set('inset(0 0 100% 0)', D + 0.15);
      setTimeout(() => { html.classList.remove('pt-on'); pt.style.pointerEvents = 'none'; }, (D + 0.2) * 1000);
    }, 120);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', enter); else enter();

  // départ : clic sur un lien interne vers une autre page
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target === '_blank' || a.hasAttribute('download')) return;
    const href = a.getAttribute('href');
    if (!href || href.startsWith('#') || /^(mailto|tel|javascript):/i.test(href)) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin && location.protocol !== 'file:') return;
    if (/^https?:/i.test(href) && url.host !== location.host) return;
    if (url.pathname === location.pathname) return; // ancre sur la même page : défilement normal
    e.preventDefault();
    go(url.href);
  }, true);

  const KEY = 'scroll:' + location.pathname;
  const remember = () => { try { sessionStorage.setItem(KEY, String(Math.round(window.scrollY))); } catch (e) {} };
  addEventListener('pagehide', remember);

  function go(href) {
    remember();
    try { sessionStorage.setItem('pt', '1'); } catch (e) {}
    pt.style.pointerEvents = 'auto';
    set('inset(100% 0 0 0)');
    void pt.offsetHeight; // force le style de départ avant d'animer
    set('inset(0 0 0 0)', D);
    setTimeout(() => { location.href = href; }, D * 1000 + 60);
  }
  window.pageGo = go; // utilisé par le clic sur les previews de projets

  // retour arrière (cache du navigateur) : on enlève le rideau
  addEventListener('pageshow', ev => { if (ev.persisted) { set('inset(0 0 100% 0)'); pt.style.pointerEvents = 'none'; } });
})();

/* URLs propres en ligne : /projet-hoze au lieu de /projet-hoze.html, / au lieu de /index.html#accueil */
(() => {
  // en local (double-clic sur le fichier) ou dans l'aperçu Claude, on garde les .html
  if (!/^https?:$/.test(location.protocol) || /claude/i.test(location.hostname)) return;
  const clean = path => path.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '');
  // l'adresse affichée : sans .html ni #ancre
  const shown = clean(location.pathname);
  if (shown !== location.pathname || location.hash) {
    try { if (location.hash) sessionStorage.setItem('goto', location.hash); } catch (e) {}
    history.replaceState(null, '', shown + location.search);
  }
  // les liens du site : même chose, l'ancre est passée en mémoire pour la page d'arrivée
  const fix = () => document.querySelectorAll('a[href]').forEach(a => {
    const h = a.getAttribute('href');
    if (!h || h.startsWith('#') || /^[a-z]+:/i.test(h) || !/\.html(#|$)/.test(h)) return;
    const [path, hash] = h.split('#');
    a.setAttribute('href', clean(path) || './');
    if (hash) a.dataset.goto = '#' + hash;
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fix); else fix();
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-goto]');
    if (a) try { sessionStorage.setItem('goto', a.dataset.goto); } catch (err) {}
  }, true);
})();

/* retour arrière : on revient exactement où on était sur la page */
(() => {
  const html = document.documentElement;
  if (!html.classList.contains('is-back')) return;
  let y = 0;
  try { y = parseInt(sessionStorage.getItem('scroll:' + location.pathname), 10) || 0; } catch (e) {}
  if (!y) return;
  const restore = () => {
    if (window.ScrollTrigger) ScrollTrigger.refresh();
    if (window.lenis) window.lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y);
    if (window.ScrollTrigger) ScrollTrigger.update();
  };
  const run = () => { restore(); setTimeout(restore, 350); };
  if (document.readyState === 'complete') setTimeout(run, 120); else addEventListener('load', () => setTimeout(run, 120), { once: true });
})();
