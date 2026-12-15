// Interactive figures for the DLS post. No dependencies.
// Each widget mounts into <div data-dls-widget="interference|flicker|fit">, which holds
// a static fallback; the fallback stays if JS is off or the widget fails.
(() => {
  'use strict';
  // Two themes, matching the static figures (viz/blogstyle.py). The site is dark;
  // <html data-theme="light"> selects the light palette if the site ever offers one.
  const THEMES = {
    dark: {
      card: '#111111', well: '#0B0B0C', ink: '#E8E8E4', muted: '#A6A6A0',
      grid: '#555555', faint: '#262628',
      small: '#6EA6C0', large: '#D08A78', one: '#D8B365', two: '#7AAF68', goldText: '#D8B365',
      band: 'rgba(120,120,120,0.30)',
      pColors: ['#6EA6C0', '#E2A857', '#8EC07C'], pInk: '#111111',
      laser: '#E05A47', laserRGB: '224,90,71',
      stripeRGB: '245,245,240', stripeMaxA: 0.34, crestLine: 'rgba(250,250,245,0.28)',
      beamRGB: '232,232,228', glowRGB: '248,236,195',
      tauFill: 'rgba(232,232,228,0.08)', tauStroke: 'rgba(232,232,228,0.48)',
      dotEdge: '#111111',
      btnBg: '#2B2B30', btnHover: '#383840', btnActive: '#1E1E22', btnBorder: '#82827C',
      btnShadow: '0 1px 0 rgba(255,255,255,0.10) inset, 0 1px 3px rgba(0,0,0,0.50)',
      accentBg: 'rgba(216,179,101,0.16)', accentHover: 'rgba(216,179,101,0.28)',
      accentBorder: '#D8B365', accentInk: '#F4E2B4',
      pillBg: 'rgba(14,14,16,0.84)', pillBorder: 'rgba(232,232,228,0.36)',
      calloutBg: 'rgba(24,22,18,0.95)', calloutInk: '#F6E7BE'
    },
    light: {
      card: '#FAFAF7', well: '#F3F2EC', ink: '#2F2F2E', muted: '#666662',
      grid: '#C4C4BE', faint: '#E3E2DC',
      small: '#386B82', large: '#9A5D50', one: '#D8B365', two: '#5E8E4E', goldText: '#9A7A2E',
      band: 'rgba(201,201,201,0.35)',
      pColors: ['#386B82', '#C27D2E', '#4F8442'], pInk: '#FAFAF7',
      laser: '#C84836', laserRGB: '200,72,54',
      stripeRGB: '58,58,58', stripeMaxA: 0.20, crestLine: 'rgba(47,47,46,0.18)',
      beamRGB: '58,58,58', glowRGB: '215,155,35',
      tauFill: 'rgba(47,47,46,0.07)', tauStroke: 'rgba(47,47,46,0.42)',
      dotEdge: '#FAFAF7',
      btnBg: '#FFFFFF', btnHover: '#F0EFE9', btnActive: '#E4E3DC', btnBorder: '#8B8B84',
      btnShadow: '0 1px 0 rgba(255,255,255,0.85) inset, 0 1px 2px rgba(0,0,0,0.09)',
      accentBg: 'rgba(216,179,101,0.22)', accentHover: 'rgba(216,179,101,0.36)',
      accentBorder: '#9A7A2E', accentInk: '#543F0E',
      pillBg: 'rgba(250,250,247,0.92)', pillBorder: 'rgba(47,47,46,0.32)',
      calloutBg: 'rgba(255,253,245,0.97)', calloutInk: '#4A370B'
    }
  };
  const C = Object.assign(
    { font: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif' },
    THEMES[document.documentElement.dataset.theme === 'light' ? 'light' : 'dark']
  );
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Seeded RNG (mulberry32) + Box-Muller, so the simulation is reproducible.
  function rng(seed) {
    let a = seed >>> 0;
    const u = () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const g = () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
    g.u = u;
    return g;
  }

  function setupCanvas(canvas, w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }
  function text(ctx, s, x, y, o = {}) {
    ctx.font = `${o.bold ? '600 ' : ''}${o.size || 12}px ${C.font}`;
    ctx.textAlign = o.align || 'left';
    ctx.textBaseline = o.base || 'alphabetic';
    if (o.halo) {
      ctx.strokeStyle = o.halo; ctx.lineWidth = o.haloW || 3.5; ctx.lineJoin = 'round';
      ctx.strokeText(s, x, y);
    }
    ctx.fillStyle = o.color || C.ink;
    ctx.fillText(s, x, y);
  }
  function textSub(ctx, base, sub, x, y, o = {}) {
    const sz = o.size || 12;
    const subSz = Math.round(sz * 0.76);
    ctx.font = `${o.bold ? '600 ' : ''}${sz}px ${C.font}`;
    const bw = ctx.measureText(base).width;
    ctx.font = `${o.bold ? '600 ' : ''}${subSz}px ${C.font}`;
    const sw = ctx.measureText(sub).width;
    const tot = bw + sw;
    let x0 = x;
    if (o.align === 'center') x0 = x - tot / 2;
    else if (o.align === 'right') x0 = x - tot;
    text(ctx, base, x0, y, Object.assign({}, o, { align: 'left', size: sz }));
    text(ctx, sub, x0 + bw, y + 3, Object.assign({}, o, { align: 'left', size: subSz }));
  }
  function arrowHead(ctx, x, y, angle, size, color) {
    const spread = 0.48;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - size * Math.cos(angle - spread), y - size * Math.sin(angle - spread));
    ctx.lineTo(x - size * 0.78 * Math.cos(angle), y - size * 0.78 * Math.sin(angle));
    ctx.lineTo(x - size * Math.cos(angle + spread), y - size * Math.sin(angle + spread));
    ctx.closePath();
    ctx.fill();
  }
  // Crisp arrow: shaft stops cleanly inside arrowhead base so the tip stays razor-sharp
  function drawArrow(ctx, x1, y1, x2, y2, o = {}) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 2) return;
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const head = Math.min(o.head || 9.5, len * 0.65);
    const color = o.color || C.ink;
    const sx = x2 - head * 0.72 * Math.cos(ang);
    const sy = y2 - head * 0.72 * Math.sin(ang);
    ctx.strokeStyle = color;
    ctx.lineWidth = o.lw || 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(sx, sy);
    ctx.stroke();
    ctx.lineCap = 'butt';
    arrowHead(ctx, x2, y2, ang, head, color);
  }
  function drawCalloutPath(ctx, x, y, w, h, r, side, tailY) {
    const tw = 7, th = 5;
    const ty = Math.max(y + r + th, Math.min(y + h - r - th, tailY));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    if (side === 'left') {
      ctx.lineTo(x + w, ty - th);
      ctx.lineTo(x + w + tw, ty);
      ctx.lineTo(x + w, ty + th);
    }
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    if (side === 'right') {
      ctx.lineTo(x, ty + th);
      ctx.lineTo(x - tw, ty);
      ctx.lineTo(x, ty - th);
    }
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  function drawMoveGlyph(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - r + 1.5, cy); ctx.lineTo(cx + r - 1.5, cy);
    ctx.moveTo(cx, cy - r + 1.5); ctx.lineTo(cx, cy + r - 1.5);
    ctx.stroke();
    const ah = 2.6;
    [
      [cx + r, cy, 0], [cx - r, cy, Math.PI],
      [cx, cy - r, -Math.PI / 2], [cx, cy + r, Math.PI / 2]
    ].forEach(([tx, ty, a]) => {
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - ah * Math.cos(a - 0.65), ty - ah * Math.sin(a - 0.65));
      ctx.lineTo(tx - ah * Math.cos(a + 0.65), ty - ah * Math.sin(a + 0.65));
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
  }
  const ICON_PLAY = '<svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><polygon points="2.5,1.5 10.5,6 2.5,10.5" fill="currentColor"/></svg>';
  const ICON_PAUSE = '<svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="1.5" width="3" height="9" rx="0.6" fill="currentColor"/><rect x="7" y="1.5" width="3" height="9" rx="0.6" fill="currentColor"/></svg>';
  const ICON_SLIDE = '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M1 8l3-2.6v5.2zM15 8l-3-2.6v5.2z" fill="currentColor"/></svg>';
  function setPlayBtn(btn, playing) {
    btn.innerHTML = (playing ? ICON_PAUSE : ICON_PLAY) + '<span>' + (playing ? 'Pause' : 'Play') + '</span>';
  }
  function makeHint(parent, iconSvg, labelText, extraStyle = '') {
    const h = el('span', { class: 'dls-hint', style: extraStyle }, parent);
    h.innerHTML = iconSvg;
    el('span', { text: labelText }, h);
    return h;
  }
  function el(tag, attrs = {}, parent) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'style') e.style.cssText = v;
      else if (k === 'text') e.textContent = v;
      else e.setAttribute(k, v);
    }
    if (parent) parent.appendChild(e);
    return e;
  }
  function shell(root, minH) {
    const box = el('div', {
      style: `background:${C.card};color:${C.ink};border-radius:6px;padding:16px 16px 14px;margin:1.6rem 0 0.6rem;font-family:${C.font};font-size:14px;line-height:1.4;min-height:${minH}px`
    });
    root.replaceChildren(box);
    if (!document.getElementById('dls-btn-css')) {
      el('style', {
        id: 'dls-btn-css',
        text:
          `[data-dls-widget] .dls-bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:12px;padding-top:11px;border-top:1px solid ${C.faint};font-size:13.5px}` +
          `[data-dls-widget] button{display:inline-flex;align-items:center;gap:6px;background:${C.btnBg};color:${C.ink};border:1.5px solid ${C.btnBorder};border-radius:6px;font:600 13.5px/1.2 ${C.font};padding:7px 14px;cursor:pointer;box-shadow:${C.btnShadow};transition:background 120ms ease,border-color 120ms ease,transform 80ms ease}` +
          `[data-dls-widget] button:hover{background:${C.btnHover};border-color:${C.ink}}` +
          `[data-dls-widget] button:active{background:${C.btnActive};transform:translateY(1px)}` +
          `[data-dls-widget] button:focus-visible{outline:2px solid ${C.one};outline-offset:2px}` +
          `[data-dls-widget] button[data-accent]{background:${C.accentBg};border-color:${C.accentBorder};color:${C.accentInk}}` +
          `[data-dls-widget] button[data-accent]:hover{background:${C.accentHover};border-color:${C.ink}}` +
          `[data-dls-widget] .dls-hint{display:inline-flex;align-items:center;gap:6px;color:${C.ink};opacity:0.88;font-size:13px}` +
          `[data-dls-widget] .dls-hint svg{flex:none;color:${C.one}}` +
          `[data-dls-widget] input[type=range]{accent-color:${C.one};cursor:pointer}`
      }, document.head);
    }
    return box;
  }
  function whenVisible(node, onChange) {
    if (!('IntersectionObserver' in window)) { onChange(true); return; }
    new IntersectionObserver(es => onChange(es[0].isIntersecting), { threshold: 0.05 }).observe(node);
  }

  // ------------------------------------------------------------------------
  // Widget 1: interference — why particle motion makes light flicker.
  // Top strip: spacious 90° benchtop DLS setup (laser -> vial -> lens -> live detector)
  // with direct k_in / k_out labels and a zoom fan down into Panel 1, plus the
  // scattering-vector triangle (q = k_in - k_out) and equal-phase band key.
  // Bottom row: (1) zoomed volume with bright diagonal bands (phi = k(x + y) = q·r),
  // 3 draggable numbered particles; (2) head-to-tail phasor sum E; (3) intensity |E|^2.
  // ------------------------------------------------------------------------
  function interference(root) {
    const box = shell(root, 400);
    const canvas = el('canvas', {
      role: 'img',
      style: 'display:block;touch-action:none',
      'aria-label': 'Interactive animation: top schematic shows a laser beam (k_in) passing through a vial with a 90-degree scattered beam (k_out) going to a detector above, defining the scattering vector q = k_in - k_out. A magnified region opens into three numbered particles moving across diagonal equal-phase bands, driving three matching unit arrows whose squared sum sets the detector intensity.'
    }, box);
    const bar = el('div', { class: 'dls-bar' }, box);
    const playBtn = el('button', { type: 'button' }, bar);
    const brightBtn = el('button', { type: 'button', text: 'In phase', 'data-accent': '1' }, bar);
    const darkBtn = el('button', { type: 'button', text: 'Cancel out', 'data-accent': '1' }, bar);

    const N = 3, K = 3.0;                     // 3 diagonal cycles across the zoomed width
    const IMAX = N * N;                       // 3 unit arrows -> |E| in [0, 3], |E|^2 in [0, 9], mean = 3
    const STEP = 1 / 60, EVERY = 2, HIST = 220;
    const PR = 10;
    const gauss = rng(19);
    const isLight = document.documentElement.dataset.theme === 'light';

    let W = 0, H = 0, ctx, compact = false;
    let M = {}, Q = {}, S = {}, V = {}, P = {}, T = {};
    let k = 0, D = 0;
    let stripeCanvas = null;

    const pts = [
      { nx: 0.26, ny: 0.34, phi: 0 },
      { nx: 0.56, ny: 0.64, phi: 0 },
      { nx: 0.76, ny: 0.30, phi: 0 }
    ];
    const E2hist = new Float32Array(HIST);
    let ik = 0, nstep = 0, E2now = N, animT = 0;
    let playing = !reduceMotion, visible = false, raf = 0, last = 0, acc = 0;
    let dragIdx = -1, hoverIdx = -1, wasPlayingBeforeDrag = false, hasDragged = false;
    let calloutRect = null;

    // Laser enters from left (+x), detector is 90 deg UP (-y):
    // optical path = x + y -> phi = k(x + y) = q·r with q = (+k, +k) pointing down-right.
    function phiOf(nx, ny) {
      return k * (nx * V.w + ny * V.h);
    }
    function updatePhases(record) {
      let re = 0, im = 0;
      for (let j = 0; j < N; j++) {
        pts[j].phi = phiOf(pts[j].nx, pts[j].ny);
        re += Math.cos(pts[j].phi);
        im += Math.sin(pts[j].phi);
      }
      E2now = re * re + im * im;              // |E|^2 in [0, 9], mean = 3
      if (record) { E2hist[ik % HIST] = E2now; ik++; }
    }
    function buildStripes() {
      const off = document.createElement('canvas');
      const sw = Math.max(1, Math.round(V.w)), sh = Math.max(1, Math.round(V.h));
      off.width = sw; off.height = sh;
      const octx = off.getContext('2d');
      const img = octx.createImageData(sw, sh);
      const rgb = C.stripeRGB.split(',').map(Number);
      const maxA = Math.round(255 * C.stripeMaxA);
      for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
          const ph = k * (x + y);
          const v = 0.5 + 0.5 * Math.cos(ph);
          const tone = isLight ? (1 - v) : v;
          const a = Math.round(maxA * Math.pow(tone, 1.05));
          const idx = (y * sw + x) * 4;
          img.data[idx] = rgb[0];
          img.data[idx + 1] = rgb[1];
          img.data[idx + 2] = rgb[2];
          img.data[idx + 3] = a;
        }
      }
      octx.putImageData(img, 0, 0);
      octx.strokeStyle = C.crestLine;
      octx.lineWidth = 1.0;
      const lam = sw / K;
      for (let d = 0; d <= sw + sh; d += lam) {
        octx.beginPath();
        octx.moveTo(d, 0);
        octx.lineTo(0, d);
        octx.stroke();
      }
      stripeCanvas = off;
    }

    function layout() {
      const w = box.clientWidth - 32;
      if (w === W) return false;
      W = w;
      compact = W < 620;
      if (!compact) {
        const topH = 136, zoomGap = 36;
        const row2Y = topH + zoomGap + 14;
        const rh = 192;
        const vw = Math.round(W * 0.37);
        V = { x: 30, y: row2Y, w: vw - 30, h: rh };
        // Macro benchtop setup centered cleanly above Panel 1
        const vCx = V.x + V.w * 0.56;
        const beamY = 92;
        M = {
          laserX: 4, beamY,
          vialX: vCx - 28, vialY: 64, vialW: 56, vialH: 56,
          zoomX: vCx - 10, zoomY: beamY - 8, zoomW: 20, zoomH: 16,
          lensY: 44, detX: vCx, detY: 18, rightX: V.x + V.w - 2
        };
        const ps = rh;
        P = { x: V.x + V.w + 22, y: row2Y, w: ps, h: ps };
        const tx = P.x + P.w + 48;
        T = { x: tx, y: row2Y, w: Math.max(130, W - tx - 10), h: rh };
        // Spacious q triangle + band key across the top-right
        Q = { ox: P.x + 36, oy: 108, L: 66 };
        S = { x: T.x - 4, y: 36, w: 66, h: 66 };
        H = row2Y + rh + 24;
      } else {
        const topH = 124, zoomGap = 30;
        const row2Y = topH + zoomGap + 14;
        V = { x: 26, y: row2Y, w: W - 30, h: 152 };
        const vCx = V.x + V.w * 0.30;
        const beamY = 84;
        M = {
          laserX: 2, beamY,
          vialX: vCx - 22, vialY: 58, vialW: 44, vialH: 50,
          zoomX: vCx - 9, zoomY: beamY - 7, zoomW: 18, zoomH: 14,
          lensY: 40, detX: vCx, detY: 16, rightX: vCx + 40
        };
        Q = { ox: Math.round(W * 0.65), oy: 96, L: 50 };
        S = null;
        const r3 = row2Y + V.h + 38;
        const ps = Math.min(156, Math.round(W * 0.43));
        P = { x: 4, y: r3, w: ps, h: ps };
        const tx = P.x + P.w + 38;
        T = { x: tx, y: r3, w: Math.max(100, W - tx - 8), h: ps };
        H = r3 + ps + 24;
      }
      ctx = setupCanvas(canvas, W, H);
      k = 2 * Math.PI * K / V.w;
      const q2 = 2 * k * k;
      D = 1 / (q2 * 3.8);
      buildStripes();
      updatePhases(false);
      return true;
    }

    function step() {
      nstep++;
      animT += STEP;
      const rec = nstep % EVERY === 0;
      if (dragIdx < 0) {
        const sx = Math.sqrt(2 * D * STEP) / V.w;
        const sy = Math.sqrt(2 * D * STEP) / V.h;
        const mx = (PR + 4) / V.w, my = (PR + 4) / V.h;
        for (let j = 0; j < N; j++) {
          let nx = pts[j].nx + sx * gauss();
          let ny = pts[j].ny + sy * gauss();
          if (nx < mx) nx = 2 * mx - nx; else if (nx > 1 - mx) nx = 2 * (1 - mx) - nx;
          if (ny < my) ny = 2 * my - ny; else if (ny > 1 - my) ny = 2 * (1 - my) - ny;
          pts[j].nx = Math.max(mx, Math.min(1 - mx, nx));
          pts[j].ny = Math.max(my, Math.min(1 - my, ny));
        }
      }
      updatePhases(rec);
    }

    function snapPhases(targets) {
      const baseYs = [0.28, 0.58, 0.36];
      const baseXs = [0.24, 0.52, 0.76];
      const lam = V.w / K;
      for (let j = 0; j < N; j++) {
        const y = baseYs[j] * V.h;
        const curPhi = k * (baseXs[j] * V.w + y);
        const dPhi = ((targets[j] - curPhi) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
        let x = baseXs[j] * V.w + dPhi / k;
        while (x < PR + 8) x += lam;
        while (x > V.w - PR - 8) x -= lam;
        pts[j].nx = x / V.w;
        pts[j].ny = baseYs[j];
      }
      playing = false;
      label();
      for (let m = 0; m < 10; m++) updatePhases(true);
      draw();
    }

    function draw() {
      ctx.fillStyle = C.card; ctx.fillRect(0, 0, W, H);
      const g = Math.min(1, E2now / IMAX);
      const fs = compact ? 11 : 12;

      // ====================================================================
      // TOP STRIP: Spacious 90° benchtop setup + scattering vector q
      // ====================================================================
      if (!compact) {
        ctx.strokeStyle = C.faint; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(P.x - 10, 10); ctx.lineTo(P.x - 10, 130);
        ctx.stroke();
      }

      // --- Left: Laser -> Vial -> 90° Lens -> Live Detector ---
      const lbx = M.laserX, lbW = compact ? 24 : 30, lbH = compact ? 16 : 18;
      const lby = M.beamY - lbH / 2;
      ctx.fillStyle = C.faint; ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      ctx.fillRect(lbx, lby, lbW, lbH); ctx.strokeRect(lbx + 0.5, lby + 0.5, lbW - 1, lbH - 1);
      ctx.fillStyle = C.laser; ctx.fillRect(lbx + lbW, M.beamY - 3.5, 5, 7);
      text(ctx, 'laser', lbx + lbW / 2, lby - 6, { size: fs, color: C.muted, align: 'center' });

      // Vial glass outline + liquid fill + meniscus
      ctx.fillStyle = `rgba(${C.beamRGB},0.05)`;
      ctx.fillRect(M.vialX, M.vialY + 9, M.vialW, M.vialH - 9);
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(M.vialX, M.vialY); ctx.lineTo(M.vialX, M.vialY + M.vialH);
      ctx.lineTo(M.vialX + M.vialW, M.vialY + M.vialH); ctx.lineTo(M.vialX + M.vialW, M.vialY);
      ctx.stroke();
      ctx.strokeStyle = C.grid; ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(M.vialX, M.vialY + 9);
      ctx.quadraticCurveTo(M.vialX + M.vialW / 2, M.vialY + 13, M.vialX + M.vialW, M.vialY + 9);
      ctx.stroke();
      text(ctx, 'vial', M.vialX + M.vialW + 7, M.vialY + M.vialH - 3, { size: fs, color: C.muted });

      // Incoming laser beam (glow + crisp core + bold k_in arrow & label)
      const beamStart = lbx + lbW + 5;
      ctx.strokeStyle = `rgba(${C.laserRGB},0.28)`; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(beamStart, M.beamY); ctx.lineTo(M.vialX + M.vialW, M.beamY); ctx.stroke();
      ctx.strokeStyle = C.laser; ctx.lineWidth = 2.1;
      ctx.beginPath(); ctx.moveTo(beamStart, M.beamY); ctx.lineTo(M.vialX + M.vialW, M.beamY); ctx.stroke();
      const kinX = (beamStart + M.vialX) * 0.52;
      arrowHead(ctx, kinX + 7, M.beamY, 0, 8.5, C.laser);
      textSub(ctx, 'k', 'in', kinX, M.beamY + 17, { size: fs, bold: true, color: C.laser, align: 'center' });

      // Transmitted beam exiting vial to the right
      ctx.strokeStyle = `rgba(${C.laserRGB},0.34)`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(M.vialX + M.vialW, M.beamY); ctx.lineTo(M.rightX, M.beamY); ctx.stroke();
      arrowHead(ctx, M.rightX + 2, M.beamY, 0, 6.5, `rgba(${C.laserRGB},0.50)`);

      // 90-degree scattered beam going UP from zoom box -> lens -> detector (+ bold k_out arrow)
      const lensW = compact ? 26 : 32;
      ctx.fillStyle = `rgba(${C.laserRGB},0.14)`;
      ctx.beginPath();
      ctx.moveTo(M.zoomX + 1, M.zoomY);
      ctx.lineTo(M.zoomX + M.zoomW - 1, M.zoomY);
      ctx.lineTo(M.detX + lensW / 2, M.lensY);
      ctx.lineTo(M.detX, M.detY);
      ctx.lineTo(M.detX - lensW / 2, M.lensY);
      ctx.closePath();
      ctx.fill();
      drawArrow(ctx, M.detX, M.zoomY - 2, M.detX, M.lensY + 5, { lw: 2.0, head: 8.5, color: C.laser });
      textSub(ctx, 'k', 'out', M.vialX - 6, M.lensY + 19, { size: fs, bold: true, color: C.laser, align: 'right' });
      text(ctx, '90°', M.vialX - 6, M.lensY + 4, { size: fs - 1, color: C.muted, align: 'right' });

      // Lens
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1.1;
      ctx.fillStyle = `rgba(${C.beamRGB},0.16)`;
      ctx.beginPath(); ctx.ellipse(M.detX, M.lensY, lensW / 2, 3.2, 0, 0, 2 * Math.PI);
      ctx.fill(); ctx.stroke();
      text(ctx, 'lens', M.detX + lensW / 2 + 7, M.lensY + 4, { size: fs, color: C.muted });

      // Live glowing detector above lens
      const glowR = 6 + 15 * Math.sqrt(g);
      const rad = ctx.createRadialGradient(M.detX, M.detY, 1, M.detX, M.detY, glowR);
      rad.addColorStop(0, `rgba(${C.glowRGB},${0.35 + 0.65 * g})`);
      rad.addColorStop(1, `rgba(${C.glowRGB},0)`);
      ctx.fillStyle = rad;
      ctx.beginPath(); ctx.arc(M.detX, M.detY, glowR, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = C.ink; ctx.fillRect(M.detX - 7, M.detY - 3, 14, 6);
      text(ctx, 'detector', M.detX + 14, M.detY + 4, { size: fs, color: C.muted });

      // Highlighted zoom square inside laser beam + magnification fan down to Panel 1
      ctx.fillStyle = `rgba(${C.beamRGB},0.05)`;
      ctx.beginPath();
      ctx.moveTo(M.zoomX, M.zoomY + M.zoomH);
      ctx.lineTo(M.zoomX + M.zoomW, M.zoomY + M.zoomH);
      ctx.lineTo(V.x + V.w, V.y);
      ctx.lineTo(V.x, V.y);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = C.grid; ctx.lineWidth = 1.1; ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(M.zoomX, M.zoomY + M.zoomH); ctx.lineTo(V.x, V.y);
      ctx.moveTo(M.zoomX + M.zoomW, M.zoomY + M.zoomH); ctx.lineTo(V.x + V.w, V.y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = C.ink; ctx.lineWidth = 1.4;
      ctx.strokeRect(M.zoomX + 0.5, M.zoomY + 0.5, M.zoomW - 1, M.zoomH - 1);

      // --- Middle-top: Scattering vector q = k_in - k_out (large, bold arrowheads!) ---
      const { ox, oy, L: qL } = Q;
      text(ctx, 'Scattering vector q', ox - 20, 18, { bold: true, size: compact ? 12 : 13, color: C.ink });

      // 90° corner tick
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ox + 8, oy); ctx.lineTo(ox + 8, oy - 8); ctx.lineTo(ox, oy - 8); ctx.stroke();

      // k_in (horizontal right ->)
      drawArrow(ctx, ox, oy, ox + qL, oy, { lw: 2.3, head: 10.5, color: C.laser });
      textSub(ctx, 'k', 'in', ox + qL * 0.5, oy + 17, { size: fs, bold: true, color: C.laser, align: 'center' });

      // k_out (vertical up ^)
      drawArrow(ctx, ox, oy, ox, oy - qL, { lw: 2.3, head: 10.5, color: C.laser });
      textSub(ctx, 'k', 'out', ox - 8, oy - qL * 0.5 + 4, { size: fs, bold: true, color: C.laser, align: 'right' });

      // q = k_in - k_out (diagonal down-right, bold white arrow)
      drawArrow(ctx, ox + 3, oy - qL + 3, ox + qL - 2, oy - 2, { lw: 2.7, head: 11.5, color: C.ink });
      const qlx = ox + qL * 0.52 + 10, qly = oy - qL * 0.52 - 4;
      const qSz = compact ? 11.5 : 12.5;
      text(ctx, 'q =', qlx, qly, { bold: true, size: qSz, color: C.ink });
      textSub(ctx, 'k', 'in', qlx + (compact ? 22 : 24), qly, { bold: true, size: qSz, color: C.ink });
      text(ctx, '−', qlx + (compact ? 40 : 44), qly, { bold: true, size: qSz, color: C.ink });
      textSub(ctx, 'k', 'out', qlx + (compact ? 50 : 55), qly, { bold: true, size: qSz, color: C.ink });

      // Desktop-only equal-phase bands key (larger swatch, bold q arrow, 12px text!)
      if (S) {
        text(ctx, 'Equal-phase bands ⊥ q', S.x, 18, { bold: true, size: 13, color: C.ink });
        ctx.save();
        ctx.fillStyle = C.well; ctx.fillRect(S.x, S.y, S.w, S.h);
        ctx.beginPath(); ctx.rect(S.x, S.y, S.w, S.h); ctx.clip();
        const stepB = 22;
        for (let d = -S.h; d <= S.w + S.h; d += stepB) {
          ctx.strokeStyle = `rgba(${C.stripeRGB},${C.stripeMaxA * 1.15})`;
          ctx.lineWidth = 10;
          ctx.beginPath(); ctx.moveTo(S.x + d, S.y); ctx.lineTo(S.x + d - S.h, S.y + S.h); ctx.stroke();
        }
        // Bold q arrow crossing 1 band cycle perpendicularly
        drawArrow(ctx, S.x + 16, S.y + 16, S.x + 42, S.y + 42, { lw: 2.3, head: 10, color: C.ink });
        ctx.restore();
        ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
        ctx.strokeRect(S.x + 0.5, S.y + 0.5, S.w - 1, S.h - 1);

        const kx = S.x + S.w + 12;
        text(ctx, 'along band:', kx, S.y + 17, { bold: true, size: 11.5, color: C.ink });
        text(ctx, 'phase stays fixed', kx, S.y + 32, { size: 11.5, color: C.muted });
        text(ctx, 'across 1 band:', kx, S.y + 51, { bold: true, size: 11.5, color: C.ink });
        text(ctx, 'arrow turns 360°', kx, S.y + 66, { size: 11.5, color: C.muted });
      }

      // ====================================================================
      // BOTTOM ROW: (1) Zoomed volume -> (2) Phasor sum -> (3) Intensity |E|^2
      // ====================================================================
      // --- Panel 1: Zoomed scattering volume with bright equal-phase bands ---
      text(ctx, '1. Zoomed volume: position → phase', V.x, V.y - 10, {
        bold: true, size: compact ? 12.5 : 13.5, halo: C.card, haloW: 5
      });
      ctx.fillStyle = C.well; ctx.fillRect(V.x, V.y, V.w, V.h);
      if (stripeCanvas) ctx.drawImage(stripeCanvas, V.x, V.y);

      // Incoming beam cue on left edge of Panel 1
      const ly = V.y + V.h * 0.5;
      drawArrow(ctx, 2, ly, V.x - 3, ly, { lw: 1.8, head: 8, color: C.laser });
      text(ctx, 'in', 11, ly - 9, { size: 11, color: C.muted, align: 'center' });

      // Subtle 90-degree L-rays: left -> particle -> UP toward detector
      for (let j = 0; j < N; j++) {
        const px = V.x + pts[j].nx * V.w, py = V.y + pts[j].ny * V.h;
        const active = (j === dragIdx || j === hoverIdx);
        ctx.save();
        ctx.strokeStyle = C.pColors[j];
        ctx.globalAlpha = active ? 0.85 : 0.34;
        ctx.lineWidth = active ? 2.0 : 1.1;
        ctx.setLineDash(active ? [] : [3, 3]);
        ctx.beginPath();
        ctx.moveTo(V.x, py); ctx.lineTo(px, py); ctx.lineTo(px, V.y);
        ctx.stroke();
        ctx.restore();
      }

      ctx.strokeStyle = C.ink; ctx.lineWidth = 1.1;
      ctx.strokeRect(V.x + 0.5, V.y + 0.5, V.w - 1, V.h - 1);

      // Bold scattering-vector q compass inside bottom-left corner of zoomed volume
      const qx = V.x + 14, qy = V.y + V.h - 34;
      drawArrow(ctx, qx, qy, qx + 22, qy + 22, { lw: 2.3, head: 9.5, color: C.ink });
      text(ctx, 'q', qx + 26, qy + 22, { size: 13, bold: true, color: C.ink, halo: C.well, haloW: 3.5 });

      // Numbered particles (tactile draggable beads + gentle beacon on #1 before first drag)
      for (let j = 0; j < N; j++) {
        const px = V.x + pts[j].nx * V.w, py = V.y + pts[j].ny * V.h;
        const active = (j === dragIdx || j === hoverIdx);
        const r = active ? PR + 1.5 : PR;
        if (!hasDragged && j === 0 && dragIdx < 0) {
          // Gentle pulsing ripple + steady outer ring inviting the reader to grab a bead
          const u = (animT * 0.55) % 1;
          const pulseR = PR + 3.5 + u * 12;
          ctx.save();
          ctx.strokeStyle = C.one;
          ctx.lineWidth = 2.0;
          ctx.globalAlpha = (1 - u) * 0.80;
          ctx.beginPath(); ctx.arc(px, py, pulseR, 0, 2 * Math.PI); ctx.stroke();
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 1.3;
          ctx.globalAlpha = 0.65;
          ctx.beginPath(); ctx.arc(px, py, PR + 5, 0, 2 * Math.PI); ctx.stroke();
          ctx.restore();
        }
        if (active) {
          ctx.strokeStyle = C.pColors[j]; ctx.lineWidth = 2.0; ctx.globalAlpha = 0.88;
          ctx.beginPath(); ctx.arc(px, py, r + 4.5, 0, 2 * Math.PI); ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = active ? 8 : 5;
        ctx.shadowOffsetY = 1.5;
        ctx.fillStyle = C.pColors[j];
        ctx.beginPath(); ctx.arc(px, py, r, 0, 2 * Math.PI); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = active ? C.ink : C.well; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(px, py, r, 0, 2 * Math.PI); ctx.stroke();
        text(ctx, String(j + 1), px, py + 0.5, {
          size: 11.5, bold: true, color: C.pInk, align: 'center', base: 'middle'
        });
      }

      // Live callout bubble tethered to Particle 1, bobbing gently alongside it until first drag
      if (!hasDragged && dragIdx < 0) {
        const p0x = V.x + pts[0].nx * V.w, p0y = V.y + pts[0].ny * V.h;
        const bw = 124, bh = 25, gap = PR + 12;
        const bobX = reduceMotion ? 0 : Math.sin(animT * 4.2) * 2.5;
        const bobY = reduceMotion ? 0 : Math.cos(animT * 2.8) * 1.5;
        const preferRight = p0x + gap + bw <= V.x + V.w - 6;
        const side = preferRight ? 'right' : 'left';
        let bx = side === 'right' ? p0x + gap + bobX : p0x - gap - bw - bobX;
        bx = Math.max(V.x + 6, Math.min(V.x + V.w - bw - 6, bx));
        let by = p0y - bh / 2 + bobY;
        by = Math.max(V.y + 6, Math.min(V.y + V.h - bh - 6, by));
        calloutRect = { x: bx - 8, y: by - 4, w: bw + 16, h: bh + 8 };

        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.42)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 2;
        drawCalloutPath(ctx, bx, by, bw, bh, 7, side, p0y);
        ctx.fillStyle = C.calloutBg;
        ctx.fill();
        ctx.restore();

        drawCalloutPath(ctx, bx, by, bw, bh, 7, side, p0y);
        ctx.strokeStyle = C.accentBorder;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        drawMoveGlyph(ctx, bx + 13, by + bh / 2, 5.2, C.one);
        text(ctx, 'grab & drag me', bx + 24, by + bh / 2 + 0.5, {
          size: 12, bold: true, color: C.calloutInk, base: 'middle'
        });
      } else {
        calloutRect = null;
      }

      // --- Panel 2: Phasor sum (3 unit arrows -> white resultant E) ---
      text(ctx, compact ? '2. Wave sum E' : '2. Waves add head-to-tail', P.x, P.y - 10, {
        bold: true, size: compact ? 12.5 : 13.5
      });
      ctx.fillStyle = C.well; ctx.fillRect(P.x, P.y, P.w, P.h);
      ctx.strokeStyle = C.faint; ctx.lineWidth = 1;
      ctx.strokeRect(P.x + 0.5, P.y + 0.5, P.w - 1, P.h - 1);

      const cx = P.x + P.w / 2, cy = P.y + P.h / 2;
      const sc = (P.w * 0.45) / N;

      ctx.strokeStyle = C.faint; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, sc * N, 0, 2 * Math.PI); ctx.stroke();
      ctx.setLineDash([3, 3]); ctx.strokeStyle = C.grid;
      ctx.beginPath(); ctx.arc(cx, cy, sc * Math.sqrt(N), 0, 2 * Math.PI); ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, 'rms', cx + sc * Math.sqrt(N) * 0.72 + 3, cy - sc * Math.sqrt(N) * 0.72 - 3, {
        size: 11, color: C.muted
      });

      ctx.fillStyle = C.muted;
      ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, 2 * Math.PI); ctx.fill();

      const segs = [];
      let ex = 0, ey = 0;
      for (let j = 0; j < N; j++) {
        const x1 = cx + sc * ex, y1 = cy + sc * ey;
        ex += Math.cos(pts[j].phi); ey -= Math.sin(pts[j].phi);
        const x2 = cx + sc * ex, y2 = cy + sc * ey;
        segs.push({ x1, y1, x2, y2, j });
        const active = (j === dragIdx || j === hoverIdx);
        drawArrow(ctx, x1, y1, x2, y2, {
          lw: active ? 3.2 : 2.5, head: 8.5, color: C.pColors[j]
        });
      }

      const tx = cx + sc * ex, ty = cy + sc * ey;
      const rlen = Math.hypot(tx - cx, ty - cy);
      if (rlen > 4) {
        drawArrow(ctx, cx, cy, tx, ty, { lw: 2.8, head: 10, color: C.ink });
      }

      for (const s of segs) {
        const mx = (s.x1 + s.x2) / 2, my = (s.y1 + s.y2) / 2;
        const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1) || 1;
        const nx = -(s.y2 - s.y1) / len, ny = (s.x2 - s.x1) / len;
        text(ctx, String(s.j + 1), mx + nx * 13, my + ny * 13 + 4, {
          size: 11.5, bold: true, color: C.pColors[s.j], align: 'center', halo: C.well, haloW: 4
        });
      }
      text(ctx, `|E| = ${Math.sqrt(E2now).toFixed(2)}`, P.x + 8, P.y + P.h - 8, {
        size: 12, color: C.ink
      });

      // --- Panel 3: Detector intensity |E|^2 (exact 0..9 scale) ---
      text(ctx, '3. Intensity |E|²', T.x, T.y - 10, { bold: true, size: compact ? 12.5 : 13.5 });
      const yOf = v => T.y + T.h - (Math.min(IMAX, Math.max(0, v)) / IMAX) * (T.h - 10);

      ctx.strokeStyle = C.faint; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(T.x, T.y + T.h); ctx.lineTo(T.x + T.w, T.y + T.h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(T.x, T.y); ctx.lineTo(T.x, T.y + T.h); ctx.stroke();

      const yMean = yOf(N);
      ctx.setLineDash([3, 3]); ctx.strokeStyle = C.grid;
      ctx.beginPath(); ctx.moveTo(T.x, yMean); ctx.lineTo(T.x + T.w, yMean); ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, 'mean', T.x - 6, yMean + 4, { size: 11, color: C.muted, align: 'right' });
      text(ctx, '0', T.x - 6, T.y + T.h + 4, { size: 11.5, color: C.muted, align: 'right' });
      text(ctx, '9', T.x - 6, yOf(IMAX) + 4, { size: 11.5, color: C.muted, align: 'right' });

      const n = Math.min(ik, HIST);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1.8;
      ctx.beginPath();
      let lastX = T.x + T.w, lastY = yOf(E2now);
      for (let m = 0; m < n; m++) {
        const val = E2hist[(ik - n + m) % HIST];
        const X = T.x + T.w * (m + HIST - n) / (HIST - 1);
        const Y = yOf(val);
        m ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
        if (m === n - 1) { lastX = X; lastY = Y; }
      }
      ctx.stroke();

      const dGlow = ctx.createRadialGradient(lastX, lastY, 1, lastX, lastY, 10);
      dGlow.addColorStop(0, `rgba(${C.glowRGB},${0.45 + 0.55 * g})`);
      dGlow.addColorStop(1, `rgba(${C.glowRGB},0)`);
      ctx.fillStyle = dGlow;
      ctx.beginPath(); ctx.arc(lastX, lastY, 10, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.beginPath(); ctx.arc(lastX, lastY, 3.6, 0, 2 * Math.PI); ctx.fill();

      text(ctx, `|E|² = ${E2now.toFixed(1)}`, T.x + 8, T.y + 15, { size: 12, color: C.muted });
      text(ctx, 'time →', T.x + T.w, T.y + T.h + 16, { size: 11.5, color: C.muted, align: 'right' });
    }

    function canvasPos(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function hitParticle(x, y) {
      let best = -1, bestD = 26;
      for (let j = 0; j < N; j++) {
        const px = V.x + pts[j].nx * V.w, py = V.y + pts[j].ny * V.h;
        const d = Math.hypot(x - px, y - py);
        if (d < bestD) { bestD = d; best = j; }
      }
      if (best < 0 && calloutRect &&
          x >= calloutRect.x && x <= calloutRect.x + calloutRect.w &&
          y >= calloutRect.y && y <= calloutRect.y + calloutRect.h) {
        return 0;
      }
      return best;
    }
    canvas.addEventListener('pointerdown', e => {
      const { x, y } = canvasPos(e);
      const hit = hitParticle(x, y);
      if (hit < 0) return;
      dragIdx = hit;
      hasDragged = true;
      wasPlayingBeforeDrag = playing;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      draw();
    });
    canvas.addEventListener('pointermove', e => {
      const { x, y } = canvasPos(e);
      if (dragIdx >= 0) {
        const mx = (PR + 3) / V.w, my = (PR + 3) / V.h;
        pts[dragIdx].nx = Math.max(mx, Math.min(1 - mx, (x - V.x) / V.w));
        pts[dragIdx].ny = Math.max(my, Math.min(1 - my, (y - V.y) / V.h));
        updatePhases(true);
        draw();
      } else {
        const h = hitParticle(x, y);
        if (h !== hoverIdx) {
          hoverIdx = h;
          canvas.style.cursor = h >= 0 ? 'grab' : 'default';
          if (!playing) draw();
        }
      }
    });
    function endDrag() {
      if (dragIdx < 0) return;
      dragIdx = -1;
      canvas.style.cursor = hoverIdx >= 0 ? 'grab' : 'default';
      if (wasPlayingBeforeDrag) kick();
      draw();
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('pointerleave', () => {
      if (dragIdx < 0 && hoverIdx >= 0) {
        hoverIdx = -1;
        canvas.style.cursor = 'default';
        if (!playing) draw();
      }
    });

    function loop(t) {
      acc += Math.min(0.25, (t - (last || t)) / 1000); last = t;
      let stepped = false;
      while (acc >= STEP) { step(); acc -= STEP; stepped = true; }
      if (stepped) draw();
      raf = playing && visible ? requestAnimationFrame(loop) : 0;
    }
    function kick() { if (playing && visible && !raf) { last = 0; acc = 0; raf = requestAnimationFrame(loop); } }
    function label() { setPlayBtn(playBtn, playing); }
    playBtn.onclick = () => { playing = !playing; label(); kick(); };
    brightBtn.onclick = () => snapPhases([0, 0, 0]);
    darkBtn.onclick = () => snapPhases([0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]);

    layout();
    for (let m = 0; m < HIST * EVERY; m++) step();
    draw(); label();
    whenVisible(box, v => { visible = v; kick(); });
    window.addEventListener('resize', () => { if (layout()) draw(); });
  }

  // ------------------------------------------------------------------------
  // Widget 2: flicker — Small vs. Large (4x radius -> 4x slower diffusion)
  // Stacked vials -> stacked intensity traces on a shared time axis ->
  // combined empirical + theoretical g1(tau) with interactive lag-tau caliper.
  // ------------------------------------------------------------------------
  function flicker(root) {
    const box = shell(root, 320);
    const canvas = el('canvas', {
      role: 'img',
      style: 'display:block',
      'aria-label': 'Animation comparing small particles and 4x larger particles. Left: two vials of diffusing particles. Middle: stacked intensity traces on a shared time axis showing fast vs. slow flicker. Right: field autocorrelation g1(tau) computed live from the simulation alongside exact exponential theory.'
    }, box);
    const bar = el('div', { class: 'dls-bar' }, box);
    const btn = el('button', { type: 'button' }, bar);
    makeHint(bar, ICON_SLIDE, 'Hover or drag on g₁(τ) to slide the lag window τ across both traces');

    const N = 20, K = 4, TAU_SMALL = 0.55;     // small tau = 0.55 s, large tau = 2.20 s (4x)
    const STEP = 1 / 60;
    const TRACE_EVERY = 3, HIST = 360;         // 18 s visible trace window
    const T_WIN = HIST * TRACE_EVERY * STEP;
    const I_MAX = 5.5;

    const TAU_MIN = 0.05, TAU_MAX = 16.0, NLAG = 26;
    const lagSteps = [], lagSec = [];
    for (let i = 0; i < NLAG; i++) {
      const t = TAU_MIN * Math.pow(TAU_MAX / TAU_MIN, i / (NLAG - 1));
      const s = Math.max(1, Math.round(t / STEP));
      if (!lagSteps.length || s !== lagSteps[lagSteps.length - 1]) {
        lagSteps.push(s);
        lagSec.push(s * STEP);
      }
    }
    const MAX_LAG = lagSteps[lagSteps.length - 1];
    const EBUF = MAX_LAG + 2;

    const vials = [
      { name: 'Small', sub: '1× radius', color: C.small, r: 1.7, slow: 1 },
      { name: 'Large', sub: '4× radius', color: C.large, r: 6.8, slow: 4 }
    ];
    const gauss = rng(23);
    let W = 0, H = 0, ctx, compact = false;
    let L = {};
    let nstep = 0, playing = !reduceMotion, visible = false, raf = 0, last = 0, acc = 0;
    let tauProbe = 1.0;
    let draggingTau = false;

    function initVials() {
      const k = 2 * Math.PI * K;
      const q2 = 2 * k * k;
      for (const v of vials) {
        v.D = 1 / (q2 * TAU_SMALL * v.slow);
        v.x = Float64Array.from({ length: N }, () => gauss.u());
        v.y = Float64Array.from({ length: N }, () => 0.1 + 0.8 * gauss.u());
        v.I = new Float32Array(HIST); v.ik = 0;
        v.ere = new Float32Array(EBUF); v.eim = new Float32Array(EBUF); v.ek = 0;
        v.gsum = new Float64Array(lagSteps.length);
        v.gcnt = new Float64Array(lagSteps.length);
        v.e2sum = 0; v.e2cnt = 0;
      }
    }

    function step() {
      nstep++;
      const k = 2 * Math.PI * K;
      const recTrace = nstep % TRACE_EVERY === 0;
      const recCorr = nstep % 2 === 0;
      const aspect = L.vw ? L.vh / L.vw : 0.68;
      for (const v of vials) {
        const s = Math.sqrt(2 * v.D * STEP);
        const ry = L.vh ? (v.r + 1) / L.vh : 0.06;
        let re = 0, im = 0;
        for (let j = 0; j < N; j++) {
          let x = (v.x[j] + s * gauss()) % 1;
          if (x < 0) x += 1;
          let y = v.y[j] + (s / aspect) * gauss();
          if (y < ry) y = 2 * ry - y; else if (y > 1 - ry) y = 2 * (1 - ry) - y;
          v.x[j] = x; v.y[j] = Math.max(ry, Math.min(1 - ry, y));
          const p = k * (x + (1 - y) * aspect);
          re += Math.cos(p); im += Math.sin(p);
        }
        const Inow = (re * re + im * im) / N;
        const pos = v.ek % EBUF;
        v.ere[pos] = re; v.eim[pos] = im;
        if (recCorr) {
          v.e2sum += re * re + im * im;
          v.e2cnt++;
          for (let m = 0; m < lagSteps.length; m++) {
            const lag = lagSteps[m];
            if (v.ek >= lag) {
              const p0 = (v.ek - lag) % EBUF;
              v.gsum[m] += v.ere[p0] * re + v.eim[p0] * im;
              v.gcnt[m]++;
            }
          }
        }
        v.ek++;
        if (recTrace) { v.I[v.ik % HIST] = Inow; v.ik++; }
      }
    }

    function layout() {
      const w = box.clientWidth - 32;
      if (w === W) return false;
      W = w;
      compact = W < 600;
      if (!compact) {
        const top = 28, rowGap = 36, rh = 114;
        const vw = Math.round(W * 0.21);
        const tx = vw + 32;
        const tw = Math.round(W * 0.35);
        const gx = tx + tw + 46;
        const gw = Math.max(160, W - gx - 8);
        L = {
          vw, vh: rh,
          vials: [
            { x: 0, y: top, w: vw, h: rh },
            { x: 0, y: top + rh + rowGap, w: vw, h: rh }
          ],
          traces: [
            { x: tx, y: top, w: tw, h: rh },
            { x: tx, y: top + rh + rowGap, w: tw, h: rh }
          ],
          g: { x: gx, y: top, w: gw, h: 2 * rh + rowGap }
        };
        H = top + 2 * rh + rowGap + 36;
      } else {
        const top = 26, rowGap = 32, rh = 90;
        const vw = Math.round(W * 0.34);
        const tx = vw + 26, tw = W - tx - 4;
        const gy = top + 2 * rh + rowGap + 50;
        const gh = 172;
        L = {
          vw, vh: rh,
          vials: [
            { x: 0, y: top, w: vw, h: rh },
            { x: 0, y: top + rh + rowGap, w: vw, h: rh }
          ],
          traces: [
            { x: tx, y: top, w: tw, h: rh },
            { x: tx, y: top + rh + rowGap, w: tw, h: rh }
          ],
          g: { x: 38, y: gy, w: W - 46, h: gh }
        };
        H = gy + gh + 38;
      }
      ctx = setupCanvas(canvas, W, H);
      return true;
    }

    function gxOf(tau) {
      const r = L.g;
      return r.x + r.w * (Math.log(tau) - Math.log(TAU_MIN)) / (Math.log(TAU_MAX) - Math.log(TAU_MIN));
    }
    function tauOfGx(x) {
      const r = L.g;
      const frac = Math.max(0, Math.min(1, (x - r.x) / r.w));
      return TAU_MIN * Math.pow(TAU_MAX / TAU_MIN, frac);
    }

    function draw() {
      ctx.fillStyle = C.card; ctx.fillRect(0, 0, W, H);
      const hSz = compact ? 12.5 : 13.5;

      // Column headers
      text(ctx, 'Detected intensity I(t)', L.traces[0].x, L.traces[0].y - 10, { bold: true, size: hSz });
      text(ctx, 'Autocorrelation g₁(τ)', L.g.x, L.g.y - 10, { bold: true, size: hSz });

      // Shared lag-tau comparison band across BOTH stacked traces
      const t0 = L.traces[0], t1 = L.traces[1];
      const tauPx = Math.min(t0.w * 0.82, (tauProbe / T_WIN) * t0.w);
      const bandRight = t0.x + t0.w - 18;
      const bandLeft = bandRight - tauPx;
      ctx.fillStyle = C.tauFill;
      ctx.fillRect(bandLeft, t0.y, tauPx, (t1.y + t1.h) - t0.y);
      ctx.strokeStyle = C.tauStroke; ctx.lineWidth = 1.1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(bandLeft, t0.y); ctx.lineTo(bandLeft, t1.y + t1.h);
      ctx.moveTo(bandRight, t0.y); ctx.lineTo(bandRight, t1.y + t1.h);
      ctx.stroke();
      ctx.setLineDash([]);

      // Bracket + pill label in the open gutter between the two traces
      const midY = (t0.y + t0.h + t1.y) / 2;
      ctx.strokeStyle = C.tauStroke; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(bandLeft, midY + 5); ctx.lineTo(bandRight, midY + 5); ctx.stroke();
      const tauLabel = tauProbe < 1 ? `τ = ${tauProbe.toFixed(2)} s` : `τ = ${tauProbe.toFixed(1)} s`;
      const lblX = Math.max(t0.x + 30, Math.min(t0.x + t0.w - 28, (bandLeft + bandRight) / 2));
      text(ctx, tauLabel, lblX, midY + 1, {
        size: 11.5, color: C.ink, align: 'center', halo: C.card, haloW: 5
      });

      // Rows: Small (0) and Large (1)
      vials.forEach((v, idx) => {
        const vr = L.vials[idx], tr = L.traces[idx];

        text(ctx, `${v.name} (${v.sub})`, vr.x, vr.y - 10, { bold: true, size: compact ? 12 : 12.5, color: v.color });

        // --- Vial ---
        ctx.fillStyle = C.well; ctx.fillRect(vr.x, vr.y, vr.w, vr.h);
        ctx.save();
        ctx.beginPath(); ctx.rect(vr.x + 1, vr.y + 1, vr.w - 2, vr.h - 2); ctx.clip();
        ctx.fillStyle = v.color;
        for (let j = 0; j < N; j++) {
          ctx.beginPath();
          ctx.arc(vr.x + v.x[j] * vr.w, vr.y + v.y[j] * vr.h, v.r, 0, 2 * Math.PI);
          ctx.fill();
        }
        ctx.restore();
        ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
        ctx.strokeRect(vr.x + 0.5, vr.y + 0.5, vr.w - 1, vr.h - 1);

        // --- Intensity trace ---
        const yOf = val => tr.y + tr.h - (Math.min(I_MAX, val) / I_MAX) * (tr.h - 6);
        ctx.strokeStyle = C.faint; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(tr.x, tr.y + tr.h); ctx.lineTo(tr.x + tr.w, tr.y + tr.h); ctx.stroke();

        const yMean = yOf(1);
        ctx.setLineDash([3, 3]); ctx.strokeStyle = C.grid;
        ctx.beginPath(); ctx.moveTo(tr.x, yMean); ctx.lineTo(tr.x + tr.w, yMean); ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, '⟨I⟩', tr.x - 5, yMean + 4, { size: 11, color: C.muted, align: 'right' });

        ctx.strokeStyle = v.color; ctx.lineWidth = 1.5;
        ctx.beginPath();
        const n = Math.min(v.ik, HIST);
        for (let m = 0; m < n; m++) {
          const val = v.I[(v.ik - n + m) % HIST];
          const X = tr.x + tr.w * (m + HIST - n) / (HIST - 1);
          const Y = yOf(val);
          m ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
        }
        ctx.stroke();
      });

      text(ctx, `time → (${T_WIN.toFixed(0)} s, shared scale)`, t1.x + t1.w, t1.y + t1.h + 18, {
        size: 11.5, color: C.muted, align: 'right'
      });

      // --- Panel 3: Combined g1(tau) ---
      const G = L.g;
      const gyOf = val => G.y + G.h - Math.max(-0.08, Math.min(1.05, val)) * (G.h - 8);

      ctx.strokeStyle = C.ink; ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(G.x, G.y); ctx.lineTo(G.x, G.y + G.h); ctx.lineTo(G.x + G.w, G.y + G.h);
      ctx.stroke();

      [0, 0.5, 1].forEach(val => {
        const y = gyOf(val);
        ctx.strokeStyle = C.faint; ctx.lineWidth = 0.8;
        if (val > 0) { ctx.beginPath(); ctx.moveTo(G.x, y); ctx.lineTo(G.x + G.w, y); ctx.stroke(); }
        text(ctx, val === 0.5 ? '0.5' : String(val), G.x - 7, y + 4, { size: 11.5, color: C.muted, align: 'right' });
      });

      [0.1, 1, 10].forEach(t => {
        const x = gxOf(t);
        ctx.strokeStyle = C.grid; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(x, G.y + G.h); ctx.lineTo(x, G.y + G.h + 5); ctx.stroke();
        text(ctx, t + ' s', x, G.y + G.h + 18, { size: 11.5, color: C.muted, align: 'center' });
      });
      text(ctx, 'delay τ (log scale)', G.x + G.w, G.y + G.h + 33, { size: 11.5, color: C.muted, align: 'right' });

      // Probe hairline at tauProbe
      const px = gxOf(tauProbe);
      ctx.strokeStyle = C.tauStroke; ctx.lineWidth = 1.1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(px, G.y); ctx.lineTo(px, G.y + G.h); ctx.stroke();
      ctx.setLineDash([]);

      vials.forEach(v => {
        const tauC = TAU_SMALL * v.slow;
        ctx.strokeStyle = v.color; ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let s = 0; s <= 90; s++) {
          const t = TAU_MIN * Math.pow(TAU_MAX / TAU_MIN, s / 90);
          const X = gxOf(t), Y = gyOf(Math.exp(-t / tauC));
          s ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
        }
        ctx.stroke();

        const norm = v.e2cnt > 0 ? v.e2sum / v.e2cnt : N;
        ctx.save();
        ctx.beginPath(); ctx.rect(G.x - 4, G.y - 6, G.w + 8, G.h + 9); ctx.clip();
        for (let m = 0; m < lagSteps.length; m++) {
          if (v.gcnt[m] < 10) continue;
          const gval = (v.gsum[m] / v.gcnt[m]) / norm;
          const X = gxOf(lagSec[m]), Y = gyOf(gval);
          ctx.fillStyle = v.color;
          ctx.strokeStyle = C.dotEdge; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(X, Y, 3.0, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
        }
        ctx.restore();

        const gAtProbe = Math.exp(-tauProbe / tauC);
        ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5;
        ctx.fillStyle = v.color;
        ctx.beginPath(); ctx.arc(px, gyOf(gAtProbe), 4.5, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
      });

      text(ctx, 'small', gxOf(0.40), gyOf(0.32), { bold: true, size: 12.5, color: C.small, align: 'right' });
      text(ctx, 'large', gxOf(3.4), gyOf(0.42), { bold: true, size: 12.5, color: C.large, align: 'left' });
      text(ctx, 'dots: live sim', G.x + G.w - 2, G.y + 16, { size: 11.5, color: C.muted, align: 'right' });
      text(ctx, 'lines: e^(−q²Dτ)', G.x + G.w - 2, G.y + 32, { size: 11.5, color: C.muted, align: 'right' });
    }

    function onPointer(e, isDown) {
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      const G = L.g;
      const inG = x >= G.x - 6 && x <= G.x + G.w + 6 && y >= G.y - 6 && y <= G.y + G.h + 12;
      if (isDown && inG) draggingTau = true;
      if (inG || draggingTau) {
        tauProbe = Math.max(0.08, Math.min(8.0, tauOfGx(x)));
        canvas.style.cursor = 'ew-resize';
        draw();
      } else {
        canvas.style.cursor = 'default';
      }
    }
    canvas.addEventListener('pointerdown', e => onPointer(e, true));
    canvas.addEventListener('pointermove', e => onPointer(e, false));
    window.addEventListener('pointerup', () => { draggingTau = false; });

    function loop(t) {
      acc += Math.min(0.25, (t - (last || t)) / 1000); last = t;
      let stepped = false;
      while (acc >= STEP) { step(); acc -= STEP; stepped = true; }
      if (stepped) draw();
      raf = playing && visible ? requestAnimationFrame(loop) : 0;
    }
    function kick() { if (playing && visible && !raf) { last = 0; acc = 0; raf = requestAnimationFrame(loop); } }
    function label() { setPlayBtn(btn, playing); }
    btn.onclick = () => { playing = !playing; label(); kick(); };

    layout();
    initVials();
    for (let m = 0; m < 14400; m++) step();
    draw(); label();
    whenVisible(box, v => { visible = v; kick(); });
    window.addEventListener('resize', () => { if (layout()) draw(); });
  }

  // ------------------------------------------------------------------------
  // Widget 3: fit one peak (2 dials) to two-peak data; a noise dial.
  // Same numbers as the post's figures: 90 deg, 633 nm, n = 1.33,
  // D = mu * 2.45e-12 m^2/s, delays 1e-7..1e-1 s; truth = 0.5 N(1, .16) + 0.5 N(2, .16).
  // ------------------------------------------------------------------------
  function fit(root) {
    const box = shell(root, 420);
    const canvas = el('canvas', { role: 'img', 'aria-label': 'Interactive plot: fit a single-peak size distribution to data generated from two peaks, and see the misfit relative to the noise.' }, box);
    const ctrls = el('div', { style: 'display:grid;grid-template-columns:auto 1fr auto;gap:4px 10px;align-items:center;margin-top:8px;font-size:13px' }, box);
    const verdict = el('div', { style: 'margin-top:8px;font-size:14px;min-height:1.4em' }, box);
    const btns = el('div', { class: 'dls-bar' }, box);

    const q = 4 * Math.PI * 1.33 / 633e-9 * Math.sin(Math.PI / 4);
    const rate1 = q * q * 2.45e-12;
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
    const BEST = [1.485, 0.478];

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
    function button(label, fn) { const b = el('button', { type: 'button', text: label }, btns); b.onclick = fn; return b; }
    button('Best possible one-peak fit', () => { st.m = BEST[0]; st.s = BEST[1]; render(); });
    const rev = button('Reveal what is in the vial', () => { st.reveal = !st.reveal; render(); });

    let W, H, ctx;
    function layout() { W = box.clientWidth - 32; H = W > 560 ? 300 : 490; ctx = setupCanvas(canvas, W, H); }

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

      frame(B, 'The measurement (90°)');
      const by = v => B.y + B.h - B.h * Math.max(-0.05, Math.min(1.08, v)) / 1.08;
      ctx.fillStyle = C.two;
      for (let i = 0; i < NT; i += 2) { ctx.beginPath(); ctx.arc(lx(B, tau[i]), by(obs[i]), 2.2, 0, 2 * Math.PI); ctx.fill(); }
      ctx.strokeStyle = C.one; ctx.lineWidth = 2.2; ctx.beginPath();
      for (let i = 0; i < NT; i++) { const X = lx(B, tau[i]), Y = by(modelG[i]); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.stroke();
      text(ctx, '1', B.x - 6, by(1) + 4, { size: 11, align: 'right' }); text(ctx, '0', B.x - 6, by(0) + 4, { size: 11, align: 'right' });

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

  const widgets = { interference, flicker, fit };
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
