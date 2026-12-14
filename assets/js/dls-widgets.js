// Interactive figures for the DLS post. No dependencies.
// Each widget mounts into <div data-dls-widget="flicker|fit">, which holds a
// static <img> fallback; the fallback stays if JS is off or the widget fails.
(() => {
  'use strict';
  // Two themes, matching the static figures (viz/blogstyle.py). The site is dark;
  // <html data-theme="light"> selects the light palette if the site ever offers one.
  const THEMES = {
    dark: { card: '#111111', ink: '#E8E8E4', grid: '#555555', faint: '#2A2A2A',
            small: '#6EA6C0', large: '#D08A78', one: '#D8B365', two: '#7AAF68', goldText: '#D8B365',
            band: 'rgba(120,120,120,0.30)', laser: '#E0664A', laserRGB: '224,102,74', lensRGB: '110,166,192' },
    light: { card: '#FAFAF7', ink: '#3A3A3A', grid: '#C9C9C9', faint: '#E6E5DF',
             small: '#386B82', large: '#9A5D50', one: '#D8B365', two: '#7AAF68', goldText: '#9A7A2E',
             band: 'rgba(201,201,201,0.35)', laser: '#C8553D', laserRGB: '200,85,61', lensRGB: '56,107,130' }
  };
  const C = Object.assign({ font: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif' },
    THEMES[document.documentElement.dataset.theme === 'light' ? 'light' : 'dark']);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Seeded RNG (mulberry32) + Box-Muller, so the "data" are the same for every reader.
  function rng(seed) {
    let a = seed >>> 0;
    const u = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
  }

  function setupCanvas(canvas, w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);   // phones at 3x cost 2.25x the pixels for no visible gain
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return ctx;
  }
  function text(ctx, s, x, y, o = {}) {
    ctx.font = `${o.bold ? '600 ' : ''}${o.size || 12}px ${C.font}`;
    ctx.fillStyle = o.color || C.ink; ctx.textAlign = o.align || 'left';
    ctx.textBaseline = o.base || 'alphabetic'; ctx.fillText(s, x, y);
  }
  function el(tag, attrs = {}, parent) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'style') e.style.cssText = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v);
    }
    if (parent) parent.appendChild(e); return e;
  }
  function shell(root, minH) {
    const box = el('div', { style: `background:${C.card};color:${C.ink};border-radius:6px;padding:12px 12px 10px;margin:1.5rem 0 0.5rem;font-family:${C.font};font-size:14px;line-height:1.4;min-height:${minH}px` });
    root.replaceChildren(box);
    if (!document.getElementById('dls-btn-css')) el('style', { id: 'dls-btn-css', text:
      `[data-dls-widget] button{background:${C.faint};color:${C.ink};border:1px solid ${C.grid};border-radius:4px}` +
      `[data-dls-widget] input[type=range]{accent-color:${C.one}}` }, document.head);
    return box;
  }
  // Run the animation loop only while the widget is on screen.
  function whenVisible(node, onChange) {
    if (!('IntersectionObserver' in window)) { onChange(true); return; }
    new IntersectionObserver(es => onChange(es[0].isIntersecting), { threshold: 0.05 }).observe(node);
  }

  // ------------------------------------------------------------------------
  // Widget 1: particles diffusing -> flickering intensity (a real simulation)
  // A laser wave enters from the left; each particle re-radiates it, and a lens
  // below the vial collects the light scattered straight down (90 degrees) onto
  // a detector. Light from particle j reaches the detector with phase
  // phi_j = k (x_j + h - y_j): path in from the left plus path down to the
  // vial floor (the lens adds the same path for every ray). That is q.r with
  // |q| = sqrt(2) k. Detector field E = sum_j exp(i phi_j); intensity |E|^2 / N.
  // The optical wave is drawn slowed down; the phases and intensity are exact.
  // Fixed 60 Hz simulation step, so speed is the same at any refresh rate.
  // ------------------------------------------------------------------------
  function flicker(root) {
    const box = shell(root, 300);
    const canvas = el('canvas', { role: 'img', 'aria-label': 'Animation: a laser wave crosses two vials of diffusing particles. Each particle sends a wave down to a lens and detector. The waves add up with different phases; small particles make the summed light flicker fast, large particles slowly.' }, box);
    const bar = el('div', { style: 'display:flex;gap:10px;align-items:center;margin-top:6px;font-size:13px' }, box);
    const btn = el('button', { type: 'button', style: 'font:inherit;padding:2px 10px;cursor:pointer' }, bar);
    el('span', { text: 'Same number of particles in each vial; the large ones are 4× bigger, so they diffuse 4× slower. The light wave is slowed down to be visible.', style: 'opacity:.8' }, bar);

    const N = 10, K = 5, TAU_SMALL = 1.4;              // speckle forgets in ~1.4 s (small)
    const STEP = 1 / 60, EVERY = 3, HIST = 400;         // trace = last 20 s, at any frame rate
    const F_OPT = 0.45;                                 // drawn optical cycles per second
    const LASER = C.laser, RMAX_L = 1.7;             // ripples fade out after 1.7 wavelengths
    const vials = [
      { name: 'Small particles', color: C.small, r: 2.2, slow: 1 },
      { name: 'Large particles', color: C.large, r: 5.5, slow: 4 }
    ];
    let nstep = 0, W = 0, H = 0, ctx, vw = 0, vh = 0, k, lam, ph, playing = !reduceMotion, visible = false, last = 0, acc = 0, tsim = 0, raf = 0;
    const gauss = rng(3);
    const wt = () => 2 * Math.PI * F_OPT * tsim;        // drawn optical phase
    function layout() {
      const w = box.clientWidth - 24;
      if (w === W) return false;
      W = w;
      const stacked = W < 560, pw = stacked ? W : (W - 24) / 2, ow = vw, oh = vh;
      vw = pw - 22; vh = Math.max(110, Math.min(stacked ? 150 : 170, vw * (stacked ? 0.36 : 0.5)));
      ph = stacked ? 100 : 110;
      const PH = 20 + vh + 12 + 24 + 24 + 14 + ph + 16;
      vials.forEach((v, i) => {
        v.px = stacked ? 0 : i * (pw + 24); v.py = stacked ? i * (PH + 12) : 0; v.pw = pw;
        v.vx = v.px + 22; v.vy = v.py + 20;
        v.lensY = v.vy + vh + 12; v.detY = v.lensY + 24; v.detX = v.vx + vw / 2;
        v.ry = v.detY + 24;                              // top of the phasor/trace row
      });
      H = stacked ? 2 * PH + 12 : PH;
      ctx = setupCanvas(canvas, W, H);
      k = 2 * Math.PI * K / vw; lam = vw / K;            // integer K keeps phases periodic in x
      const q2 = 2 * k * k;
      for (const v of vials) {
        v.D = 1 / (q2 * TAU_SMALL * v.slow);
        if (!v.x) {
          v.x = Array.from({ length: N }, () => Math.random() * vw);
          v.y = Array.from({ length: N }, () => v.r + Math.random() * (vh - 2 * v.r));
          v.phi = new Float64Array(N); v.I = new Float32Array(HIST); v.k = 0;
          v.crest = new Float64Array(N).fill(NaN); v.rings = [];
        } else {
          for (let j = 0; j < N; j++) { v.x[j] *= vw / ow; v.y[j] = Math.min(vh - v.r, Math.max(v.r, v.y[j] * vh / oh)); }
          v.rings = []; v.crest.fill(NaN);
        }
      }
      return true;
    }
    function step() {
      tsim += STEP; const rec = ++nstep % EVERY === 0;
      for (const v of vials) {
        const s = Math.sqrt(2 * v.D * STEP);
        let re = 0, im = 0;
        for (let j = 0; j < N; j++) {
          v.x[j] = (v.x[j] + s * gauss() + vw) % vw;
          let y = v.y[j] + s * gauss();                  // reflect off the top and bottom walls
          if (y < v.r) y = 2 * v.r - y; else if (y > vh - v.r) y = 2 * (vh - v.r) - y;
          v.y[j] = y;
          const p = k * (v.x[j] + vh - y); v.phi[j] = p;
          // a laser crest reaching the particle leaves a ripple centred where it was hit
          const c = Math.floor((wt() - k * v.x[j]) / (2 * Math.PI));
          // (one ripple per crest: Brownian back-steps across a crest don't re-fire it)
          const top = v.crest[j];
          if (c === top + 1) { v.rings.push({ x: v.x[j], y, t0: tsim }); v.crest[j] = c; }
          else if (!(Math.abs(c - top) < 2)) v.crest[j] = c;      // start, or x wrapped round
          re += Math.cos(p); im += Math.sin(p);
        }
        v.Inow = (re * re + im * im) / N;
        while (v.rings.length && (tsim - v.rings[0].t0) * F_OPT * lam > RMAX_L * lam) v.rings.shift();
        if (rec) { v.I[v.k % HIST] = v.Inow; v.k++; }
      }
    }
    const mod = (a, m) => ((a % m) + m) % m;
    function drawPanel(v) {
      const { vx, vy, px } = v, w = wt();
      text(ctx, v.name, px, v.py + 13, { bold: true, color: v.color, size: 13 });
      // laser and incoming wavefronts (crests where k x - w t = 2 pi m)
      ctx.fillStyle = C.ink; ctx.fillRect(px, vy + vh * 0.38, 12, vh * 0.24);
      ctx.fillStyle = LASER; ctx.fillRect(px + 12, vy + vh * 0.46, 3, vh * 0.08);
      ctx.fillStyle = `rgba(${C.laserRGB},0.05)`; ctx.fillRect(vx, vy, vw, vh);
      ctx.strokeStyle = LASER; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = mod(w / k, lam); x < vw; x += lam) { ctx.moveTo(vx + x, vy + 1); ctx.lineTo(vx + x, vy + vh - 1); }
      ctx.stroke(); ctx.globalAlpha = 1;
      // scattered wavelets: a crest reaching particle j starts a ring there, and
      // the ring grows at the same speed as the laser fronts, toward the lens.
      ctx.save();
      ctx.beginPath(); ctx.rect(vx, vy, vw, v.lensY - vy); ctx.clip();
      ctx.strokeStyle = LASER; ctx.lineWidth = 1.2;
      const RMAX = RMAX_L * lam, DOWN = 0.6;             // emphasize the part headed for the lens
      for (const g of v.rings) {
        const r = (tsim - g.t0) * F_OPT * lam;           // grows at the speed of the laser fronts
        if (r < 1) continue;
        const X = vx + g.x, Y = vy + g.y, fade = 1 - r / RMAX;
        ctx.globalAlpha = 0.18 * fade; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(X, Y, r, 0, 2 * Math.PI); ctx.stroke();
        ctx.globalAlpha = 0.8 * fade; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(X, Y, r, Math.PI / 2 - DOWN, Math.PI / 2 + DOWN); ctx.stroke();
      }
      ctx.restore(); ctx.globalAlpha = 1;
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.strokeRect(vx + 0.5, vy + 0.5, vw - 1, vh - 1);
      // particles brighten as a crest passes over them
      for (let j = 0; j < N; j++) {
        const X = vx + v.x[j], Y = vy + v.y[j], hit = Math.pow(0.5 + 0.5 * Math.cos(k * v.x[j] - w), 4);
        ctx.fillStyle = v.color; ctx.globalAlpha = 0.75 + 0.25 * hit;
        ctx.beginPath(); ctx.arc(X, Y, v.r, 0, 2 * Math.PI); ctx.fill();
        if (hit > 0.05) { ctx.globalAlpha = 0.5 * hit; ctx.strokeStyle = LASER; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(X, Y, v.r + 2.5, 0, 2 * Math.PI); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
      // lens focuses everything heading straight down onto the detector
      ctx.fillStyle = `rgba(${C.laserRGB},0.12)`;
      ctx.beginPath(); ctx.moveTo(v.detX - vw * 0.47, v.lensY); ctx.lineTo(v.detX + vw * 0.47, v.lensY); ctx.lineTo(v.detX, v.detY); ctx.fill();
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.fillStyle = `rgba(${C.lensRGB},0.15)`;
      ctx.beginPath(); ctx.ellipse(v.detX, v.lensY, vw * 0.47, 3.5, 0, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
      const g = Math.min(1, v.Inow / 3);
      ctx.fillStyle = `rgba(232,170,40,${0.2 + 0.6 * g})`;
      ctx.beginPath(); ctx.arc(v.detX, v.detY, 5 + 11 * g, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = C.ink; ctx.fillRect(v.detX - 5, v.detY - 2, 10, 6);
      text(ctx, 'lens', v.vx + vw * 0.03, v.lensY + 14, { size: 11 });
      text(ctx, 'detector', v.detX + 12, v.detY + 4, { size: 11 });

      // phasor sum: one arrow per particle (its wave's phase at the detector), head to tail; the detector sees |E|^2
      const bx = px, by = v.ry + 14, R = ph / 2;
      text(ctx, 'waves added up', bx, v.ry + 6, { size: 11 });
      ctx.strokeStyle = C.faint; ctx.strokeRect(bx + 0.5, by + 0.5, ph - 1, ph - 1);
      const sc = 0.6 * R / Math.sqrt(N), cx = bx + R, cy = by + R;
      ctx.save(); ctx.beginPath(); ctx.rect(bx, by, ph, ph); ctx.clip();
      ctx.setLineDash([2, 3]); ctx.strokeStyle = C.grid;
      ctx.beginPath(); ctx.arc(cx, cy, sc * Math.sqrt(N), 0, 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = v.color; ctx.fillStyle = v.color; ctx.lineWidth = 1.5;
      let ex = 0, ey = 0;
      for (let j = 0; j < N; j++) {
        const x1 = cx + sc * ex, y1 = cy + sc * ey; ex += Math.cos(v.phi[j]); ey -= Math.sin(v.phi[j]);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(cx + sc * ex, cy + sc * ey); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx + sc * ex, cy + sc * ey, 1.8, 0, 2 * Math.PI); ctx.fill();
      }
      const tx = cx + sc * ex, ty = cy + sc * ey, a = Math.atan2(ty - cy, tx - cx);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.fillStyle = C.ink; ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.lineTo(tx - 7 * Math.cos(a - 0.4), ty - 7 * Math.sin(a - 0.4)); ctx.lineTo(tx - 7 * Math.cos(a + 0.4), ty - 7 * Math.sin(a + 0.4)); ctx.fill();
      ctx.restore();

      // intensity trace
      const tx0 = bx + ph + 14, tw = v.pw - ph - 14, ty0 = by, th = ph;
      text(ctx, 'light at the detector = (length of sum)²', tx0, v.ry + 6, { size: 11 });
      ctx.strokeStyle = C.faint; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(tx0, ty0 + th); ctx.lineTo(tx0 + tw, ty0 + th); ctx.stroke();
      ctx.strokeStyle = v.color; ctx.lineWidth = 1.3; ctx.beginPath();
      const n = Math.min(v.k, HIST);
      for (let m = 0; m < n; m++) {
        const val = v.I[(v.k - n + m) % HIST];
        const X = tx0 + tw * (m + HIST - n) / HIST, Y = ty0 + th - th * Math.min(1, val / 4);
        m ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
      }
      ctx.stroke();
      text(ctx, 'time →', tx0 + tw, ty0 + th + 13, { size: 11, align: 'right' });
    }
    function draw() {
      ctx.fillStyle = C.card; ctx.fillRect(0, 0, W, H);
      vials.forEach(drawPanel);
    }
    function loop(t) {
      acc += Math.min(0.25, (t - (last || t)) / 1000); last = t;
      let stepped = false;
      while (acc >= STEP) { step(); acc -= STEP; stepped = true; }
      if (stepped) draw();                              // caps drawing at 60 fps
      raf = playing && visible ? requestAnimationFrame(loop) : 0;
    }
    function kick() { if (playing && visible && !raf) { last = 0; acc = 0; raf = requestAnimationFrame(loop); } }
    function label() { btn.textContent = playing ? 'Pause' : 'Play'; }
    btn.onclick = () => { playing = !playing; label(); kick(); };
    layout();
    for (let m = 0; m < HIST * EVERY; m++) step();       // prefill the traces
    draw(); label();
    whenVisible(box, v => { visible = v; kick(); });
    window.addEventListener('resize', () => { if (layout()) draw(); });
  }

  // ------------------------------------------------------------------------
  // Widget 2: fit one peak (2 dials) to two-peak data; a noise dial.
  // Same numbers as the post's figures: 90 deg, 633 nm, n = 1.33,
  // D = mu * 2.45e-12 m^2/s, delays 1e-7..1e-1 s; truth = 0.5 N(1, .16) + 0.5 N(2, .16).
  // ------------------------------------------------------------------------
  function fit(root) {
    const box = shell(root, 420);
    const canvas = el('canvas', { role: 'img', 'aria-label': 'Interactive plot: fit a single-peak size distribution to data generated from two peaks, and see the misfit relative to the noise.' }, box);
    const ctrls = el('div', { style: 'display:grid;grid-template-columns:auto 1fr auto;gap:4px 10px;align-items:center;margin-top:8px;font-size:13px' }, box);
    const verdict = el('div', { style: 'margin-top:8px;font-size:14px;min-height:1.4em' }, box);
    const btns = el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:6px' }, box);

    const q = 4 * Math.PI * 1.33 / 633e-9 * Math.sin(Math.PI / 4);
    const rate1 = q * q * 2.45e-12;                     // decay rate per unit mu
    const NT = 100, NM = 1200, MU0 = 0.001, MU1 = 6, dmu = (MU1 - MU0) / (NM - 1);
    const tau = Float64Array.from({ length: NT }, (_, i) => Math.pow(10, -7 + 6 * i / (NT - 1)));
    const mu = Float64Array.from({ length: NM }, (_, i) => MU0 + i * dmu);
    const kern = new Float64Array(NT * NM);
    for (let i = 0; i < NT; i++) for (let m = 0; m < NM; m++) kern[i * NM + m] = Math.exp(-rate1 * mu[m] * tau[i]);
    const npdf = (x, m, s) => Math.exp(-0.5 * ((x - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));
    function dens(f) { const p = new Float64Array(NM); let z = 0;
      for (let m = 0; m < NM; m++) { p[m] = f(mu[m]); z += p[m] * dmu; } for (let m = 0; m < NM; m++) p[m] /= z; return p; }
    function g1(p) { const g = new Float64Array(NT);
      for (let i = 0; i < NT; i++) { let s = 0; for (let m = 0; m < NM; m++) s += kern[i * NM + m] * p[m]; g[i] = s * dmu; } return g; }
    const truthP = dens(x => 0.5 * npdf(x, 1, 0.16) + 0.5 * npdf(x, 2, 0.16));
    const truthG = g1(truthP);
    const eps = (() => { const g = rng(11); return Float64Array.from({ length: NT }, () => g()); })();
    const BEST = [1.485, 0.478];                        // least-squares one-peak fit (see blog_figs.py)

    const st = { m: 1.2, s: 0.25, lsig: -3, reveal: false };
    function slider(label, min, max, stepv, key, fmt) {
      el('label', { text: label }, ctrls);
      const r = el('input', { type: 'range', min, max, step: stepv, value: st[key], 'aria-label': label }, ctrls);
      const out = el('span', { style: 'min-width:4.5em;font-variant-numeric:tabular-nums' }, ctrls);
      r.addEventListener('input', () => { st[key] = +r.value; render(); });
      return { r, out, fmt, key };
    }
    const sl = [
      slider('Peak position μ', 0.5, 3, 0.005, 'm', v => v.toFixed(2)),
      slider('Peak width', 0.04, 1.2, 0.002, 's', v => v.toFixed(2)),
      slider('Noise level', -5, -1.5, 0.05, 'lsig', v => '10^' + v.toFixed(1))
    ];
    function button(label, fn) { const b = el('button', { type: 'button', text: label, style: 'font:inherit;padding:2px 10px;cursor:pointer' }, btns); b.onclick = fn; return b; }
    button('Best possible one-peak fit', () => { st.m = BEST[0]; st.s = BEST[1]; render(); });
    const rev = button('Reveal what is in the vial', () => { st.reveal = !st.reveal; render(); });

    let W, H, ctx;
    function layout() { W = box.clientWidth - 24; H = W > 560 ? 300 : 490; ctx = setupCanvas(canvas, W, H); }

    // Plot helpers on a rectangle {x, y, w, h}.
    function frame(r, title) {
      ctx.strokeStyle = C.ink; ctx.lineWidth = 0.8; ctx.beginPath();
      ctx.moveTo(r.x, r.y); ctx.lineTo(r.x, r.y + r.h); ctx.lineTo(r.x + r.w, r.y + r.h); ctx.stroke();
      if (title) text(ctx, title, r.x, r.y - 8, { bold: true, size: 13 });
    }
    const lx = (r, t) => r.x + r.w * (Math.log10(t) + 7) / 6;
    function render() {
      sl.forEach(o => { o.r.value = st[o.key]; o.out.textContent = o.fmt(st[o.key]); });
      rev.textContent = st.reveal ? 'Hide the truth' : 'Reveal what is in the vial';
      const sig = Math.pow(10, st.lsig);
      const modelP = dens(x => npdf(x, st.m, st.s)), modelG = g1(modelP);
      const obs = Float64Array.from(truthG, (g, i) => g + sig * eps[i]);
      let chi = 0; const res = new Float64Array(NT);
      for (let i = 0; i < NT; i++) { res[i] = (obs[i] - modelG[i]) / sig; chi += res[i] * res[i]; }
      chi = Math.sqrt(chi / NT);

      ctx.fillStyle = C.card; ctx.fillRect(0, 0, W, H);
      const wide = W > 560;
      const A = wide ? { x: 46, y: 24, w: W * 0.30, h: H - 70 } : { x: 46, y: 24, w: W - 60, h: 120 };
      const bx = wide ? A.x + A.w + 62 : 46, bw = wide ? W - bx - 10 : W - 60;
      const B = { x: bx, y: wide ? 24 : 212, w: bw, h: wide ? (H - 70) * 0.55 : 120 };
      const R = { x: bx, y: B.y + B.h + 22, w: bw, h: wide ? (H - 70) * 0.45 - 22 : 90 };

      // (a) distributions, density per ln mu on a log-mu axis 0.35..3.4
      frame(A, 'Your guess at the sizes');
      const ax = m => A.x + A.w * (Math.log(m) - Math.log(0.35)) / (Math.log(3.4) - Math.log(0.35));
      const ay = v => A.y + A.h - A.h * Math.min(v, 3) / 3;
      const curve = (p, color, lw) => { ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath(); let first = true;
        for (let m = 0; m < NM; m += 2) { if (mu[m] < 0.35 || mu[m] > 3.4) continue;
          const X = ax(mu[m]), Y = ay(mu[m] * p[m]); first ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y); first = false; } ctx.stroke(); };
      if (st.reveal) curve(truthP, C.two, 2.4);
      curve(modelP, C.one, 2.6);
      [0.5, 1, 2, 3].forEach(v => text(ctx, String(v), ax(v), A.y + A.h + 14, { size: 11, align: 'center' }));
      text(ctx, 'diffusivity μ (log scale)', A.x + A.w / 2, A.y + A.h + 30, { size: 11, align: 'center' });
      if (st.reveal) text(ctx, 'truth: two peaks', A.x + 4, A.y + 12, { size: 11, color: C.two, bold: true });

      // (b) g1: data dots and model curve
      frame(B, 'The measurement (90°)');
      const by = v => B.y + B.h - B.h * Math.max(-0.05, Math.min(1.08, v)) / 1.08;
      ctx.fillStyle = C.two;
      for (let i = 0; i < NT; i += 2) { ctx.beginPath(); ctx.arc(lx(B, tau[i]), by(obs[i]), 2.2, 0, 2 * Math.PI); ctx.fill(); }
      ctx.strokeStyle = C.one; ctx.lineWidth = 2.2; ctx.beginPath();
      for (let i = 0; i < NT; i++) { const X = lx(B, tau[i]), Y = by(modelG[i]); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.stroke();
      text(ctx, '1', B.x - 6, by(1) + 4, { size: 11, align: 'right' }); text(ctx, '0', B.x - 6, by(0) + 4, { size: 11, align: 'right' });

      // (c) residual in noise units, clipped at +-8
      frame(R, null);
      const ry = v => R.y + R.h / 2 - (R.h / 2) * Math.max(-8, Math.min(8, v)) / 8;
      ctx.fillStyle = C.band; ctx.fillRect(R.x, ry(2), R.w, ry(-2) - ry(2));
      ctx.strokeStyle = C.grid; ctx.beginPath(); ctx.moveTo(R.x, ry(0)); ctx.lineTo(R.x + R.w, ry(0)); ctx.stroke();
      ctx.fillStyle = C.one;
      for (let i = 0; i < NT; i++) { ctx.beginPath(); ctx.arc(lx(R, tau[i]), ry(res[i]), 2, 0, 2 * Math.PI); ctx.fill(); }
      text(ctx, 'misfit ÷ noise', R.x + 4, R.y + 10, { size: 11 });
      text(ctx, '±2', R.x - 6, ry(2) + 4, { size: 10, align: 'right' });
      [-7, -5, -3, -1].forEach(e => text(ctx, '1e' + e, lx(R, Math.pow(10, e)), R.y + R.h + 14, { size: 11, align: 'center' }));
      text(ctx, 'delay τ (s)', R.x + R.w, R.y + R.h + 28, { size: 11, align: 'right' });

      const v = chi < 1.15 ? ['looks like pure noise: the data cannot rule this answer out.', C.two]
              : chi < 2 ? ['a faint, systematic misfit, visible if you know where to look.', C.one]
              : ['clearly wrong: the data rule this out.', C.large];
      verdict.innerHTML = '';
      el('b', { text: `Misfit ≈ ${chi.toFixed(2)}× the noise: ` }, verdict);
      el('span', { text: v[0], style: `color:${v[1] === C.one ? C.goldText : v[1]}` }, verdict);
    }
    layout(); render();
    window.addEventListener('resize', () => { layout(); render(); });
  }

  const widgets = { flicker, fit };
  function boot() {
    document.querySelectorAll('[data-dls-widget]').forEach(node => {
      const f = widgets[node.dataset.dlsWidget];
      if (!f) return;
      const fallback = node.innerHTML;
      try { f(node); } catch (e) { node.innerHTML = fallback; console.error('dls widget', e); }
    });
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
})();
