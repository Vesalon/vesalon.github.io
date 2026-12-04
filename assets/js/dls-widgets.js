// Interactive figures for the DLS post. No dependencies.
// Each widget mounts into <div data-dls-widget="flicker|fit">, which holds a
// static <img> fallback; the fallback stays if JS is off or the widget fails.
(() => {
  'use strict';
  const C = {
    card: '#FAFAF7', ink: '#3A3A3A', grid: '#C9C9C9', faint: '#E6E5DF',
    small: '#386B82', large: '#9A5D50', one: '#D8B365', two: '#7AAF68',
    font: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'
  };
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Seeded RNG (mulberry32) + Box-Muller, so the "data" are the same for every reader.
  function rng(seed) {
    let a = seed >>> 0;
    const u = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
  }

  function setupCanvas(canvas, w, h) {
    const dpr = window.devicePixelRatio || 1;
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
    root.replaceChildren(box); return box;
  }
  // Run the animation loop only while the widget is on screen.
  function whenVisible(node, onChange) {
    if (!('IntersectionObserver' in window)) { onChange(true); return; }
    new IntersectionObserver(es => onChange(es[0].isIntersecting), { threshold: 0.05 }).observe(node);
  }

  // ------------------------------------------------------------------------
  // Widget 1: particles diffusing -> flickering intensity (a real simulation)
  // Field E = sum_j exp(i q x_j); intensity |E|^2 / N. Two vials side by side.
  // ------------------------------------------------------------------------
  function flicker(root) {
    const box = shell(root, 300);
    const canvas = el('canvas', { role: 'img', 'aria-label': 'Animation: small particles jiggle quickly and make the detected light flicker fast; large particles drift slowly and make it flicker slowly.' }, box);
    const bar = el('div', { style: 'display:flex;gap:10px;align-items:center;margin-top:6px;font-size:13px' }, box);
    const btn = el('button', { type: 'button', style: 'font:inherit;padding:2px 10px;cursor:pointer' }, bar);
    el('span', { text: 'Same number of particles in each vial; the large ones are 4× bigger, so they diffuse 4× slower.', style: 'opacity:.8' }, bar);

    const N = 40, K = 5, TAU_SMALL = 0.35;            // speckle forgets in ~0.35 s (small)
    const vials = [
      { name: 'Small particles', color: C.small, r: 2.2, slow: 1 },
      { name: 'Large particles', color: C.large, r: 5.5, slow: 4 }
    ];
    let W = 0, H = 0, ctx, vw, vh, q, playing = !reduceMotion, visible = false, last = 0, raf = 0;
    const HIST = 360;
    const gauss = rng(3);
    function layout() {
      W = box.clientWidth - 24; H = Math.max(260, Math.min(340, W * 0.5));
      ctx = setupCanvas(canvas, W, H);
      vw = (W - 30) / 2; vh = H * 0.48;
      q = 2 * Math.PI * K / vw;                          // integer K keeps phases periodic
      for (const v of vials) {
        v.D = 1 / (q * q * TAU_SMALL * v.slow);
        if (!v.x) { v.x = Array.from({ length: N }, () => Math.random() * vw);
                    v.y = Array.from({ length: N }, () => Math.random() * vh);
                    v.I = new Float32Array(HIST); v.k = 0; }
      }
    }
    function step(dt) {
      for (const v of vials) {
        const s = Math.sqrt(2 * v.D * dt);
        let re = 0, im = 0;
        for (let j = 0; j < N; j++) {
          v.x[j] = (v.x[j] + s * gauss() + vw) % vw;
          v.y[j] = Math.min(vh - v.r, Math.max(v.r, v.y[j] + s * gauss()));
          re += Math.cos(q * v.x[j]); im += Math.sin(q * v.x[j]);
        }
        v.I[v.k % HIST] = (re * re + im * im) / N; v.k++;
      }
    }
    function draw() {
      ctx.fillStyle = C.card; ctx.fillRect(0, 0, W, H);
      vials.forEach((v, i) => {
        const x0 = i * (vw + 30), y0 = 22;
        text(ctx, v.name, x0, 14, { bold: true, color: v.color, size: 13 });
        ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, vw - 1, vh - 1);
        // laser band, faint
        ctx.fillStyle = 'rgba(154,93,80,0.07)'; ctx.fillRect(x0, y0 + vh * 0.35, vw, vh * 0.3);
        ctx.fillStyle = v.color;
        for (let j = 0; j < N; j++) { ctx.beginPath(); ctx.arc(x0 + v.x[j], y0 + v.y[j], v.r, 0, 2 * Math.PI); ctx.fill(); }
        // intensity trace
        const ty = y0 + vh + 22, th = H - ty - 18;
        text(ctx, 'light at the detector', x0, ty - 6, { size: 11, color: C.ink });
        ctx.strokeStyle = C.faint; ctx.beginPath(); ctx.moveTo(x0, ty + th); ctx.lineTo(x0 + vw, ty + th); ctx.stroke();
        ctx.strokeStyle = v.color; ctx.lineWidth = 1.3; ctx.beginPath();
        const n = Math.min(v.k, HIST);
        for (let m = 0; m < n; m++) {
          const val = v.I[(v.k - n + m) % HIST];
          const px = x0 + vw * (m + HIST - n) / HIST, py = ty + th - th * Math.min(1, val / 4);
          m ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.stroke();
        text(ctx, 'time →', x0 + vw, H - 4, { size: 11, align: 'right' });
      });
    }
    function loop(t) {
      const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
      if (dt > 0) step(dt);
      draw();
      raf = playing && visible ? requestAnimationFrame(loop) : 0;
    }
    function kick() { if (playing && visible && !raf) { last = 0; raf = requestAnimationFrame(loop); } }
    function label() { btn.textContent = playing ? 'Pause' : 'Play'; }
    btn.onclick = () => { playing = !playing; label(); kick(); };
    layout();
    for (let k = 0; k < HIST; k++) step(1 / 60);         // prefill the traces
    draw(); label();
    whenVisible(box, v => { visible = v; kick(); });
    window.addEventListener('resize', () => { layout(); draw(); });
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
      ctx.fillStyle = 'rgba(201,201,201,0.35)'; ctx.fillRect(R.x, ry(2), R.w, ry(-2) - ry(2));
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
      el('span', { text: v[0], style: `color:${v[1] === C.one ? '#9A7A2E' : v[1]}` }, verdict);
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
