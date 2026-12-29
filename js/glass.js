/* =========================================================
   Billes de verre qui suivent la souris et déforment le texte
   « Pourquoi je peux être la bonne personne ? »
   WebGL pur, aucune librairie. Le texte HTML reste dans la page
   (police, SEO, animation au scroll) : il est recopié chaque image
   dans une texture, et le shader le réfracte à travers les billes.
   ========================================================= */
document.querySelectorAll('.statement').forEach(sec => {
  const canvas = sec.querySelector('.js-glass');
  if (!canvas) return;
  const sticky = sec.querySelector('.statement__sticky');
  const title = sec.querySelector('.statement__text');
  const gl = canvas.getContext('webgl', { premultipliedAlpha: false, antialias: true });
  if (!gl) return; // pas de WebGL : le texte HTML normal reste affiché
  // si la carte graphique lâche le contexte (grands écrans, onglets nombreux), on rend le texte HTML normal
  let lost = false;
  canvas.addEventListener('webglcontextlost', e => {
    lost = true; sec.classList.remove('has-glass'); canvas.style.display = 'none';
  });

  /* ---- Réglages ---- */
  const BG = '#151515';
  const BALLS = [            // r = rayon en fraction de la hauteur d'écran ; lag = inertie
    { r: 0.135, lag: 0.10, off: [0, 0] },          // bille principale (suit la souris)
    { r: 0.060, lag: 0.045, off: [-0.30, 0.10] },
    { r: 0.042, lag: 0.035, off: [0.26, -0.14] },
    { r: 0.022, lag: 0.06, off: [0.20, 0.20] }
  ];

  /* ---- Texture du texte ---- */
  const tc = document.createElement('canvas'), tx = tc.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  function resize() {
    W = sticky.clientWidth; H = sticky.clientHeight;
    // grands écrans : nombre de pixels plafonné pour rester fluide
    dpr = Math.max(0.75, Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / Math.max(1, W * H))));
    canvas.width = tc.width = Math.round(W * dpr);
    canvas.height = tc.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function drawText() {
    tx.setTransform(1, 0, 0, 1, 0, 0);
    tx.fillStyle = BG; tx.fillRect(0, 0, tc.width, tc.height);
    tx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const box = sticky.getBoundingClientRect();
    const cs = getComputedStyle(title);
    tx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    tx.textBaseline = 'alphabetic';
    const asc = tx.measureText('M').fontBoundingBoxAscent || parseFloat(cs.fontSize) * 0.8;
    title.querySelectorAll('.w').forEach(w => {
      const r = w.getBoundingClientRect();
      tx.fillStyle = getComputedStyle(w).color;
      tx.fillText(w.textContent, r.left - box.left, r.top - box.top + asc);
    });
  }

  /* ---- Shader ---- */
  const vs = `attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;
  const fs = `
  precision highp float;
  uniform sampler2D t; uniform vec2 res; uniform vec3 b[4]; uniform float time;
  vec3 tex(vec2 px){ vec2 uv = clamp(px/res, 0., 1.); return texture2D(t, uv).rgb; }
  void main(){
    vec2 p = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
    vec3 col = tex(p);
    // ombres douces des billes sur le texte
    for (int i = 0; i < 4; i++) {
      vec2 sc = b[i].xy + vec2(0.12, 0.32) * b[i].z;
      float d = length(p - sc) / (b[i].z * 1.15);
      col *= 1. - 0.45 * (1. - smoothstep(0.35, 1., d));
    }
    // billes (de la plus petite à la plus grande : la grande passe devant)
    for (int i = 3; i >= 0; i--) {
      vec2 c = b[i].xy; float r = b[i].z;
      vec2 q = (p - c) / r; float d2 = dot(q, q);
      if (d2 < 1.) {
        float nz = sqrt(1. - d2);
        vec3 n = vec3(q, nz);
        // loupe : agrandie au centre, étirée sur les bords, dans le bon sens
        float k = 0.5 + 0.5 * pow(1. - nz, 1.6);
        vec2 s = c + (p - c) * k;
        vec3 g = vec3(tex(s - n.xy * r * 0.03).r, tex(s).g, tex(s + n.xy * r * 0.03).b);
        g = mix(vec3(0.05), g, 0.95);
        // reflets irisés sur le bord (fresnel)
        float fr = pow(1. - nz, 2.6);
        vec3 iri = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + n.x * 0.6 + n.y * 0.4 + time * 0.05));
        g += fr * mix(vec3(0.85), iri, 0.55) * 0.9;
        // reflet de la lumière (haut gauche) + reflet secondaire
        vec3 L = normalize(vec3(-0.45, -0.55, 0.7));
        vec3 R = reflect(-L, n);
        g += pow(max(R.z, 0.), 60.) * 1.4;
        g += pow(max(dot(n, normalize(vec3(0.5, 0.6, 0.6))), 0.), 30.) * 0.25;
        // liseré sombre au contact du bord
        g *= smoothstep(1.0, 0.96, d2) * 0.75 + 0.25;
        float aa = smoothstep(1.0, 0.985, d2);
        col = mix(col, g, aa);
      }
    }
    gl_FragColor = vec4(col, 1.);
  }`;
  function sh(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog); gl.useProgram(prog);
  } catch (e) { console.warn('glass', e); return; }
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR));
  [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
  const uRes = gl.getUniformLocation(prog, 'res'), uB = gl.getUniformLocation(prog, 'b'), uT = gl.getUniformLocation(prog, 'time');

  /* ---- Souris & mouvement ---- */
  const hover = matchMedia('(hover: hover)').matches;
  let mx = null, my = null, lastMove = 0;
  addEventListener('pointermove', e => {
    const r = sticky.getBoundingClientRect();
    mx = e.clientX - r.left; my = e.clientY - r.top; lastMove = performance.now();
  }, { passive: true });
  const pos = BALLS.map(() => ({ x: 0, y: 0 }));
  let init = false;

  let visible = false, raf = 0;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) raf = requestAnimationFrame(frame);
  }).observe(sec);

  let last = 0;
  function frame(now) {
    raf = 0;
    if (!visible || lost) return;
    // écrans 120/144 Hz : on reste à ~60 images/s pour ne pas saturer la carte graphique
    if (now - last < 15) { raf = requestAnimationFrame(frame); return; }
    last = now;
    const t = now / 1000;
    // cible : la souris, ou une dérive douce quand elle ne bouge pas (et sur mobile)
    const idle = !hover || mx === null || now - lastMove > 2500;
    const ix = W * 0.5 + Math.sin(t * 0.45) * W * 0.22, iy = H * 0.5 + Math.sin(t * 0.7) * H * 0.12;
    const txp = idle ? ix : mx, typ = idle ? iy : my;
    if (!init) { pos.forEach(p => { p.x = txp; p.y = typ; }); init = true; }
    const data = new Float32Array(12);
    BALLS.forEach((b, i) => {
      const lead = i === 0 ? { x: txp, y: typ } : pos[0];
      const ox = b.off[0] * Math.min(H, W * 0.95) + Math.sin(t * (0.8 + i * 0.3) + i) * H * 0.02;
      const oy = b.off[1] * Math.min(H, W * 0.95) + Math.cos(t * (0.7 + i * 0.25) + i) * H * 0.02;
      pos[i].x += (lead.x + ox - pos[i].x) * (idle ? b.lag * 0.4 : b.lag);
      pos[i].y += (lead.y + oy - pos[i].y) * (idle ? b.lag * 0.4 : b.lag);
      data[i * 3] = pos[i].x * dpr; data[i * 3 + 1] = pos[i].y * dpr; data[i * 3 + 2] = b.r * Math.min(H, W * 0.95) * dpr;
    });
    drawText();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, tc);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform3fv(uB, data);
    gl.uniform1f(uT, t);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    raf = requestAnimationFrame(frame);
  }

  const start = () => { if (lost) return; resize(); sec.classList.add('has-glass'); if (visible && !raf) raf = requestAnimationFrame(frame); };
  addEventListener('resize', resize);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(start);
});
