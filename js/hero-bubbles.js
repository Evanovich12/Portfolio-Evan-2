/* =========================================================
   Bulles de verre du hero : même rendu que les billes des
   textes sur fond noir (bord irisé, reflets, liseré sombre),
   mais elles flottent toutes seules, sans suivre la souris.
   Un seul canvas WebGL transparent, très léger : seuls les
   pixels des bulles sont calculés.
   ========================================================= */
(() => {
  const hero = document.querySelector('.hero');
  const bg = hero && hero.querySelector('.hero__bg');
  if (!bg) return;
  const spans = [...bg.querySelectorAll('.hbub')];
  if (!spans.length) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'hero__bubbles';
  canvas.setAttribute('aria-hidden', 'true');
  bg.appendChild(canvas);
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) { canvas.remove(); return; } // pas de WebGL : les bulles CSS restent
  // contexte perdu (carte graphique saturée) : on revient aux bulles CSS
  let lost = false;
  canvas.addEventListener('webglcontextlost', () => {
    lost = true; hero.classList.remove('has-bubbles'); spans.forEach(s => (s.style.animation = '')); canvas.remove();
  });

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- Bulles : position et taille reprises des bulles CSS ---- */
  let W = 0, H = 0, dpr = 1, balls = [];
  function measure() {
    W = hero.clientWidth; H = hero.clientHeight;
    // grands écrans : on plafonne le nombre de pixels calculés (sinon la carte graphique sature et la vidéo décroche)
    dpr = Math.max(0.75, Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / Math.max(1, W * H))));
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const hb = hero.getBoundingClientRect();
    hero.classList.remove('has-bubbles'); // mesure les bulles CSS sans animation
    spans.forEach(s => (s.style.animation = 'none'));
    balls = spans.map((s, i) => {
      const r = s.getBoundingClientRect();
      return {
        x: r.left - hb.left + r.width / 2, y: r.top - hb.top + r.height / 2, r: r.width / 2,
        // dérive propre à chaque bulle (amplitude et vitesse différentes)
        ax: 18 + (i * 37) % 40, ay: 22 + (i * 53) % 46, sx: 0.11 + (i % 4) * 0.035, sy: 0.09 + (i % 3) * 0.04, ph: i * 1.7
      };
    });
    spans.forEach(s => (s.style.animation = ''));
    hero.classList.add('has-bubbles');
  }

  /* ---- Shader (même recette que glass.js, version transparente) ---- */
  const vs = 'attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }';
  const fs = `
  precision highp float;
  #define N 8
  uniform vec2 res; uniform vec3 b[N]; uniform int n; uniform float time;
  uniform sampler2D vid; uniform vec4 vr; uniform float useVid;
  // couleur du fond vidéo au point p (en pixels), avec le même cadrage que la vidéo (object-fit: cover)
  vec3 bg(vec2 p){ vec2 uv = clamp((p - vr.xy) / vr.zw, 0.001, 0.999); return texture2D(vid, uv).rgb; }
  void main(){
    vec2 p = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
    // ombre de contact très douce sous chaque bulle
    float sh = 0.;
    for (int i = 0; i < N; i++) { if (i >= n) break;
      vec2 sc = b[i].xy + vec2(0.0, 1.25) * b[i].z;
      vec2 dd = (p - sc) / (b[i].z * vec2(0.75, 0.18));
      sh = max(sh, 0.06 * (1. - smoothstep(0.1, 1., length(dd))));
    }
    vec4 acc = vec4(vec3(0.18, 0.2, 0.32) * sh, sh);
    for (int i = N - 1; i >= 0; i--) { if (i >= n) continue;
      vec2 c = b[i].xy; float r = b[i].z; float fi = float(i);
      vec2 q = (p - c) / r; float d = length(q);
      if (d >= 1.) continue;
      float nz = sqrt(1. - d * d);
      vec3 nn = vec3(q, nz);
      float fr = pow(1. - nz, 3.);                       // fresnel
      vec4 g;
      if (useVid > 0.5) {
        // réfraction : le fond est légèrement grossi au centre et compressé sur le bord
        vec2 s = c + (p - c) * (0.86 + 0.06 * nz) - q * r * 0.10 * pow(1. - nz, 1.4);
        vec3 col = bg(s);
        col = mix(col, col * vec3(0.97, 0.98, 1.0) + 0.03, 0.6); // verre très légèrement clair
        // reflet de l'environnement sur le bord (ciel clair en haut, sol plus sombre en bas)
        vec3 env = mix(vec3(0.98, 0.99, 1.0), vec3(0.72, 0.76, 0.86), smoothstep(-0.6, 0.8, nn.y));
        col = mix(col, env, fr * 0.75);
        g = vec4(col, 1.);
      } else {
        vec3 env = mix(vec3(0.98, 0.99, 1.0), vec3(0.72, 0.76, 0.86), smoothstep(-0.6, 0.8, nn.y));
        float a0 = 0.05 + fr * 0.7;
        g = vec4(env * a0, a0);
      }
      // reflet « fenêtre » : petit rectangle courbé qui suit la sphère, en haut à gauche
      vec2 wn = nn.xy - vec2(-0.40, -0.46);
      wn = mat2(0.86, -0.5, 0.5, 0.86) * wn;               // légèrement incliné
      vec2 wb = abs(wn) / vec2(0.17, 0.085);
      float win = (1. - smoothstep(0.15, 1.0, length(wb * vec2(0.9, 1.0)))) * 0.32;
      float dotL = pow(max(dot(nn, normalize(vec3(-0.42, -0.5, 0.76))), 0.), 380.) * 1.1;
      // reflet secondaire en croissant en bas à droite
      float cres = smoothstep(0.84, 0.95, d) * (1. - smoothstep(0.95, 0.995, d)) * smoothstep(0.3, 0.95, dot(q / max(d, 0.001), normalize(vec2(0.6, 0.8))));
      // fin trait lumineux sur tout le bord (fresnel net)
      float ring = smoothstep(0.93, 0.985, d) * (1. - smoothstep(0.985, 1.0, d)) * 0.28;
      float hl = clamp(win + dotL + cres * 0.4 + ring, 0., 1.);
      g = vec4(g.rgb + vec3(hl) * (1. - g.rgb * 0.5), max(g.a, hl));
      // fin liseré qui dessine le contour
      float edge = smoothstep(0.965, 0.99, d) * (1. - smoothstep(0.99, 1.0, d));
      g.rgb = mix(g.rgb, vec3(0.55, 0.6, 0.72) * g.a, edge * 0.35);
      g = clamp(g, 0., 1.);
      g *= smoothstep(1.0, 0.985, d);
      acc = g + acc * (1. - g.a);
    }
    gl_FragColor = acc;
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
  } catch (e) { console.warn('bulles hero', e); canvas.remove(); return; }
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(prog, 'res'), uB = gl.getUniformLocation(prog, 'b');
  const uN = gl.getUniformLocation(prog, 'n'), uT = gl.getUniformLocation(prog, 'time');
  const uVR = gl.getUniformLocation(prog, 'vr'), uUse = gl.getUniformLocation(prog, 'useVid');

  /* ---- Texture du fond vidéo (pour la réfraction) ---- */
  const video = hero.querySelector('.hero__vid');
  const vtex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, vtex);
  [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR));
  [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([235, 236, 242]));
  let vidOK = !!video, fresh = true, uploaded = false;
  // on ne renvoie l'image de la vidéo à la carte graphique que lorsqu'elle change
  const rvfc = video && 'requestVideoFrameCallback' in video;
  if (rvfc) { const mark = () => { fresh = true; video.requestVideoFrameCallback(mark); }; video.requestVideoFrameCallback(mark); }
  function uploadVideo() {
    if (!vidOK || video.readyState < 2) return false;
    if (rvfc && !fresh && uploaded) return true;
    fresh = false;
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video); uploaded = true; return true; }
    catch (e) { vidOK = false; return false; }  // ouverture en local (file://) : pas de réfraction, bulles transparentes
  }
  function videoRect() {
    const vw = video.videoWidth || 16, vh = video.videoHeight || 9;
    const sc = Math.max(W / vw, H / vh), dw = vw * sc, dh = vh * sc;
    return [(W - dw) * 0.5 * dpr, (H - dh) * 0.45 * dpr, dw * dpr, dh * dpr];
  }
  gl.clearColor(0, 0, 0, 0);

  /* ---- Souris : léger effet de profondeur + les bulles s'écartent du curseur ---- */
  let mx = null, my = null;
  addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect();
    mx = e.clientX - r.left; my = e.clientY - r.top;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { mx = my = null; });

  const data = new Float32Array(8 * 3);
  let last = 0;
  function frame(now) {
    raf = 0;
    if (!visible || lost) return;
    // écrans 120/144 Hz : ~60 images/s suffisent
    if (now - last < 15) { raf = requestAnimationFrame(frame); return; }
    last = now;
    const t = reduce ? 0 : now / 1000;
    balls.forEach((o, i) => {
      // flottement naturel : deux sinusoïdes lentes et décalées, plus une légère respiration
      let x = o.x + Math.sin(t * o.sx + o.ph) * o.ax + Math.sin(t * o.sx * 2.3 + o.ph * 2) * o.ax * 0.25;
      let y = o.y + Math.cos(t * o.sy + o.ph) * o.ay + Math.sin(t * o.sy * 1.7 + o.ph) * o.ay * 0.3;
      // cible due à la souris : profondeur (les grosses bulles bougent plus) + écart si le curseur s'approche
      let tx = 0, ty = 0;
      if (mx !== null && !reduce) {
        const depth = Math.min(o.r / 90, 1.2);
        tx = (mx - W / 2) / W * -40 * depth; ty = (my - H / 2) / H * -30 * depth;
        const dx = x - mx, dy = y - my, dist = Math.hypot(dx, dy), zone = o.r * 2.2 + 60;
        if (dist < zone && dist > 0.1) { const f = (1 - dist / zone) ** 2 * 70; tx += dx / dist * f; ty += dy / dist * f; }
      }
      o.ox = (o.ox || 0) + (tx - (o.ox || 0)) * 0.06;
      o.oy = (o.oy || 0) + (ty - (o.oy || 0)) * 0.06;
      x += o.ox; y += o.oy;
      const r = o.r * (1 + Math.sin(t * 0.6 + o.ph) * 0.015);
      data[i * 3] = x * dpr; data[i * 3 + 1] = y * dpr; data[i * 3 + 2] = r * dpr;
    });
    const hasVid = uploadVideo();
    gl.uniform4fv(uVR, videoRect());
    gl.uniform1f(uUse, hasVid ? 1 : 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform3fv(uB, data);
    gl.uniform1i(uN, balls.length);
    gl.uniform1f(uT, t);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    raf = requestAnimationFrame(frame);
  }

  let visible = false, raf = 0;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) raf = requestAnimationFrame(frame);
  }).observe(hero);
  let rt;
  addEventListener('resize', () => { if (lost) return; clearTimeout(rt); rt = setTimeout(measure, 150); });
  measure();
})();
