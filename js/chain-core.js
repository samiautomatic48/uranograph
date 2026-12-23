/* The rules of Split's fast mode (/play/split/). No drawing here, so the page, scripts/build-split.mjs and the tests run
   the same code. Atoms drift about a core. The player splits one. It throws two or three neutrons along its arms, and each
   neutron that meets an atom splits it in turn. The core lights up when enough atoms split from that one tap.
   Lengths are in units of about a quarter of a millimetre on a phone; time is in seconds. */
(function (root) {
  'use strict';
  const S = root.SplitCore, TAU = Math.PI * 2, R = 3.4, HIT = R + 1.3, DT = 1 / 60, WAIT = 12, TALL = 1.5;
  // far: how far a neutron flies before it is lost. Water stops it soon; heavy water and graphite let it go further.
  const KIND = { water: { far: 28, v: 52 }, boiling: { far: 34, v: 56 }, heavy: { far: 44, v: 60 }, graphite: { far: 42, v: 60 }, fast: { far: 38, v: 80, thru: true } };
  // the ways atoms move, and the level from which each may turn up
  const MOVES = [['drift', 0], ['swirl', 3], ['breathe', 7], ['lanes', 12], ['bundles', 18], ['rings', 25]];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), fold = (v, lo, hi) => { const w = hi - lo, m = (((v - lo) % (2 * w)) + 2 * w) % (2 * w); return lo + (m > w ? 2 * w - m : m); };
  const atomsFor = (mw) => Math.round(11 + 25 * Math.pow(clamp((mw - 30) / 1630, 0, 1), 0.8));

  // What a core is like. It follows from the reactor and its place in the order, so it is the same for everyone.
  function plan(id, mw, type, place) {
    const rnd = S.dice('chain:' + id), kind = S.kindOf(type), n = atomsFor(mw), open = MOVES.filter((m) => m[1] <= place).map((m) => m[0]);
    const move = kind === 'graphite' ? 'still' : kind === 'boiling' ? 'rise' : open[(place * 5 + ((place / open.length) | 0)) % open.length];
    const a = rnd(), b = rnd(), c = rnd(), rods = place >= 5 && a < 0.34 && move !== 'lanes' ? (n > 24 ? 2 : 1) : 0, soak = place >= 15 && !rods && b < 0.36 ? Math.round(n * 0.16) : 0, walls = place >= 21 && c < 0.24;
    const W = Math.sqrt((n * (kind === 'fast' ? 470 : move === 'bundles' ? 440 : move === 'breathe' ? 410 : 372)) / TALL);
    return { id, kind, n, move, rods, soak, walls, W, H: W * TALL, far: KIND[kind].far, v: KIND[kind].v, thru: !!KIND[kind].thru };
  }

  // One go at a core: where everything starts. The same seed gives the same start.
  function start(p, seed) {
    const rnd = S.dice(p.id + '/' + seed), { W, H, n } = p, pad = 6.6, atoms = [], cx = W / 2, cy = H / 2;
    const spots = (count, gap) => { const out = []; for (let miss = 0; out.length < count; miss++) { const x = pad + rnd() * (W - 2 * pad), y = pad + rnd() * (H - 2 * pad); if (miss > 60) { gap *= 0.94; miss = 0; } if (out.every((o) => Math.hypot(o.x - x, o.y - y) > gap)) out.push({ x, y }); } return out; };
    const at = spots(n + p.soak, 15), rows = Math.max(4, Math.round((H - 2 * pad) / 15)), knots = Math.max(3, Math.round(n / 5)), mids = spots(knots, 26);
    for (let i = 0; i < n + p.soak; i++) {
      const s = at[i], dir = rnd() * TAU, sp = 5 + rnd() * 5, a = { i, soak: i >= n, x: s.x, y: s.y, vx: Math.cos(dir) * sp, vy: Math.sin(dir) * sp, turn: rnd() * TAU, spin: (rnd() < 0.5 ? -1 : 1) * (0.35 + rnd() * 0.9), arms: rnd() < 0.5 ? 3 : 2, u: rnd() * TAU, hit: 0, split: 0, by: -1, depth: 0 };
      if (p.move === 'still') { a.spin *= 1.35; }
      if (p.move === 'swirl' || p.move === 'rings') { // paths round the middle, all the way out to the wall
        const k = Math.sqrt((i + 0.6) / (n + p.soak)); a.r = p.move === 'rings' ? [0.24, 0.5, 0.74, 0.98][k < 0.3 ? 0 : k < 0.56 ? 1 : k < 0.79 ? 2 : 3] : 0.12 + 0.88 * k; a.ring = [0.24, 0.5, 0.74, 0.98].indexOf(a.r); a.u = i * 2.39996 + rnd() * 0.3; a.w = p.move === 'rings' ? (a.ring % 2 ? -1 : 1) * (0.62 - 0.1 * a.ring) : 0.55 - 0.3 * a.r;
      }
      if (p.move === 'lanes') { a.lane = i % rows; a.y = pad + ((a.lane + 0.5) * (H - 2 * pad)) / rows; a.vx = (a.lane % 2 ? -1 : 1) * (8 + ((a.lane * 7) % 5) * 1.5); }
      if (p.move === 'bundles') { const m = mids[i % knots], k = (i / knots) | 0; a.mx = m.x; a.my = m.y; a.mvx = Math.cos((i % knots) * 2.1) * 6; a.mvy = Math.sin((i % knots) * 2.1) * 6; a.r = k ? 9.5 : 0; a.u = k * (TAU / Math.max(1, Math.ceil(n / knots) - 1)) + (i % knots); a.w = (i % knots) % 2 ? 0.8 : -0.8; }
      atoms.push(a);
    }
    if (p.move === 'rings') [0, 1, 2, 3].forEach((g) => { const l = atoms.filter((a) => a.ring === g); l.forEach((a, k) => { a.u = (k * TAU) / l.length + g; }); });
    if (p.move === 'lanes') for (let g = 0; g < rows; g++) { const l = atoms.filter((a) => a.lane === g), off = rnd(); l.forEach((a, k) => { a.x = ((k + off) / l.length) * (W + 12); }); }
    const rods = []; for (let k = 0; k < p.rods; k++) rods.push({ x: W * (p.rods === 1 ? 0.35 + rnd() * 0.3 : k ? 0.68 : 0.32), u: rnd() * TAU, w: 0.7 + rnd() * 0.35 });
    return { p, atoms, rods, neutrons: [], t: DT, acc: 0, fired: false, count: 0, over: false, marks: [], cx, cy };
  }

  const rodEnd = (g, r, t) => g.p.H * (0.34 + 0.3 * Math.sin(r.u + r.w * t));
  function where(g, a, t) { // the place of an atom at time t, into a.px and a.py
    const { W, H, move } = g.p, pad = 6.6;
    if (move === 'drift') { a.px = fold(a.x + a.vx * t, pad, W - pad); a.py = fold(a.y + a.vy * t, pad, H - pad); }
    else if (move === 'still') { a.px = a.x; a.py = a.y; }
    else if (move === 'rise') { const span = H + 12; a.px = clamp(a.x + 2.4 * Math.sin(a.u + 1.3 * t), pad, W - pad); a.py = H + 6 - ((((H + 6 - a.y + (8 + 0.6 * Math.abs(a.vx)) * t) % span) + span) % span); }
    else if (move === 'swirl' || move === 'rings') { const u = a.u + a.w * t; a.px = g.cx + Math.cos(u) * a.r * (W / 2 - pad); a.py = g.cy + Math.sin(u) * a.r * (H / 2 - pad); }
    else if (move === 'breathe') { const k = 0.8 + 0.2 * Math.cos(1.25 * t); a.px = g.cx + (a.x - g.cx) * k; a.py = g.cy + (a.y - g.cy) * k; }
    else if (move === 'lanes') { const span = W + 12; a.px = ((((a.x + a.vx * t) % span) + span) % span) - 6; a.py = a.y; }
    else { const mx = fold(a.mx + a.mvx * t, 16.2, W - 16.2), my = fold(a.my + a.mvy * t, 16.2, H - 16.2), u = a.u + a.w * t; a.px = mx + Math.cos(u) * a.r; a.py = my + Math.sin(u) * a.r; }
  }
  const spread = (a) => (a.arms === 3 ? [0, TAU / 3, (2 * TAU) / 3] : [0, TAU * 0.42]);
  const facing = (a, t) => spread(a).map((d) => a.turn + a.spin * t + d);

  // the clock may jump while nothing has been fired, because every path is a formula
  function jump(g, t) { g.t = Math.max(DT, t); for (const a of g.atoms) where(g, a, g.t); return g; } // never 0: an atom hit at 0 would read as not hit
  function fire(g, i) { const a = g.atoms[i]; if (g.over || !a || a.soak || a.hit) return false; if (!g.fired) { g.fired = true; g.from = g.t; g.busy = 0; } a.hit = g.t; a.by = i; a.wait = 0; g.busy++; return true; }
  function tick(g) {
    const { p, atoms } = g; g.t += DT; const t = g.t; for (const a of atoms) if (!a.split) where(g, a, t); if (!g.fired) return;
    for (const a of atoms) if (a.hit && !a.split && t >= a.hit + a.wait) { // it splits, and its neutrons leave along its arms
      a.split = t; g.busy--; if (a.soak) continue; g.count++; g.marks.push(a);
      for (const d of facing(a, t)) g.neutrons.push({ x: a.px, y: a.py, ux: Math.cos(d), uy: Math.sin(d), left: p.far, depth: a.depth, from: a.i, met: null });
    }
    const go = p.v * DT; let keep = 0; const l = g.neutrons;
    for (let k = 0; k < l.length; k++) {
      const b = l[k]; b.x += b.ux * go; b.y += b.uy * go; b.left -= go; let gone = b.left <= 0;
      if (b.x < 1 || b.x > p.W - 1 || b.y < 1 || b.y > p.H - 1) { if (p.walls) { if (b.x < 1 || b.x > p.W - 1) b.ux = b.x < 1 ? Math.abs(b.ux) : -Math.abs(b.ux); if (b.y < 1 || b.y > p.H - 1) b.uy = b.y < 1 ? Math.abs(b.uy) : -Math.abs(b.uy); if (!b.turned) { b.turned = true; b.left += 16; } } else gone = true; }
      for (const r of g.rods) if (Math.abs(b.x - r.x) < 2.3 && b.y < rodEnd(g, r, t)) { gone = true; b.eaten = true; }
      if (!gone) for (const a of atoms) {
        if (a.split || a.i === b.from || a.hit) continue; const dx = a.px - b.x, dy = a.py - b.y; if (dx * dx + dy * dy > HIT * HIT) continue;
        a.hit = t; a.by = b.from; a.depth = b.depth + 1; a.wait = a.soak ? 0 : 0.1; g.busy++; if (!p.thru || a.soak) { gone = true; break; }
      }
      if (!gone) l[keep++] = b;
    }
    l.length = keep; if (!keep && g.busy <= 0) g.over = true;
  }
  const twin = (g) => ({ ...g, atoms: g.atoms.map((a) => ({ ...a })), neutrons: g.neutrons.map((b) => ({ ...b })), marks: g.marks.slice() });
  function outcome(g) { const h = twin(g); while (!h.over && h.t < g.t + 60) tick(h); return h.count; } // how many will have split when the chain ends
  function run(g, dt, each) { g.acc += dt; while (g.acc >= DT - 1e-9 && !g.over) { g.acc -= DT; tick(g); if (each) each(g); } }

  // what would happen first if this atom were split now: the atoms its own neutrons reach (deep 1), and those after them
  function preview(g, i, deep) {
    const h = twin(g); if (!fire(h, i)) return [];
    const top = h.atoms[i].depth + (deep || 1), end = g.t + 0.05 + ((deep || 1) * g.p.far) / g.p.v + ((deep || 1) - 1) * 0.1; while (!h.over && h.t < end) tick(h);
    const mine = (a) => { let k = 0; while (a.by !== a.i && a.by >= 0 && k++ < 9) a = h.atoms[a.by]; return a.i === i; };
    return h.atoms.filter((a) => a.i !== i && a.hit && !g.atoms[a.i].hit && a.depth <= top && mine(a)).map((a) => a.i);
  }

  root.ChainCore = { R, WAIT, DT, KIND, plan, start, where, facing, rodEnd, jump, fire, tick, run, outcome, preview, atomsFor };
})(typeof window !== 'undefined' ? window : globalThis);
