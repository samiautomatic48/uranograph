/* The page side of "Hold it at critical" (/play/reactor/). The sums are in reactor-core.js.
   One picture on one canvas: the core seen through a round window, and power drawn around it on a paper disc that
   turns once a minute under a pen fixed at the top (the page calls it "the small circle"). Up is more power for both. */
(function () {
  'use strict';
  const K = window.ReactorCore, $ = (id) => document.getElementById(id), root = $('rx'); if (!K || !root) return;
  const TAU = Math.PI * 2, UP = -Math.PI / 2, LEN = K.LEN, RAY = 0.25, URL_ = 'https://uranograph.com/play/reactor/';
  const cv = $('rx-c'), cx2 = cv.getContext('2d'), wh = $('rx-w'), wx = wh.getContext('2d'), grab = $('rx-grab'), knob = $('rx-knob'), range = $('rx-range');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mixN = (a, b, t) => a + (b - a) * t, ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const store = { get(k) { try { return +localStorage.getItem('u.reactor.' + k) || 0; } catch (e) { return 0; } }, set(k, v) { try { localStorage.setItem('u.reactor.' + k, v); } catch (e) { /* private window */ } } };

  /* ---------- colors: the plate's own tokens, read once per theme ---------- */
  let C = {}; const FONT = {};
  function colors() {
    const cs = getComputedStyle(root), v = (n) => cs.getPropertyValue(n).trim(), hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const mix = (a, b, t) => { const p = hex(a), q = hex(b); return 'rgb(' + p.map((x, i) => Math.round(x + (q[i] - x) * t)).join(',') + ')'; };
    C = { bg: v('--plate'), bg2: v('--plate-2'), ink: v('--plate-ink'), ink2: v('--plate-ink-2'), ink3: v('--plate-ink-3'), rule: v('--plate-rule'), blue: v('--glow-demand'), amber: v('--glow-supply') };
    C.water = Array.from({ length: 17 }, (_, i) => mix(C.bg, C.blue, 0.05 + 0.02 * i)); C.dash = Array.from({ length: 17 }, (_, i) => mix(C.bg, C.blue, 0.16 + 0.035 * i));
    C.fuel = Array.from({ length: 17 }, (_, i) => mix(C.bg2, C.ink, Math.min(0.7, 0.03 + 0.036 * i))); C.edge = mix(C.bg2, C.ink, 0.36); C.band = mix(C.bg, C.ink, 0.2); C.old = Array.from({ length: 9 }, (_, i) => mix(C.bg, C.blue, 0.16 + 0.105 * i));
    C.dim = mix(C.bg, C.ink, 0.34); C.rod = C.ink; C.rodEdge = mix(C.bg, C.ink, 0.55);
    FONT.mono = v('--f-mono') || 'monospace'; FONT.show = v('--f-display') || 'monospace'; FONT.sans = v('--f-sans') || 'sans-serif';
  }

  /* ---------- state ---------- */
  let sim, mode = 'free', phase = 'on', paused = false, seen = true, touched = false;   // phase, in a run: ready, count, on, done
  let rays = [], cur = null, clock = 0, course = null, score = null, number = 0, count = 0, view = 0, viewTo = 0, shrink = 1, bandIn = 0, zView = K.HOME, msgKey = '';
  const opt = { late: true, heat: true }; // the two free-play switches; a run always has both on
  const today = () => { const n = new Date(); return Math.max(1, Math.round((Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) - Date.UTC(2026, 11, 22)) / 864e5) + 1); };

  function sample(t, n, inside, dt) { // one ray for every quarter of a second: its peak, and how much of it was on the band
    const j = Math.floor(t / RAY); if (!cur || cur.j !== j) { if (cur) rays.push(cur); cur = { j, n: 0, a: 0, b: 0 }; if (rays.length > 240) rays.shift(); }
    cur.n = Math.max(cur.n, n); cur.a += dt; if (inside) cur.b += dt;
  }
  const lobes = (t) => 0.98 + 0.17 * Math.cos((TAU * 3 * t) / LEN) - 0.15 * Math.cos((TAU * 8 * t) / LEN); // the minute before you arrived
  function fresh(before) {
    sim = K.create(); rays = []; cur = null; clock = 0; zView = sim.z;
    if (before) { K.autopilot(sim, lobes, LEN, (s) => { sample(clock, s.n, true, K.DT); clock += K.DT; }); sim.want = sim.z; }
  }

  /* ---------- the picture's small parts ---------- */
  const COLS = [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9], RODS = [-0.75, -0.45, -0.15, 0.15, 0.45, 0.75], PW = 0.135, PH = 0.098, PITCH = 0.122;
  const pellets = []; COLS.forEach((x) => { for (let j = -8; j <= 8; j++) { const y = j * PITCH; if (Math.hypot(x, y) < 1.02) pellets.push({ x, y, f: 0, pips: 0 }); } });
  const water = Array.from({ length: 74 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, l: 0.03 + Math.random() * 0.07, v: 0.6 + Math.random() * 0.8 }));
  let dots = [], waits = [], sparks = [], fuelBound = 0, busy = 58;
  const tipY = (z) => 0.9 - z * 1.8; // rod tips in the window, from fully in (bottom) to fully out (top)
  const rnd = Math.random, near = (p, far) => { const tip = tipY(sim.z); for (let i = 0; i < 9; i++) { const q = pellets[(rnd() * pellets.length) | 0], d = Math.hypot(q.x - p.x, q.y - p.y), w = Math.cos(Math.min(1.5, Math.hypot(q.x, q.y) * 1.25)) * (q.y < tip ? 0.3 : 1); if (q !== p && (far || d < 0.75) && rnd() < w) return q; } return pellets[(rnd() * pellets.length) | 0]; };
  function fly(p, fate, late) {
    let e; if (fate === 'fuel') { const q = near(p); e = { x: q.x, y: q.y, q }; fuelBound++; } else if (fate === 'rod') {
      const tip = tipY(sim.z), opts = RODS.filter((x) => Math.abs(x - p.x) < 0.5), x = opts[(rnd() * opts.length) | 0]; e = { x: x + (p.x < x ? -0.035 : 0.035), y: Math.min(tip - 0.02, p.y + (rnd() - 0.5) * 0.4) };
    } else if (fate === 'out') { const a = Math.atan2(p.y, p.x) + (rnd() - 0.5); e = { x: Math.cos(a) * 1.15, y: Math.sin(a) * 1.15 }; } else e = { x: clamp(p.x + (rnd() - 0.5) * 0.8, -0.9, 0.9), y: clamp(p.y + (rnd() - 0.5) * 0.8, -0.9, 0.9) };
    const path = [], steps = fate === 'out' ? 0 : 1 + ((rnd() * 2.4) | 0); let px = p.x, py = p.y; // it bounces off the water, slower each time
    for (let i = 1; i <= steps; i++) { const u = i / (steps + 1); px = mixN(p.x, e.x, u) + (rnd() - 0.5) * 0.42; py = mixN(p.y, e.y, u) + (rnd() - 0.5) * 0.42; path.push(px, py); }
    path.push(e.x, e.y); dots.push({ x: p.x, y: p.y, i: 0, path, v: late ? 1.5 : 2.6, fate, late, q: e.q, a: 0, ux: 0, uy: 0 });
  }
  function split(p) {
    p.f = 1; const want = busy * Math.min(1.6, sim.n), lack = want - fuelBound; let on = lack > 1.5 ? 2 : lack < -0.5 ? 0 : 1; // the dots keep pace with the sums
    const m = rnd() < 0.42 ? 3 : 2; for (let i = 0; i < m; i++) {
      if (sim.late && rnd() < K.BETA) { let r = rnd() * K.BETA, g = 0; while (g < 5 && (r -= K.GROUPS[g][1]) > 0) g++; p.pips++; waits.push({ p, left: (-Math.log(1 - rnd()) * K.GROUPS[g][0]) / Math.LN2 }); continue; }
      if (on > 0) { on--; fly(p, 'fuel'); continue; }
      const r = rnd(), tip = tipY(sim.z); fly(p, r < 0.75 && p.y < tip + 0.1 ? 'rod' : r < 0.9 || Math.hypot(p.x, p.y) < 0.6 ? 'water' : 'out');
    }
  }
  function seedDots() { dots = []; waits = []; sparks = []; fuelBound = 0; pellets.forEach((p) => { p.f = 0; p.pips = 0; }); if (sim.late) for (let i = 0; i < 12; i++) { const p = near({ x: 0, y: 0 }, true); p.pips++; waits.push({ p, left: -Math.log(1 - rnd()) * 14 }); } if (!still.matches) for (let i = 0; i < 26; i++) fly(near({ x: 0, y: 0.2 }, true), 'fuel'); }
  function moveDots(dt) {
    const want = busy * Math.min(1.6, sim.n);
    for (let i = waits.length - 1; i >= 0; i--) { const w = waits[i]; w.left -= dt; if (w.left <= 0 || !sim.late) { w.p.pips--; waits[i] = waits[waits.length - 1]; waits.pop(); if (sim.late) { sparks.push({ x: w.p.x, y: w.p.y, a: 0, late: true }); fly(w.p, 'fuel', true); } } }
    let more = Math.min(3, Math.floor((want - fuelBound) * 0.12)); while (more-- > 0) split(near({ x: 0, y: 0 }, true));
    let live = 0; for (let i = 0; i < dots.length; i++) {
      const d = dots[i]; let left = d.v * dt, on = true; d.a += dt;
      while (left > 0) {
        const tx = d.path[d.i] - d.x, ty = d.path[d.i + 1] - d.y, l = Math.hypot(tx, ty); if (l > 1e-6) { d.ux = tx / l; d.uy = ty / l; }
        if (l > left) { d.x += d.ux * left; d.y += d.uy * left; break; }
        d.x = d.path[d.i]; d.y = d.path[d.i + 1]; d.i += 2; left = (left - l) * 0.55; d.v *= 0.58;
        if (d.i >= d.path.length) { on = false; if (d.fate === 'fuel') { fuelBound--; if (fuelBound <= want * 1.12 + 1) split(d.q); } else if (d.fate === 'rod') sparks.push({ x: d.x, y: d.y, a: 0 }); break; }
      }
      if (on) dots[live++] = d;
    }
    dots.length = live; for (const p of pellets) p.f *= Math.exp(-dt * 7);
    for (const s of sparks) s.a += dt * (s.late ? 1.6 : 4); sparks = sparks.filter((s) => s.a < 1);
    const v = 0.05 + sim.coldT * 0.09; for (const w of water) { w.y -= w.v * v * dt; if (w.y < -1.05) { w.y = 1.05; w.x = rnd() * 2 - 1; } }
  }

  /* ---------- drawing ---------- */
  let W = 0, H = 0, dpr = 1, lite = false, beside = false; // beside: the controls sit next to the picture, so the ring must not run off the side
  function size() {
    const b = cv.getBoundingClientRect(); if (!b.width) return; W = b.width; H = b.height; beside = W < root.clientWidth - 40; dpr = Math.min(lite ? 1.25 : 2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); const q = wh.getBoundingClientRect(); wh.width = Math.round(q.width * dpr); wh.height = Math.round(q.height * dpr); place(); paint();
  }
  // two camera positions: close, with the pen in the middle of things, and far, with the whole minute in the picture
  function camera(w, h, far) {
    const m = w < 520 ? 34 : 44, near_ = { R: Math.min(w * (beside || w > 700 ? 0.487 : 0.67), (h - m - 14) / 1.52) }; near_.x = w / 2; near_.y = m + near_.R;
    const f = { R: Math.min(w, h) / 2 - (w < 520 ? 16 : 30) }; f.x = w / 2; f.y = w < 520 ? f.R + 24 : h / 2; const t = ease(far); return { R: mixN(near_.R, f.R, t), x: mixN(near_.x, f.x, t), y: mixN(near_.y, f.y, t) };
  }
  function place() { const c = camera(W, H, view), r = c.R * 0.5; grab.style.width = grab.style.height = r * 2 + 'px'; grab.style.left = c.x - r + 'px'; grab.style.top = c.y - r + 'px'; knob.style.left = c.x + 'px'; }
  // The amber handle is a real element, because in free play it is the only part of the core that a finger can hold: anywhere else a swipe scrolls the page.
  const handleY = (z) => clamp(tipY(z), -0.84, 0.84); let knobY = -1;
  function moveKnob() { const c = camera(W, H, view), y = Math.round(c.y + handleY(zView) * c.R * 0.5); if (y !== knobY) { knobY = y; knob.style.top = y + 'px'; } }
  const text = (x, s, px, py, halo) => { if (halo) { x.strokeStyle = C.bg; x.lineWidth = 4; x.lineJoin = 'round'; x.strokeText(s, px, py); } x.fillText(s, px, py); };

  function draw(x, w, h, cam, o) {
    const R = cam.R, r0 = R * 0.5, rc = R * 0.527, r1 = R * 0.975, now = o.now, Y = (n) => rc + ((r1 - rc) * Math.min(1.5, n)) / 1.5, A = (t) => UP + ((t - now) / LEN) * TAU, small = R < 260;
    x.save(); x.fillStyle = C.bg; x.fillRect(0, 0, w, h); x.translate(cam.x, cam.y); x.lineCap = 'butt';
    // paper: rings for 50, 100 and 150%, and a tick for every second, which turn with it
    x.lineWidth = 1; for (const v of [0.5, 1, 1.5]) { x.strokeStyle = v === 1 ? C.dim : C.rule; x.beginPath(); x.arc(0, 0, Y(v), 0, TAU); x.stroke(); }
    x.strokeStyle = C.dim; x.beginPath(); for (let i = 0; i < 60; i++) { const a = A(i), c = Math.cos(a), s = Math.sin(a), l = i % 5 ? 0.012 : 0.026; x.moveTo(c * r1, s * r1); x.lineTo(c * (r1 + R * l), s * (r1 + R * l)); } x.stroke();
    // the band to follow
    if (o.course && o.band > 0) {
      const end = LEN * o.band, edge = (d, back) => { for (let i = 0; i <= 180; i++) { const t = ((back ? 180 - i : i) / 180) * end, a = A(t), r = Y(o.course.at(t) + d); x[i || back ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } };
      x.fillStyle = C.band; x.beginPath(); edge(K.HALF); edge(-K.HALF, true); x.closePath(); x.fill();
      x.strokeStyle = C.ink2; x.lineWidth = 1.25; x.beginPath(); edge(K.HALF); x.stroke(); x.beginPath(); edge(-K.HALF); x.stroke();
      x.strokeStyle = C.blue; x.lineWidth = 1.6; for (const t of o.course.cold) if (t < end) for (let q = -1; q <= 1; q++) { const a = A(t) + q * 0.022, r = Y(o.course.at(t) + K.HALF) + R * 0.035, L = R * (q ? 0.03 : 0.045); x.beginPath(); x.moveTo(Math.cos(a) * r, Math.sin(a) * r); x.lineTo(Math.cos(a) * (r + L), Math.sin(a) * (r + L)); x.stroke(); }
    }
    // power: one ray for every quarter second, as long as the power was high
    const groups = new Map(), put = (k, y) => { if (!groups.has(k)) groups.set(k, []); groups.get(k).push(y); };
    for (const y of o.rays) { const age = now - y.j * RAY; if (age > LEN + 0.01) continue; put(o.course ? (y.b >= y.a * 0.5 ? C.blue : C.dim) : C.old[Math.round(8 * (1 - age / LEN))], y); }
    x.lineWidth = Math.max(1, ((TAU * rc) / 240) * 0.42);
    for (const [c, l] of groups) { x.strokeStyle = c; x.beginPath(); for (const y of l) { const a = A((y.j + 0.5) * RAY), q = Math.cos(a), s = Math.sin(a), r = mixN(rc, Y(y.n), o.shrink); x.moveTo(q * rc, s * rc); x.lineTo(q * r, s * r); } x.stroke(); }

    // the window: water, brighter blue with power
    x.save(); x.beginPath(); x.arc(0, 0, r0, 0, TAU); x.clip(); const lv = clamp(Math.round(o.n * 10), 0, 16); x.fillStyle = C.water[lv]; x.fillRect(-r0, -r0, r0 * 2, r0 * 2);
    if (!o.bare) {
      x.strokeStyle = C.dash[o.cold ? 16 : lv]; x.lineWidth = o.cold ? 1.6 : 1; x.beginPath(); for (const q of water) { x.moveTo(q.x * r0, q.y * r0); x.lineTo((q.x + q.l) * r0, q.y * r0); } x.stroke();
      const pw = PW * r0, ph = PH * r0, heat = C.fuel[clamp(Math.round(o.T * 9), 0, 16)];
      x.fillStyle = heat; x.beginPath(); for (const p of pellets) x.rect(p.x * r0 - pw / 2, p.y * r0 - ph / 2, pw, ph); x.fill(); x.strokeStyle = C.edge; x.lineWidth = 1; x.stroke();
      if (o.calm) { x.globalAlpha = clamp(o.n * 0.4, 0, 0.7); x.fillStyle = C.blue; x.fill(); x.globalAlpha = 1; }
      for (const p of pellets) if (p.f > 0.04) { x.globalAlpha = Math.min(1, p.f * 1.3); x.fillStyle = C.blue; const g = 1 + 0.35 * p.f; x.fillRect(p.x * r0 - (pw * g) / 2, p.y * r0 - (ph * g) / 2, pw * g, ph * g); } x.globalAlpha = 1;
      // rods
      const tip = tipY(o.z) * r0, rw = 0.074 * r0; for (const q of RODS) { const X = q * r0; x.fillStyle = C.bg; x.fillRect(X - rw / 2 - 1.5, -r0, rw + 3, tip + r0 + 1.5); x.fillStyle = C.rod; x.fillRect(X - rw / 2, -r0, rw, tip + r0); x.fillStyle = C.bg; for (let k = 1; k <= 3; k++) x.fillRect(X - rw / 2, tip - k * r0 * 0.045, rw, 1.2); }
      // neutrons waiting in the fuel, then neutrons on the move
      const s1 = Math.max(1.2, r0 * 0.0098), s2 = Math.max(2.6, r0 * 0.02);
      x.fillStyle = C.amber; for (const p of pellets) for (let k = 0; k < p.pips; k++) { x.beginPath(); x.arc((p.x + (k % 3 ? (k % 3 === 1 ? -0.04 : 0.04) : 0)) * r0, p.y * r0, s2 * 0.82, 0, TAU); x.fill(); }
      x.strokeStyle = C.ink; x.lineWidth = s1 * 2; x.lineCap = 'round'; x.beginPath(); for (const d of dots) if (!d.late) { const l = Math.max(0.0005, (d.v - 0.85) * 0.04); x.moveTo(d.x * r0, d.y * r0); x.lineTo((d.x - d.ux * l) * r0, (d.y - d.uy * l) * r0); } x.stroke(); // fast ones are dashes, slow ones are dots
      x.fillStyle = C.amber; for (const d of dots) if (d.late) { x.beginPath(); x.arc(d.x * r0, d.y * r0, s2, 0, TAU); x.fill(); }
      for (const s of sparks) { x.globalAlpha = 1 - s.a; x.strokeStyle = s.late ? C.amber : C.ink; x.lineWidth = 1.2; x.beginPath(); x.arc(s.x * r0, s.y * r0, r0 * (s.late ? 0.03 + 0.12 * s.a : 0.008 + 0.022 * s.a), 0, TAU); x.stroke(); } x.globalAlpha = 1; x.lineCap = 'butt';
    }
    if (o.handle != null) { const y = handleY(o.z) * r0, q = Math.max(16, r0 * 0.12), b = o.handle * q * 0.16; x.fillStyle = C.bg; x.strokeStyle = C.amber; x.lineWidth = 2; x.beginPath(); x.arc(0, y, q, 0, TAU); x.fill(); x.stroke(); x.lineCap = x.lineJoin = 'round'; x.beginPath(); for (const d of [-1, 1]) { x.moveTo(-q * 0.32, y + d * (q * 0.3 + b)); x.lineTo(0, y + d * (q * 0.62 + b)); x.lineTo(q * 0.32, y + d * (q * 0.3 + b)); } x.stroke(); x.lineCap = 'butt'; x.lineJoin = 'miter'; }
    if (o.big) { // countdown, or the result
      x.globalAlpha = o.bare ? 1 : 0.72; x.fillStyle = C.bg; x.fillRect(-r0, -r0, r0 * 2, r0 * 2); x.globalAlpha = 1; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = C.ink;
      if (o.big === 'pause') for (const d of [-1, 1]) x.fillRect((d * 0.16 - 0.05) * r0, -r0 * 0.24, r0 * 0.1, r0 * 0.48); else { x.font = '900 ' + Math.round(r0 * (o.sub ? 0.66 : 1)) + 'px ' + FONT.show; x.fillText(o.big, 0, r0 * (o.sub ? 0.17 : 0.3)); }
      if (o.sub) { x.fillStyle = C.ink2; x.font = '500 ' + Math.max(10, Math.round(r0 * 0.085)) + 'px ' + FONT.mono; x.fillText(o.sub.toUpperCase(), 0, r0 * 0.44); }
    }
    x.restore(); x.strokeStyle = C.ink2; x.lineWidth = 1.5; x.beginPath(); x.arc(0, 0, r0, 0, TAU); x.stroke();

    // the pen: a fixed scale at the top
    if (o.pen > 0) {
      x.globalAlpha = o.pen; x.strokeStyle = C.ink3; x.lineWidth = 1; x.beginPath(); x.moveTo(0, -rc); x.lineTo(0, -r1 - R * 0.03); for (let v = 1; v <= 15; v++) { const y = -Y(v / 10), l = v % 5 ? 3 : 6; x.moveTo(-l, y); x.lineTo(l, y); } x.stroke();
      const y = -Y(o.n), hot = o.n > 1.5; x.strokeStyle = o.inside ? C.blue : C.ink; x.lineWidth = Math.max(2.5, R * 0.011); x.beginPath(); x.moveTo(0, -rc); x.lineTo(0, y); x.stroke();
      x.fillStyle = C.bg; x.beginPath(); x.arc(0, y, small ? 7 : 9, 0, TAU); x.fill(); x.lineWidth = small ? 2.5 : 3; x.strokeStyle = o.inside ? C.blue : C.ink; x.stroke(); if (hot) { x.fillStyle = C.ink; x.fill(); }
      x.font = '500 ' + (small ? 9.5 : 11) + 'px ' + FONT.mono; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = C.ink2; for (const v of [50, 100, 150]) if (Math.abs(o.n * 100 - v) > 9 || hot) text(x, v + '%', 11, -Y(v / 100), true); x.globalAlpha = 1;
    }
    x.restore();
  }

  let wView = K.HOME;
  function wheel() { // the thumbwheel: ribs on a drum that roll with the thumb, over a rule that shows where the rods are
    const w = wh.width / dpr, h = wh.height / dpr; if (!w) return; wx.setTransform(dpr, 0, 0, dpr, 0, 0); wx.clearRect(0, 0, w, h);
    const rad = w * 0.5, gap = 11, off = wView * TRAVEL, n = Math.ceil((rad * 1.45) / gap), base = Math.floor(off / gap), h1 = h * 0.6;
    for (let k = -n; k <= n; k++) { const a = (off - (base + k) * gap) / rad; if (Math.abs(a) > 1.45) continue; const X = w / 2 + Math.sin(a) * w * 0.5, f = Math.cos(a), major = (base + k) % 5 === 0; wx.globalAlpha = 0.12 + 0.88 * f * f; wx.strokeStyle = major ? C.ink : C.ink3; wx.lineWidth = 1 + 1.6 * f; wx.beginPath(); wx.moveTo(X, h * 0.13); wx.lineTo(X, h1); wx.stroke(); }
    const L = 62, r = w - 62, y = h * 0.8, X = mixN(L, r, zView); wx.globalAlpha = 1; wx.strokeStyle = C.ink3; wx.lineWidth = 1; wx.beginPath(); wx.moveTo(L, y); wx.lineTo(r, y); for (let i = 0; i <= 10; i++) { const q = mixN(L, r, i / 10); wx.moveTo(q, y - (i % 5 ? 3 : 5)); wx.lineTo(q, y + (i % 5 ? 3 : 5)); } wx.stroke();
    wx.fillStyle = C.ink; wx.fillRect(X - 2, y - 8, 4, 16);
  }
  const TRAVEL = 480; // px of thumb travel on the wheel from fully in to fully out

  const held = () => K.tenth(score.held); // the score as shown, shared and compared
  const big = () => (phase === 'count' ? [String(Math.max(1, Math.ceil(count)))] : phase === 'done' && mode === 'run' ? [held() >= LEN ? '60' : held().toFixed(1), 'of 60 seconds'] : paused && mode === 'run' ? ['pause'] : []);
  function paint() {
    if (!W) return; cx2.setTransform(dpr, 0, 0, dpr, 0, 0); const run = mode === 'run', b = big(), done = run && phase === 'done';
    draw(cx2, W, H, camera(W, H, view), { now: run && phase !== 'done' ? score.t : run ? LEN : clock, rays: cur ? rays.concat(cur) : rays, course: run ? course : null, band: bandIn, shrink, n: sim.n, T: sim.T, z: zView, cold: sim.coldT > 0.5, calm: still.matches, bare: done, big: b[0], sub: b[1], pen: done ? 1 - view : 1, inside: run ? score.inside : true, handle: !run || (phase === 'on' && !touched && !paused) ? (still.matches || touched ? 0 : Math.sin((run ? score.t : clock) * 4)) : null });
    wheel(); moveKnob();
  }

  /* ---------- readouts ---------- */
  const say = (t) => { $('rx-say').textContent = t; }, put = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
  let slowAt = 0, lastN = 1, trend = 'Steady';
  function readouts(ts) {
    if (ts - slowAt < 110) return; const dt = (ts - slowAt) / 1000; slowAt = ts; const rate = (sim.n - lastN) / Math.min(1, dt) / Math.max(0.05, sim.n); lastN = sim.n; trend = sim.n < 0.005 ? 'Shut down' : rate > 0.012 ? 'Climbing' : rate < -0.012 ? 'Falling' : 'Steady';
    put('rx-power', sim.n > 1.5 ? '>150%' : Math.round(sim.n * 100) + '%'); put('rx-trend', paused ? 'Paused' : trend);
    if (mode === 'run') { put('rx-r', Math.floor(score.held) + 's'); put('rx-rs', Math.max(0, Math.ceil(LEN - score.t)) + ' s left'); } else put('rx-r', sim.k().toFixed(4));
    range.value = Math.round(sim.want * 1000); range.setAttribute('aria-valuetext', 'Rods ' + Math.round(sim.want * 100) + '% out. Power ' + Math.round(sim.n * 100) + '%, ' + trend.toLowerCase());
    hint();
  }
  const HINTS = {
    start: 'Drag the rods. Up for more power, down for less.', free: 'Up a little and power climbs. Let go and it settles.', idle: 'Press Play, or just move the rods.', trip: 'Over 150%. The rods dropped by themselves.', low: 'Power is low. Pull the rods out to bring it back.',
    nolate: 'No late neutrons. Now touch the rods.', nolate2: 'Too fast for anyone. Start over, or turn them back on.', noheat: 'No help from heat. Power drifts until you catch it.', cold: 'Cold water gives it a push. Watch it settle.', block: 'The rods wait here until power settles.',
    ready: 'Keep the small circle on the grey band for 60 seconds. Blue ticks mean cold water is coming.', beat: '', count: 'Get ready.', on: 'Rods up, power up. Look ahead to the right.', coldrun: 'Cold water. Ease the rods in.', paused: 'Paused.',
  };
  let tripT = 0, rival = null; // rival: the score in a shared link
  function hint() {
    let k; if (mode === 'run') { if (phase === 'done') return; k = phase === 'ready' ? 'ready' : phase === 'count' ? 'count' : paused ? 'paused' : sim.trip ? 'trip' : sim.coldT > 2.5 ? 'coldrun' : sim.blocked ? 'block' : 'on'; if (k === 'ready' && rival && number === rival.run) k = 'beat'; } else {
      if (sim.trip) tripT = clock; const just = tripT && clock - tripT < 4;
      k = paused ? 'idle' : sim.trip || (just && sim.late) ? 'trip' : !sim.late ? (sim.trips ? 'nolate2' : 'nolate') : sim.n < 0.5 ? 'low' : sim.coldT > 0 ? 'cold' : sim.blocked ? 'block' : !sim.heat ? 'noheat' : touched ? 'free' : 'start';
    }
    if (k !== msgKey) { msgKey = k; $('rx-msg').textContent = HINTS[k]; }
  }

  /* ---------- the loop: only while the picture is on screen ---------- */
  let raf = 0, last = 0, slow = 0, frames = 0;
  const running = () => seen && !document.hidden && (!paused || Math.abs(view - viewTo) > 1e-3);
  // raf: 0 is stopped, -1 is inside a frame, anything else is the one frame that is waiting. Never two at once.
  function kick() { if (!raf && running()) { last = 0; raf = requestAnimationFrame(frame); } }
  function frame(ts) {
    raf = -1; const dt = last ? Math.min(0.1, (ts - last) / 1000) : 1 / 60; last = ts;
    frames++; slow += dt > 0.024 ? 1 : -0.5; slow = Math.max(0, slow); if (!lite && slow > 90 && frames > 120) { lite = true; busy = 34; size(); } // a slow phone gets a lighter picture
    advance(dt, ts);
    raf = running() && !(mode === 'run' && phase === 'done' && view === viewTo) ? requestAnimationFrame(frame) : 0;
  }
  function advance(dt, ts) {
    keys(dt);
    if (Math.abs(view - viewTo) > 1e-3) { view = still.matches ? viewTo : clamp(view + Math.sign(viewTo - view) * dt * 0.9, 0, 1); if (Math.abs(view - viewTo) < 0.02) view = viewTo; place(); }
    if (!paused) {
      if (mode === 'free') { sim.step(dt, (s) => { sample(clock, s.n, true, K.DT); clock += K.DT; }); if (!still.matches) moveDots(dt); } else if (phase === 'on') {
        sim.step(dt, (s) => { if (score.t >= LEN) return; const t = score.t; score.tick(s.n, K.DT); sample(t, s.n, score.inside, K.DT); for (const c of course.cold) if (t < c && score.t >= c) s.splash(); });
        if (!still.matches) moveDots(dt); if (score.t >= LEN) finish();
      } else if (phase === 'count' || phase === 'ready') {
        bandIn = Math.min(1, bandIn + dt * 0.9); sim.step(dt); if (!still.matches) moveDots(dt); if (phase === 'count') { count -= dt; if (count <= 0) { phase = 'on'; sim.want = sim.z; say('Go.'); show(); } }
      }
    }
    zView += (sim.z - zView) * Math.min(1, dt * 24); wView += (sim.want - wView) * Math.min(1, dt * 30); paint(); readouts(ts); tone();
  }

  /* ---------- hands ---------- */
  function nudge(dz) { if (sim.trip || (mode === 'run' && phase !== 'on') || paused) return; touched = true; root.dataset.touched = '1'; sim.want = Math.min(clamp(sim.want + dz, 0, 1), sim.z + 0.25); kick(); }
  const wake = () => { if (paused && mode === 'free') pause(false); }; // moving the rods starts a page that opened paused
  function drag(el, axis, scale) {
    let id = null, at = 0, trips = 0; const pos = (e) => (axis === 'y' ? -e.clientY : e.clientX);
    el.addEventListener('pointerdown', (e) => { if (e.button || (el === grab && mode === 'free' && e.pointerType === 'touch')) return; id = e.pointerId; at = pos(e); trips = sim.trips; try { el.setPointerCapture(id); } catch (x) { /* ignore */ } wake(); el.classList.add('is-held'); if (el !== pad) e.preventDefault(); });
    el.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const p = pos(e); if (sim.trips === trips) nudge((p - at) / scale()); at = p; }); // after the rods drop, take hold of them again
    const up = (e) => { if (e.pointerId === id) { id = null; el.classList.remove('is-held'); } }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  const pad = $('rx-pad'), reach = () => camera(W, H, view).R * 0.9; drag(grab, 'y', reach); drag(knob, 'y', reach); drag(pad, 'x', () => TRAVEL);
  const DIR = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }, down = new Set(); let push = 0, pushFor = 0, quiet = 0, stuck = new Set();
  const mine = () => document.activeElement === range || (mode === 'run' && phase === 'on' && !paused);
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; const d = DIR[e.key], j = { PageUp: 0.1, PageDown: -0.1, Home: -1, End: 1 }[e.key];
    if (d) { if (!e.repeat) stuck.delete(e.key); down.add(e.key); if (mode === 'run' && phase === 'done' && (stuck.has(e.key) || performance.now() < quiet)) { e.preventDefault(); return; } } // a key still held when the run ends must not scroll the result away
    if (!mine()) return; if (d) { e.preventDefault(); if (!e.repeat) { wake(); push = d; pushFor = 0; nudge(d * 0.018); } } else if (j && document.activeElement === range) { e.preventDefault(); wake(); nudge(j); }
  });
  document.addEventListener('keyup', (e) => { down.delete(e.key); stuck.delete(e.key); if (DIR[e.key] === push) push = 0; }); window.addEventListener('blur', () => { push = 0; down.clear(); stuck.clear(); });
  function keys(dt) { if (sim.trip) push = 0; if (!push) return; pushFor += dt; if (pushFor > 0.16) nudge(push * dt * Math.min(0.75, 0.16 + pushFor * 0.35)); }
  range.addEventListener('input', () => { wake(); nudge(clamp(range.value / 1000 - sim.want, -0.05, 0.05)); }); // screen readers step a slider in big jumps

  /* ---------- sound, off until asked for: one note is your power, the other is the band. In tune means inside ---------- */
  let au = null; const pitch = (n) => 196 * Math.pow(2, clamp(n, 0, 1.6));
  function tone() { if (!au) return; const live = !paused && seen && !document.hidden && !(mode === 'run' && phase !== 'on'), t = au.ctx.currentTime; au.a.frequency.setTargetAtTime(pitch(sim.n), t, 0.03); au.ga.gain.setTargetAtTime(live ? 0.05 : 0, t, 0.08); if (course) au.b.frequency.setTargetAtTime(pitch(course.at(score.t)), t, 0.03); au.gb.gain.setTargetAtTime(live && mode === 'run' ? 0.035 : 0, t, 0.08); }
  const bells = [$('rx-sound'), $('rx-sound2')]; bells.forEach((b) => { b.onclick = sound; });
  function sound() {
    const on = !au; bells.forEach((b) => b.setAttribute('aria-pressed', on)); if (!on) { au.ctx.close(); au = null; return; }
    const ctx = new (window.AudioContext || window.webkitAudioContext)(), osc = (type) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; g.gain.value = 0; o.connect(g).connect(ctx.destination); o.start(); return [o, g]; }, [a, ga] = osc('sine'), [b, gb] = osc('triangle'); au = { ctx, a, ga, b, gb }; tone();
  }

  /* ---------- buttons ---------- */
  const flag = (k, on) => { if (on) root.dataset[k] = '1'; else delete root.dataset[k]; };
  function show() {
    const run = mode === 'run'; root.dataset.mode = mode; root.dataset.phase = phase; flag('going', run && (phase === 'on' || phase === 'count') && !paused); flag('paused', paused);
    $('rx-free').setAttribute('aria-pressed', !run); $('rx-run').setAttribute('aria-pressed', run); $('rx-late').setAttribute('aria-checked', opt.late); $('rx-heat').setAttribute('aria-checked', opt.heat);
    $('rx-rl').textContent = run ? 'On the band' : 'Each split sets off'; if (!run) $('rx-rs').textContent = 'more splits';
    $('rx-pause').textContent = paused ? 'Play' : 'Pause'; $('rx-go').textContent = phase === 'ready' ? 'Start' : paused ? 'Go on' : 'Pause'; $('rx-no').textContent = run ? (number === today() ? 'Today’s run' : 'Run ' + number) : ''; msgKey = ''; hint();
  }
  function pause(on) { paused = on; show(); if (!on) kick(); else { paint(); tone(); slowAt = 0; readouts(performance.now()); } }
  function free(before) { mode = 'free'; phase = 'on'; course = score = null; viewTo = 0; shrink = 1; paused = false; fresh(before); sim.setLate(opt.late); if (!opt.heat) sim.setHeat(false); tripT = 0; seedDots(); show(); kick(); }
  function ready(n) {
    number = n; course = K.course(n); score = K.scorer(course); mode = 'run'; phase = 'ready'; paused = false; viewTo = 0; bandIn = still.matches ? 1 : 0; fresh(false); seedDots(); show(); kick();
  }
  function start() { if (phase !== 'ready') ready(number); phase = 'count'; count = 3; show(); say('Starting in three seconds.'); const b = root.getBoundingClientRect(); if (b.top < 50 || b.bottom > innerHeight) root.scrollIntoView({ block: 'start', behavior: still.matches ? 'auto' : 'smooth' }); range.focus({ preventScroll: true }); kick(); }
  const title = (s) => (s >= 57 ? 'Steady as a clock.' : s >= 49 ? 'Steady hands.' : s >= 37 ? 'Mostly under control.' : s >= 20 ? 'A bumpy minute.' : 'The rods won that one.');
  function finish() {
    phase = 'done'; stuck = new Set(down); quiet = performance.now() + 1200; push = 0; if (cur) { rays.push(cur); cur = null; } const mark = held(), best = Math.max(store.get('best'), mark), them = rival && rival.run === number ? rival.held : 0; store.set('best', best.toFixed(1)); viewTo = 1; show();
    $('rx-msg').textContent = title(mark) + (!them ? ' Best so far: ' + best.toFixed(1) + ' seconds.' : (mark > them ? ' You beat ' : mark === them ? ' Level at ' : ' Still to beat: ') + them.toFixed(1) + '.'); say('Done. ' + mark.toFixed(1) + ' of 60 seconds on the band. ' + title(mark)); $('rx-share').focus({ preventScroll: true }); kick();
  }
  const link = () => URL_ + '?run=' + number + '&beat=' + held().toFixed(1), words = () => 'Hold it at critical, ' + (number === today() ? 'today’s run' : 'run ' + number) + ': ' + held().toFixed(1) + ' of 60 seconds\n' + score.blocks.map((b) => (b >= 4.5 ? '🟦' : b >= 2 ? '🟨' : '⬛')).join('') + '\n' + link();
  function picture() { // the whole minute as a square picture
    const c = document.createElement('canvas'), S = 1080; c.width = c.height = S; const x = c.getContext('2d'), b = big();
    draw(x, S, S, { R: 430, x: S / 2, y: S / 2 + 6 }, { now: LEN, rays, course, band: 1, shrink: 1, n: 1, T: 1, z: 0.5, bare: true, big: b[0], sub: b[1], pen: 0 });
    x.fillStyle = C.ink; x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.font = '640 38px ' + FONT.sans; x.fillText('Hold it at critical', 48, 74); x.fillStyle = C.ink2; x.font = '500 20px ' + FONT.mono; x.fillText('uranograph.com/play/reactor', 48, S - 46); x.textAlign = 'right'; x.fillText('Run ' + number, S - 48, S - 46);
    return new Promise((ok) => c.toBlob(ok, 'image/png'));
  }
  $('rx-free').onclick = () => { if (mode !== 'free') free(true); }; $('rx-run').onclick = () => { if (mode !== 'run') ready(number || today()); };
  $('rx-late').onclick = () => { opt.late = !opt.late; sim.setLate(opt.late); sim.trips = 0; show(); kick(); }; $('rx-heat').onclick = () => { opt.heat = !opt.heat; sim.setHeat(opt.heat); show(); kick(); };
  $('rx-cold').onclick = () => { if (paused) pause(false); sim.splash(); hint(); }; $('rx-reset').onclick = () => free(false); $('rx-pause').onclick = () => pause(!paused);
  $('rx-go').onclick = () => { if (phase === 'ready') start(); else pause(!paused); }; $('rx-again').onclick = $('rx-over').onclick = start; $('rx-new').onclick = () => { ready(1000 + Math.floor(Math.random() * 8999)); start(); };
  const flash = (b, t) => { const o = b.dataset.t || (b.dataset.t = b.textContent); b.textContent = t; say(t); setTimeout(() => { b.textContent = o; }, 1600); };
  $('rx-share').onclick = async (e) => {
    const b = e.currentTarget; if (navigator.share && matchMedia('(pointer: coarse)').matches) { const f = new File([await picture()], 'hold-it-at-critical.png', { type: 'image/png' }), d = { text: words() }; if (navigator.canShare && navigator.canShare({ files: [f] })) d.files = [f]; navigator.share(d).catch(() => {}); return; }
    try { await navigator.clipboard.writeText(words()); flash(b, 'Copied'); } catch (x) { flash(b, 'Copy failed'); }
  };
  $('rx-save').onclick = async () => { const u = URL.createObjectURL(await picture()), a = document.createElement('a'); a.href = u; a.download = 'hold-it-at-critical-run-' + number + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); };

  /* ---------- start ---------- */
  const away = () => { if (!document.hidden && seen) { if (!(mode === 'run' && paused)) kick(); return; } push = 0; if (raf > 0) { cancelAnimationFrame(raf); raf = 0; } if (mode === 'run' && (phase === 'on' || phase === 'count') && !paused) { paused = true; show(); } tone(); };
  document.addEventListener('visibilitychange', away); if (window.IntersectionObserver) new IntersectionObserver((l) => { seen = l[l.length - 1].isIntersecting; away(); }, { threshold: 0.05 }).observe(cv);
  const repaint = () => { colors(); paint(); }; new MutationObserver(repaint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaint);
  colors(); root.dataset.on = '1'; const asked = parseInt(new URLSearchParams(location.search).get('run'), 10); free(true); if (still.matches) pause(true); if (asked > 0 && asked < 1e5) { const b = parseFloat(new URLSearchParams(location.search).get('beat')); if (b > 0 && b <= LEN) { rival = { run: asked, held: K.tenth(b) }; HINTS.beat = 'Someone kept the small circle on the grey band for ' + b.toFixed(1) + ' of 60 seconds. Your turn.'; } ready(asked); } size();
  if (/[?&]card=1/.test(location.search)) { // the 1200 by 630 link picture, see build-reactor.mjs
    const c = document.createElement('canvas'); c.width = 1200; c.height = 630; c.style.cssText = 'position:fixed;inset:0;z-index:99;max-width:none'; const x = c.getContext('2d'); fresh(false); course = K.course(5); score = K.scorer(course); mode = 'run'; phase = 'on'; paused = true;
    K.autopilot(sim, course.at, 47, (s) => { const t = score.t; score.tick(s.n, K.DT); sample(t, s.n, score.inside, K.DT); }); seedDots(); for (let i = 0; i < 240; i++) moveDots(1 / 60);
    const go = () => { draw(x, 1200, 630, { R: 420, x: 815, y: 462 }, { now: score.t, rays: rays.concat(cur), course, band: 1, shrink: 1, n: sim.n, T: sim.T, z: sim.z, pen: 1, inside: true }); x.fillStyle = C.ink; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.font = '640 74px ' + FONT.sans; ['Hold', 'it at', 'critical'].forEach((t, i) => x.fillText(t, 64, 146 + i * 78)); x.fillStyle = C.ink2; x.font = '500 19px ' + FONT.mono; x.fillText('URANOGRAPH.COM', 64, 566); };
    document.body.append(c); go(); if (document.fonts) document.fonts.ready.then(go);
  }
  if (window.ResizeObserver) new ResizeObserver(size).observe(cv); else window.addEventListener('resize', size); if (document.fonts) Promise.all([document.fonts.load('900 40px Doto'), document.fonts.load('500 11px "Martian Mono"')]).then(paint, () => {});
  window.__reactor = { get s() { return { sim, mode, phase, paused, score, course, number, rays, dots: dots.length, waits: waits.length, lite, view }; }, start, ready, words, picture, nudge, free, advance }; // for the site's own tests
})();
