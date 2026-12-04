/* =========================================================
   POP CULTURE – game engine (canvas)
   Fruit-Ninja-style slicing: emotion balloons are thrown up from the
   bottom of an office scene, and the player swipes to blast them.
   ========================================================= */
(function () {
  'use strict';
  const D = window.GAME_DATA;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const bg = document.createElement('canvas');
  const bgx = bg.getContext('2d');
  const reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  const DISPLAY_FONT = '"Lilita One", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
  const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  let MAX_ON_SCREEN = 16;
  let HIT = 1;            // hit-radius multiplier (more forgiving on touch screens)
  let SIDE = 0.12;        // how close to the screen edges balloons launch
  const COMBO_WINDOW = 0.3;
  const COMBO_CAP = 8;          // combo bonus stops growing after 8
  const MAX_BONUS_TIME = 15;    // Happy can add at most +15 s per level

  let W = 0, H = 0, DPR = 1, R = 36;

  // ---------- helpers ----------
  const rnd = (a, b) => a + Math.random() * (b - a);
  const irnd = (a, b) => Math.floor(rnd(a, b + 1));
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function seeded(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function shade(hex, amt) { // amt -1..1 (negative darkens)
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
    r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  function rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function segDist(ax, ay, bx, by, px, py) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = clamp(t, 0, 1);
    const x = ax + t * dx - px, y = ay + t * dy - py;
    return Math.sqrt(x * x + y * y);
  }
  function star(c, x, y, r) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r;
      c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    c.closePath();
  }

  // ---------- state ----------
  const G = {
    mode: 'attract', prevMode: null, level: 0, cfg: null, t: 0, timeLeft: 60, score: 0,
    balloons: [], particles: [], splats: [], texts: [], trail: [],
    spawnT: 0, attractT: 0, cd: 0, cdShown: -1, endT: 0,
    fx: { double: 0, slow: 0, frenzy: 0 }, shake: 0, flash: 0,
    combo: { n: 0, last: -9, x: 0, y: 0 }, stats: null, lastTick: -1, newBalloon: null
  };

  // ---------- resize + office background ----------
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    [canvas, bg].forEach(c => { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); });
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    bgx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const phone = W < 600 || H < 500;
    R = phone ? clamp(Math.min(W, H) * 0.085, 30, 44) : clamp(Math.min(W, H) * 0.06, 26, 46);
    MAX_ON_SCREEN = phone ? 11 : 16;
    HIT = phone ? 1.2 : 1;
    SIDE = W < 600 ? 0.16 : 0.12;
    drawBackground();
  }

  function drawBackground() {
    const c = bgx, rand = seeded(7);
    const floorY = H * 0.74;
    // wall
    let g = c.createLinearGradient(0, 0, 0, floorY);
    g.addColorStop(0, '#1a2744'); g.addColorStop(1, '#2b3f66');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(255,255,255,0.035)'; c.lineWidth = 2;
    const step = Math.max(60, W / 14);
    for (let x = step / 2; x < W; x += step) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, floorY); c.stroke(); }

    // window with dusk city skyline
    const ww = Math.min(W * 0.46, 640), wh = Math.min(H * 0.4, 330);
    const wx = (W - ww) / 2, wy = H * 0.07;
    c.save(); rr(c, wx, wy, ww, wh, 8); c.clip();
    g = c.createLinearGradient(0, wy, 0, wy + wh);
    g.addColorStop(0, '#1f1d47'); g.addColorStop(0.55, '#7b4b94'); g.addColorStop(1, '#ff9e6b');
    c.fillStyle = g; c.fillRect(wx, wy, ww, wh);
    c.fillStyle = 'rgba(255,214,140,0.9)';
    c.beginPath(); c.arc(wx + ww * 0.72, wy + wh * 0.8, wh * 0.13, 0, Math.PI * 2); c.fill();
    [['#55508a', 0.35, 0.45], ['#26254a', 0.2, 0.35]].forEach(([col, minH, varH], layer) => {
      let x = wx - 10;
      while (x < wx + ww) {
        const bw = ww * (0.06 + rand() * 0.08), bh = wh * (minH + rand() * varH);
        c.fillStyle = col; c.fillRect(x, wy + wh - bh, bw, bh);
        if (layer === 1) {
          for (let yy = wy + wh - bh + 8; yy < wy + wh - 6; yy += 10)
            for (let xx = x + 5; xx < x + bw - 5; xx += 9)
              if (rand() < 0.35) { c.fillStyle = 'rgba(255,220,120,' + (0.5 + rand() * 0.5) + ')'; c.fillRect(xx, yy, 4, 5); }
        }
        x += bw + 2;
      }
    });
    c.restore();
    c.lineWidth = 10; c.strokeStyle = '#d7dce6'; rr(c, wx, wy, ww, wh, 8); c.stroke();
    c.lineWidth = 6; c.beginPath(); c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh);
    c.moveTo(wx, wy + wh * 0.55); c.lineTo(wx + ww, wy + wh * 0.55); c.stroke();
    c.fillStyle = '#c3c9d6'; c.fillRect(wx - 16, wy + wh + 4, ww + 32, 10);

    // wall clock (left): hands at 4:55, almost home time
    const cr = Math.min(46, W * 0.045), cx = wx / 2, cy = wy + wh * 0.32;
    if (wx > cr * 2.6 && H >= 500) {
      c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, cr, 0, Math.PI * 2); c.fill();
      c.lineWidth = cr * 0.14; c.strokeStyle = '#ff4d6d'; c.stroke();
      c.strokeStyle = '#1a2744'; c.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        c.lineWidth = 2; c.beginPath();
        c.moveTo(cx + Math.cos(a) * cr * 0.72, cy + Math.sin(a) * cr * 0.72);
        c.lineTo(cx + Math.cos(a) * cr * 0.84, cy + Math.sin(a) * cr * 0.84); c.stroke();
      }
      const hand = (ang, len, w) => { c.lineWidth = w; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len); c.stroke(); };
      hand(-Math.PI / 2 + (4 + 55 / 60) * Math.PI / 6, cr * 0.45, 4);
      hand(-Math.PI / 2 + 55 * Math.PI / 30, cr * 0.68, 3);
      c.lineCap = 'butt';
    }

    // whiteboard (right) with sticky notes + growth chart
    const bx0 = wx + ww, bw2 = (W - bx0) * 0.66;
    if (bw2 > 90) {
      const bx = bx0 + (W - bx0 - bw2) / 2, by = wy + wh * 0.08, bh = Math.min(wh * 0.8, bw2 * 0.75);
      c.fillStyle = '#9aa3b5'; rr(c, bx - 6, by - 6, bw2 + 12, bh + 12, 6); c.fill();
      c.fillStyle = '#f4f6fb'; c.fillRect(bx, by, bw2, bh);
      c.strokeStyle = '#3a86ff'; c.lineWidth = 3; c.beginPath();
      c.moveTo(bx + bw2 * 0.1, by + bh * 0.8);
      [[0.3, 0.62], [0.45, 0.68], [0.62, 0.42], [0.85, 0.22]].forEach(([px, py]) => c.lineTo(bx + bw2 * px, by + bh * py));
      c.stroke();
      ['#ffd166', '#ff8fab', '#8ecae6', '#b9fbc0'].forEach((col, i) => {
        const s = Math.min(26, bw2 * 0.17);
        c.save(); c.translate(bx + bw2 * (0.15 + i * 0.2), by + bh * 0.18); c.rotate((rand() - 0.5) * 0.3);
        c.fillStyle = col; c.fillRect(-s / 2, -s / 2, s, s); c.restore();
      });
    }

    // floor
    g = c.createLinearGradient(0, floorY, 0, H);
    g.addColorStop(0, '#6b4a2f'); g.addColorStop(1, '#3f2a19');
    c.fillStyle = g; c.fillRect(0, floorY, W, H - floorY);
    c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = 1;
    for (let y = floorY + 14, row = 0; y < H; y += 16, row++) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
      for (let x = (row % 2) * 60; x < W; x += 120) { c.beginPath(); c.moveTo(x, y - 16); c.lineTo(x, y); c.stroke(); }
    }
    c.fillStyle = '#121b30'; c.fillRect(0, floorY - 6, W, 8);

    // desks in the corners keep the centre open for play
    const deskY = H * 0.8, deskH = Math.max(10, H * 0.022);
    const desk = (x0, x1, flip) => {
      c.fillStyle = '#8a5a35'; c.fillRect(x0, deskY, x1 - x0, deskH);
      c.fillStyle = '#5e3d23'; c.fillRect(x0, deskY + deskH, x1 - x0, 5);
      c.fillRect(x0 + 10, deskY + deskH, 8, H - deskY); c.fillRect(x1 - 18, deskY + deskH, 8, H - deskY);
      const mw = Math.min(150, (x1 - x0) * 0.5), mh = mw * 0.62;
      const mx = flip ? x1 - mw - (x1 - x0) * 0.15 : x0 + (x1 - x0) * 0.15, my = deskY - mh - 18;
      c.fillStyle = '#20232b'; rr(c, mx, my, mw, mh, 6); c.fill();
      g = c.createLinearGradient(mx, my, mx, my + mh);
      g.addColorStop(0, '#4cc9f0'); g.addColorStop(1, '#3a56d4');
      c.fillStyle = g; c.fillRect(mx + 5, my + 5, mw - 10, mh - 10);
      c.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < 4; i++) c.fillRect(mx + 12, my + 12 + i * (mh - 24) / 4, (mw - 24) * (0.4 + rand() * 0.6), 3);
      c.fillStyle = '#20232b'; c.fillRect(mx + mw / 2 - 5, my + mh, 10, 14); c.fillRect(mx + mw / 2 - 22, deskY - 4, 44, 4);
      const kx = flip ? mx - 30 : mx + mw + 14;
      c.fillStyle = '#f1f1f1'; c.fillRect(kx, deskY - 22, 16, 22);
      c.strokeStyle = '#f1f1f1'; c.lineWidth = 3; c.beginPath(); c.arc(kx + 18, deskY - 12, 5, -1.2, 1.2); c.stroke();
    };
    if (W > 420) { desk(-10, W * 0.3, false); desk(W * 0.7, W + 10, true); }
    else { desk(-10, W * 0.42, false); }

    // potted plant
    const px = W > 420 ? W * 0.66 : W * 0.85, py = floorY + (H - floorY) * 0.35, ps = Math.min(40, W * 0.04);
    c.fillStyle = '#2d6a4f';
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i - 4) * 0.32;
      c.beginPath(); c.ellipse(px + Math.cos(a) * ps * 1.1, py - ps * 0.9 + Math.sin(a) * ps * 1.2, ps * 0.32, ps * 0.7, a + Math.PI / 2, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = '#e76f51'; c.beginPath();
    c.moveTo(px - ps * 0.55, py - ps * 0.3); c.lineTo(px + ps * 0.55, py - ps * 0.3); c.lineTo(px + ps * 0.4, py + ps * 0.6); c.lineTo(px - ps * 0.4, py + ps * 0.6); c.fill();

    // warm ceiling-lamp glow + vignette
    g = c.createRadialGradient(W / 2, 0, 10, W / 2, 0, Math.max(W, H) * 0.7);
    g.addColorStop(0, 'rgba(255,220,160,0.14)'); g.addColorStop(1, 'rgba(255,220,160,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.5)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }

  // ---------- balloon sprites (pre-rendered for speed) ----------
  const spriteCache = new Map();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => spriteCache.clear());

  function getSprite(b) {
    const r = Math.round(b.r), key = b.kind + b.def.id + '|' + r + '|' + DPR;
    let s = spriteCache.get(key);
    if (s) return s;
    const fontPx = Math.max(11, Math.round(r * 0.3));
    const labelFont = '900 ' + fontPx + 'px Nunito, system-ui, sans-serif';
    const tmp = document.createElement('canvas').getContext('2d');
    tmp.font = labelFont;
    const label = b.def.label.toUpperCase();
    const lw = tmp.measureText(label).width + fontPx * 1.2;
    const pad = r * 0.55;
    const w = Math.ceil(Math.max(r * 2 + pad * 2, lw + 8));
    const ax = w / 2, ay = pad + r * 1.25;
    const labelY = r * 1.32 + fontPx * 0.7;
    const h = Math.ceil(ay + labelY + fontPx * 0.9 + 4);
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(w * DPR); cv.height = Math.ceil(h * DPR);
    const x = cv.getContext('2d');
    x.scale(DPR, DPR); x.translate(ax, ay);

    if (b.kind === 'haz') drawBombBody(x, r, b.def); else drawBalloonBody(x, r, b.def, b.kind === 'pos');

    // name label pill: the emotion is readable without relying on colour
    x.font = labelFont; x.textAlign = 'center'; x.textBaseline = 'middle';
    const ph = fontPx * 1.5;
    x.fillStyle = b.kind === 'haz' ? '#d90429' : b.kind === 'pos' ? 'rgba(255,255,255,0.95)' : 'rgba(10,15,30,0.78)';
    rr(x, -lw / 2, labelY - ph / 2, lw, ph, ph / 2); x.fill();
    x.fillStyle = b.kind === 'pos' ? '#14213d' : '#fff';
    x.fillText(label, 0, labelY + 1);

    s = { cv, w, h, ax, ay };
    spriteCache.set(key, s);
    return s;
  }

  function drawBalloonBody(x, r, def, positive) {
    const rx = r * 0.92, ry = r * 1.08;
    if (positive) {
      x.save(); x.shadowColor = def.color; x.shadowBlur = r * 0.7;
      x.fillStyle = def.color; x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); x.fill(); x.restore();
    }
    const g = x.createRadialGradient(-rx * 0.35, -ry * 0.45, r * 0.08, 0, 0, r * 1.2);
    g.addColorStop(0, shade(def.color, 0.55)); g.addColorStop(0.45, def.color); g.addColorStop(1, shade(def.color, -0.38));
    x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = shade(def.color, -0.25); x.beginPath();
    x.moveTo(-r * 0.13, ry + r * 0.14); x.lineTo(r * 0.13, ry + r * 0.14); x.lineTo(0, ry - r * 0.05); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.55)'; x.beginPath();
    x.ellipse(-rx * 0.42, -ry * 0.48, rx * 0.15, ry * 0.25, -0.5, 0, Math.PI * 2); x.fill();
    x.font = Math.round(r * 0.88) + 'px ' + EMOJI_FONT; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(def.face, 0, r * 0.06);
    if (positive) { // a star badge gives a second cue besides colour
      x.fillStyle = '#fff'; x.strokeStyle = '#14213d'; x.lineWidth = 2;
      star(x, rx * 0.78, -ry * 0.72, r * 0.3); x.fill(); x.stroke();
    }
  }

  function drawBombBody(x, r, def) {
    x.save(); x.shadowColor = '#ff2d2d'; x.shadowBlur = r * 0.6;
    const g = x.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#5d5d6b'); g.addColorStop(1, '#0d0d14');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.fill(); x.restore();
    x.strokeStyle = '#ff3b3b'; x.lineWidth = r * 0.09; x.setLineDash([r * 0.25, r * 0.18]);
    x.beginPath(); x.arc(0, 0, r * 0.88, 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#7a7a86'; x.fillRect(-r * 0.2, -r * 1.14, r * 0.4, r * 0.24);
    x.font = Math.round(r * 0.9) + 'px ' + EMOJI_FONT; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(def.face, 0, r * 0.06);
  }

  // ---------- spawning ----------
  function negPool(i) { return D.NEGATIVE.slice(0, Math.min(D.NEGATIVE.length, 4 + i)); }
  function hazPool(i) { return i < 2 ? D.HAZARDS.slice(0, 1) : D.HAZARDS; }

  function launch(kind, def, delay, speed) {
    const g = H * 0.52 * speed * speed;
    const x = W * rnd(SIDE, 1 - SIDE);
    const startY = H + R * 1.8;
    const apex = H * rnd(H > W ? 0.16 : 0.12, 0.45); // keep clear of the HUD in portrait
    const vy = -Math.sqrt(2 * g * (startY - apex));
    const air = 2 * -vy / g;
    const vx = (W * rnd(SIDE - 0.02, 1.02 - SIDE) - x) / air;
    G.balloons.push({
      kind, def, x, y: startY, vx, vy, g,
      r: kind === 'haz' ? R * 0.9 : R * rnd(0.92, 1.08),
      rot: 0, sway: Math.random() * 6.28, delay: delay || 0
    });
  }

  function spawnWave() {
    const c = G.cfg, frenzy = G.fx.frenzy > 0;
    let n = irnd(c.wave[0], c.wave[1]) + (frenzy ? 2 : 0);
    let hazardUsed = false;
    for (let i = 0; i < n; i++) {
      if (G.balloons.length >= MAX_ON_SCREEN) break;
      const r = Math.random();
      const hazOk = !frenzy && !hazardUsed && G.t > 3; // no unfair hazards in the first seconds
      if (hazOk && r < c.hazard) { hazardUsed = true; launch('haz', pick(hazPool(G.level)), i * 0.12, c.speed); }
      else if (r < c.hazard + c.positive * (frenzy ? 0.3 : 1)) launch('pos', pick(D.POSITIVE), i * 0.12, c.speed);
      else launch('neg', pick(negPool(G.level)), i * 0.12, c.speed);
    }
  }

  // ---------- effects ----------
  function addText(x, y, text, color, size, life) {
    G.texts.push({ x: clamp(x, 90, W - 90), y: clamp(y, 60, H - 40), text, color, size: size || 28, life: life || 0.9, max: life || 0.9 });
  }
  function addSplat(x, y, color) {
    const blobs = [{ dx: 0, dy: 0, r: R * 0.55 }];
    const n = irnd(6, 10);
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.28), d = R * rnd(0.3, 1.1);
      blobs.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d, r: R * rnd(0.08, 0.3) });
    }
    G.splats.push({ x, y, color, blobs, life: 2.2, max: 2.2 });
    if (G.splats.length > 24) G.splats.shift();
  }
  function burst(x, y, color, count, dark) {
    const n = reduceMotion ? Math.ceil(count / 2) : count;
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.28), sp = rnd(120, 420);
      G.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 140, rot: rnd(0, 6.28), vr: rnd(-10, 10),
        w: rnd(4, 10), h: rnd(3, 7), color: dark ? (i % 2 ? '#222' : '#555') : (i % 4 === 0 ? '#ffffff' : color),
        life: rnd(0.7, 1.4), max: 1.4
      });
    }
    if (G.particles.length > 450) G.particles.splice(0, G.particles.length - 450);
  }
  function addScore(n) { const v = n * (G.fx.double > 0 ? 2 : 1); G.score += v; return v; }

  function finalizeCombo() {
    const c = G.combo;
    if (c.n >= 3) {
      const bonus = addScore(Math.min(c.n, COMBO_CAP) * 10);
      addText(c.x, c.y - 46, c.n + ' BALLOON COMBO!', '#ffd60a', 32, 1.2);
      addText(c.x, c.y - 8, '+' + bonus, '#ffffff', 26, 1.2);
      Sound.combo(c.n);
    }
    if (G.stats && c.n > G.stats.bestCombo) G.stats.bestCombo = c.n;
    c.n = 0;
  }

  function popNeg(b, viaZen) {
    const v = addScore(b.def.pts);
    G.stats.popped++;
    burst(b.x, b.y, b.def.color, 22);
    addSplat(b.x, b.y, b.def.color);
    addText(b.x, b.y - 10, '+' + v, '#fff', 28, 0.8);
    if (Math.random() < 0.25) addText(b.x, b.y + 24, b.def.label + ' released!', b.def.color, 18, 0.9);
    if (!viaZen) {
      if (G.t - G.combo.last < COMBO_WINDOW) G.combo.n++;
      else { finalizeCombo(); G.combo.n = 1; }
      G.combo.last = G.t; G.combo.x = b.x; G.combo.y = b.y;
      Sound.pop(G.combo.n); // pitch climbs as the combo grows
    } else Sound.pop(1 + Math.floor(Math.random() * 6));
  }

  function popPos(b) {
    G.stats.powerups++;
    burst(b.x, b.y, b.def.color, 28);
    let txt = '';
    switch (b.def.power) {
      case 'time':
        if (G.bonusTime < MAX_BONUS_TIME) { G.timeLeft += 3; G.bonusTime += 3; txt = '+3 SEC'; }
        else txt = '+' + addScore(25);
        break;
      case 'double': G.fx.double = 6; txt = '2× POINTS'; break;
      case 'slow': G.fx.slow = 4; txt = 'SLOW-MO'; break;
      case 'bonus': txt = '+' + addScore(50); break;
      case 'frenzy':
        if (G.fx.frenzy > 0) { txt = '+' + addScore(25); break; } // no frenzy chains
        G.fx.frenzy = 3.5; txt = 'TEAM FRENZY!'; break;
      case 'zen': {
        txt = 'ZEN BLAST!';
        const targets = G.balloons.filter(o => o !== b && o.kind === 'neg' && o.delay <= 0 && o.y < H);
        targets.forEach(o => { popNeg(o, true); G.balloons.splice(G.balloons.indexOf(o), 1); });
        G.flash = 0.25; G.flashColor = '#7dd3fc';
        break;
      }
    }
    addText(b.x, b.y - 40, txt, b.def.color, 34, 1.1);
    addText(b.x, b.y - 6, b.def.label + '!', '#fff', 20, 1.1);
    Sound.power();
  }

  function hitHazard(b) {
    G.stats.hazards++;
    let txt;
    if (b.def.effect === 'time') { G.timeLeft = Math.max(0.5, G.timeLeft - 5); txt = '-5 SEC'; }
    else { G.score = Math.max(0, G.score - 100); txt = '-100'; }
    G.combo.n = 0;
    G.fx.double = 0; G.fx.frenzy = 0; // a hazard cancels your boosts
    G.shake = reduceMotion ? 0 : 0.45;
    G.flash = 0.5; G.flashColor = '#ff2d2d';
    burst(b.x, b.y, '#333', 30, true);
    addText(b.x, b.y - 30, txt, '#ff4d4d', 40, 1.2);
    addText(b.x, b.y + 10, b.def.label.toUpperCase() + '!', '#fff', 22, 1.2);
    Sound.hazard();
    try { if (navigator.vibrate) navigator.vibrate([60, 40, 90]); } catch (_) { /* not supported */ }
  }

  function sliceSegment(a, p) {
    if (G.mode !== 'play') return;
    for (let i = G.balloons.length - 1; i >= 0; i--) {
      const b = G.balloons[i];
      if (!b || b.delay > 0) continue;
      if (segDist(a.x, a.y, p.x, p.y, b.x, b.y) < b.r * 0.98 * HIT) {
        G.balloons.splice(i, 1);
        if (b.kind === 'neg') popNeg(b, false);
        else if (b.kind === 'pos') popPos(b);
        else hitHazard(b);
      }
    }
  }

  // ---------- input (mouse + touch + pen) ----------
  let down = false, last = null, lastSwoosh = 0;
  function pt(e) { return { x: e.clientX, y: e.clientY, t: performance.now() / 1000 }; }
  canvas.addEventListener('pointerdown', e => {
    Sound.unlock();
    if (G.mode !== 'play') return;
    down = true; last = pt(e);
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    G.trail.length = 0; G.trail.push(last);
    sliceSegment(last, last); // tapping works too, for accessibility
  });
  canvas.addEventListener('pointermove', e => {
    if (!down || G.mode !== 'play') return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    evs.forEach(ev => {
      const p = pt(ev);
      G.trail.push(p);
      sliceSegment(last, p);
      const d = Math.hypot(p.x - last.x, p.y - last.y);
      if (d > 30 && p.t - lastSwoosh > 0.18) { lastSwoosh = p.t; Sound.swoosh(); }
      last = p;
    });
  });
  const up = () => { down = false; last = null; };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  // ---------- update ----------
  function update(dt) {
    if (G.mode === 'paused') return;
    const now = performance.now() / 1000;
    G.trail = G.trail.filter(p => now - p.t < 0.14);
    G.t += dt;

    if (G.mode === 'countdown') {
      G.cd -= dt;
      const shown = G.cd > 2.2 ? 3 : G.cd > 1.2 ? 2 : G.cd > 0.2 ? 1 : 0;
      if (shown !== G.cdShown) {
        G.cdShown = shown;
        if (shown > 0) Sound.count();
        else { Sound.go(); Sound.musicStart(); addText(W / 2, H * 0.45, 'GO!', '#ffd60a', Math.min(96, W * 0.16), 0.8); G.mode = 'play'; G.t = 0; }
      }
    }

    let pdt = dt;
    if (G.mode === 'play') {
      pdt = dt * (G.fx.slow > 0 ? 0.45 : 1);
      for (const k in G.fx) if (G.fx[k] > 0) G.fx[k] = Math.max(0, G.fx[k] - dt);
      G.timeLeft -= dt;
      const sec = Math.ceil(G.timeLeft);
      if (G.timeLeft <= 5 && G.timeLeft > 0 && sec !== G.lastTick) { G.lastTick = sec; Sound.tick(); }
      Sound.musicIntense(G.timeLeft <= 10);
      G.spawnT -= pdt;
      if (G.spawnT <= 0) {
        spawnWave();
        const total = (window.POP_CONFIG && POP_CONFIG.LEVEL_SECONDS) || 60;
        const progress = clamp(G.t / total, 0, 1);
        G.spawnT = G.cfg.interval * (1 - 0.3 * progress) * rnd(0.75, 1.25) * (G.fx.frenzy > 0 ? 0.35 : 1);
      }
      if (G.combo.n > 0 && G.t - G.combo.last > COMBO_WINDOW) finalizeCombo();
      if (G.timeLeft <= 0) { G.timeLeft = 0; endLevel(); }
    } else if (G.mode === 'attract') {
      G.attractT -= dt;
      if (G.attractT <= 0 && G.balloons.length < 8 && H > 0) {
        G.attractT = rnd(0.7, 1.3);
        Math.random() < 0.3 ? launch('pos', pick(D.POSITIVE), 0, 0.7) : launch('neg', pick(D.NEGATIVE), 0, 0.7);
      }
    } else if (G.mode === 'ending') {
      G.endT -= dt;
      if (G.endT <= 0) { G.mode = 'attract'; if (Game.onEnd) Game.onEnd(result()); }
    }

    for (let i = G.balloons.length - 1; i >= 0; i--) {
      const b = G.balloons[i];
      if (b.delay > 0) { b.delay -= pdt; continue; }
      b.vy += b.g * pdt; b.x += b.vx * pdt; b.y += b.vy * pdt;
      b.rot = Math.sin(G.t * 2.2 + b.sway) * 0.14;
      if (b.vy > 0 && b.y - b.r * 1.3 > H + 10) {
        if (b.kind === 'neg' && G.mode === 'play') G.stats.missed++;
        G.balloons.splice(i, 1);
      }
    }
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const p = G.particles[i];
      p.life -= dt; if (p.life <= 0) { G.particles.splice(i, 1); continue; }
      p.vy += 700 * pdt; p.vx *= 0.99; p.x += p.vx * pdt; p.y += p.vy * pdt; p.rot += p.vr * pdt;
    }
    for (let i = G.splats.length - 1; i >= 0; i--) { G.splats[i].life -= dt; if (G.splats[i].life <= 0) G.splats.splice(i, 1); }
    for (let i = G.texts.length - 1; i >= 0; i--) { const t = G.texts[i]; t.life -= dt; t.y -= 40 * dt; if (t.life <= 0) G.texts.splice(i, 1); }
    G.shake = Math.max(0, G.shake - dt);
    G.flash = Math.max(0, G.flash - dt * 1.6);

    if (Game.onHud && (G.mode === 'play' || G.mode === 'countdown' || G.mode === 'ending')) Game.onHud(hudState());
  }

  function hudState() {
    const fx = [];
    if (G.fx.double > 0) fx.push({ label: '2× POINTS', t: G.fx.double, color: '#f59e0b' });
    if (G.fx.slow > 0) fx.push({ label: 'SLOW-MO', t: G.fx.slow, color: '#ff4fa3' });
    if (G.fx.frenzy > 0) fx.push({ label: 'FRENZY', t: G.fx.frenzy, color: '#38bdf8' });
    return { score: G.score, time: G.timeLeft, goal: G.cfg.goal, level: G.level, name: G.cfg.name, fx };
  }

  function endLevel() {
    finalizeCombo();
    G.mode = 'ending'; G.endT = 1.5; G.trail.length = 0; down = false;
    G.fx = { double: 0, slow: 0, frenzy: 0 };
    addText(W / 2, H * 0.42, "TIME'S UP!", '#ffffff', Math.min(76, W * 0.13), 1.5);
    Sound.musicStop();
    Sound.whistle();
  }

  function result() {
    const s = G.stats, goal = G.cfg.goal;
    const stars = G.score >= goal * 2 ? 3 : G.score >= goal * 1.5 ? 2 : G.score >= goal ? 1 : 0;
    const shots = s.popped + s.missed;
    const accuracy = shots ? Math.round(100 * s.popped / shots) : 0;
    // achievement badges: something to brag about
    const badges = [];
    if (stars === 3) badges.push({ icon: '🌟', name: 'Perfect Shift', desc: '3 stars' });
    if (s.bestCombo >= 6) badges.push({ icon: '🔥', name: 'Combo King', desc: s.bestCombo + '-balloon combo' });
    if (accuracy >= 90 && s.popped >= 15) badges.push({ icon: '🎯', name: 'Sharpshooter', desc: accuracy + '% accuracy' });
    if (s.hazards === 0 && G.score >= goal) badges.push({ icon: '🧘', name: 'Zen Master', desc: 'no hazards hit' });
    if (s.popped >= 100) badges.push({ icon: '💥', name: 'Stress Buster', desc: s.popped + ' balloons popped' });
    if (s.powerups >= 8) badges.push({ icon: '✨', name: 'Good Vibes Only', desc: s.powerups + ' power-ups' });
    return {
      badges,
      level: G.level, score: G.score, goal, passed: G.score >= goal, stars,
      popped: s.popped, missed: s.missed, accuracy,
      bestCombo: s.bestCombo, powerups: s.powerups, hazards: s.hazards
    };
  }

  // ---------- render ----------
  function render() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.drawImage(bg, 0, 0, W, H);
    ctx.save();
    if (G.shake > 0) { const s = G.shake * 16; ctx.translate(rnd(-s, s), rnd(-s, s)); }

    for (const s of G.splats) {
      ctx.globalAlpha = (s.life / s.max) * 0.5; ctx.fillStyle = s.color;
      for (const b of s.blobs) { ctx.beginPath(); ctx.arc(s.x + b.dx, s.y + b.dy, b.r, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;

    for (const b of G.balloons) {
      if (b.delay > 0) continue;
      if (b.kind !== 'haz') {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5;
        const sy = b.y + b.r * 1.2;
        ctx.beginPath(); ctx.moveTo(b.x, sy);
        ctx.quadraticCurveTo(b.x + Math.sin(G.t * 3 + b.sway) * 8, sy + b.r * 0.8, b.x + Math.sin(G.t * 2 + b.sway) * 5, sy + b.r * 1.6);
        ctx.stroke();
      }
      const s = getSprite(b);
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot);
      ctx.drawImage(s.cv, -s.ax, -s.ay, s.w, s.h);
      if (b.kind === 'haz') { // burning fuse
        ctx.strokeStyle = '#c9a66b'; ctx.lineWidth = 3; ctx.beginPath();
        ctx.moveTo(0, -b.r * 1.14); ctx.quadraticCurveTo(b.r * 0.1, -b.r * 1.45, b.r * 0.38, -b.r * 1.5); ctx.stroke();
        const f = 4 + Math.random() * 5;
        ctx.fillStyle = Math.random() < 0.5 ? '#ffd60a' : '#ff7b00';
        ctx.beginPath(); ctx.arc(b.r * 0.38, -b.r * 1.5, f, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    for (const p of G.particles) {
      ctx.globalAlpha = clamp(p.life / 0.5, 0, 1);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // blade trail
    const pts = G.trail, now = performance.now() / 1000;
    if (pts.length > 1) {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          const w = (1 - (now - b.t) / 0.14) * (pass ? 6 : 18) * (0.3 + 0.7 * i / pts.length);
          if (w <= 0.3) continue;
          ctx.strokeStyle = pass ? 'rgba(255,255,255,0.95)' : 'rgba(110,231,255,0.35)';
          ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
    }

    // floating texts
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (const t of G.texts) {
      const age = t.max - t.life, sc = age < 0.12 ? 0.5 + age / 0.12 * 0.6 : 1;
      ctx.globalAlpha = clamp(t.life / 0.3, 0, 1);
      ctx.font = Math.round(t.size * sc) + 'px ' + DISPLAY_FONT;
      ctx.lineWidth = t.size * 0.16; ctx.strokeStyle = 'rgba(15,18,38,0.9)';
      ctx.strokeText(t.text, t.x, t.y); ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;

    if (G.mode === 'countdown' || (G.mode === 'paused' && G.prevMode === 'countdown')) drawCountdown();
    if (G.fx.slow > 0) { ctx.fillStyle = 'rgba(255,79,163,0.08)'; ctx.fillRect(0, 0, W, H); }
    if ((G.mode === 'play') && G.timeLeft <= 5) {
      const a = 0.18 + 0.12 * Math.sin(G.t * 10);
      const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.7);
      g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, 'rgba(255,0,0,' + a + ')');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    if (G.flash > 0) { ctx.globalAlpha = G.flash * 0.5; ctx.fillStyle = G.flashColor || '#f00'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  }

  function drawCountdown() {
    ctx.fillStyle = 'rgba(10,15,30,0.45)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const line = (txt, y, size, color) => {
      ctx.font = size + 'px ' + DISPLAY_FONT; ctx.lineWidth = size * 0.15; ctx.strokeStyle = 'rgba(15,18,38,0.95)';
      ctx.strokeText(txt, W / 2, y); ctx.fillStyle = color; ctx.fillText(txt, W / 2, y);
    };
    const base = Math.min(W, H);
    line('LEVEL ' + (G.level + 1), H * 0.24, Math.round(base * 0.06), '#ffd60a');
    line(G.cfg.name.toUpperCase(), H * 0.31, Math.round(base * 0.07), '#ffffff');
    const n = Math.max(1, G.cdShown), frac = (G.cd - 0.2) % 1, sc = 1 + Math.max(0, frac) * 0.4;
    line(String(n), H * 0.5, Math.round(base * 0.22 * sc), '#ff4d6d');
    line('GOAL: ' + G.cfg.goal + ' PTS', H * 0.66, Math.round(base * 0.045), '#ffffff');
    if (G.newBalloon) line('NEW BALLOON: ' + G.newBalloon.face + ' ' + G.newBalloon.label.toUpperCase(), H * 0.73, Math.round(base * 0.038), G.newBalloon.color);
  }

  // ---------- loop ----------
  let lastNow = performance.now();
  function frame(now) {
    let dt = (now - lastNow) / 1000; lastNow = now;
    dt = clamp(dt, 0, 0.05);
    update(dt); render();
    requestAnimationFrame(frame);
  }

  // ---------- public API ----------
  const Game = window.Game = {
    onEnd: null, onHud: null, onAutoPause: null,
    get mode() { return G.mode; },
    get level() { return G.level; },
    start(i) {
      G.level = clamp(i, 0, D.LEVELS.length - 1); G.cfg = D.LEVELS[G.level];
      G.mode = 'countdown'; G.cd = 3.2; G.cdShown = -1; G.t = 0;
      G.timeLeft = (window.POP_CONFIG && POP_CONFIG.LEVEL_SECONDS) || 60; G.score = 0;
      G.balloons.length = 0; G.texts.length = 0; G.trail.length = 0; G.splats.length = 0; G.particles.length = 0;
      G.fx = { double: 0, slow: 0, frenzy: 0 }; G.combo = { n: 0, last: -9, x: 0, y: 0 };
      G.spawnT = 0.3; G.lastTick = -1; G.bonusTime = 0; G.shake = 0; G.flash = 0;
      G.stats = { popped: 0, missed: 0, bestCombo: 0, powerups: 0, hazards: 0 };
      const pool = negPool(G.level);
      G.newBalloon = G.level > 0 && pool.length > negPool(G.level - 1).length ? pool[pool.length - 1] : null;
      if (Game.onHud) Game.onHud(hudState());
    },
    pause() { if (G.mode === 'play' || G.mode === 'countdown') { G.prevMode = G.mode; G.mode = 'paused'; down = false; G.trail.length = 0; Sound.musicStop(); return true; } return false; },
    resume() { if (G.mode === 'paused') { G.mode = G.prevMode; lastNow = performance.now(); if (G.mode === 'play') Sound.musicStart(); } },
    restart() { Game.start(G.level); },
    toMenu() { Sound.musicStop(); G.mode = 'attract'; G.balloons.length = 0; G.texts.length = 0; G.fx = { double: 0, slow: 0, frenzy: 0 }; }
  };

  // Auto-pause when the tab is hidden, e.g. when someone switches to Teams or Outlook.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && Game.pause() && Game.onAutoPause) Game.onAutoPause();
  });
  let rzT;
  const onResize = () => { clearTimeout(rzT); rzT = setTimeout(resize, 120); };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
  resize();
  requestAnimationFrame(frame);
})();
