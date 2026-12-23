/* The rules of Yellowcake (/play/yellowcake/). No drawing here, so the page, the balance script and the tests run the same
   code. First half: one run, a chain reaction in a core. Second half: what upgrades do and cost.
   Lengths are in units (an atom is about 7 across), time in seconds, energy in watt-hours. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, DT = 1 / 60, R = 3.4, HIT = R + 1.2, CELL = 12, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dice = (seed) => { let a = 2166136261; for (const c of String(seed)) a = Math.imul(a ^ c.charCodeAt(0), 16777619); return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  /* ---------- one run ---------- */
  // p: n atoms, grey (share of atoms that only swallow), three (share with a third neutron), four, far, speed, bounce, shots,
  //    reach and pull of the finger, combo (extra worth per step of the chain), refuel (fresh atoms a second), worth, room, move
  function start(p, seed) {
    const rnd = dice(seed), room = p.room || 372, W = Math.sqrt((p.n * room) / 1.28), H = W * 1.28, atoms = [];
    let gap = Math.sqrt((W * H * 1.1547) / p.n) * 1.06, spots = [];
    for (; ;) { // rows of evenly spaced places, as many as there are atoms
      spots = []; const row = gap * 0.866, ny = Math.max(1, Math.floor((H - 11) / row) + 1), y0 = (H - (ny - 1) * row) / 2;
      for (let j = 0; j < ny; j++) { const off = j % 2 ? gap / 2 : 0, nx = Math.floor((W - 11 - off) / gap) + 1, x0 = (W - (nx - 1) * gap - (j % 2 ? 0 : 0)) / 2; for (let i = 0; i < nx; i++) { const x = x0 + i * gap, y = y0 + j * row, cx = Math.min(x, W - x), cy = Math.min(y, H - y), c = W * 0.16; if (cx < c && cy < c && Math.hypot(c - cx, c - cy) > c - 4) continue; spots.push([x, y]); } }
      if (spots.length >= p.n) break; gap *= 0.985;
    }
    for (let i = spots.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [spots[i], spots[j]] = [spots[j], spots[i]]; }
    const wob = clamp(gap * 0.2, 0.8, 4.2);
    for (let i = 0; i < p.n; i++) {
      const a = { i, x: spots[i][0] + (rnd() - 0.5) * gap * 0.3, y: spots[i][1] + (rnd() - 0.5) * gap * 0.3, px: 0, py: 0, wx: wob * (0.5 + rnd() * 0.5), wy: wob * (0.5 + rnd() * 0.5), u: rnd() * TAU, w: 0.6 + rnd() * 0.7, turn: rnd() * TAU, spin: (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 0.9) };
      fresh(p, a, rnd); atoms.push(a);
    }
    for (let k = 0, left = p.rich || 0; k < p.n && left > 0; k++) if (!atoms[k].grey) { atoms[k].rich = true; atoms[k].thor = false; left--; } // the places are shuffled, so these are anywhere
    const g = { p, W, H, gap, atoms, neutrons: [], late: [], t: 0, acc: 0, energy: 0, count: 0, deep: 0, top: 0, riches: 0, richAt: 0, shots: p.shots, fired: 0, live: false, liveFor: 0, longest: 0, over: false, hand: null, refill: 0, spent: [], log: [], rnd, nx: Math.ceil(W / CELL) + 1, ny: Math.ceil(H / CELL) + 1 };
    place(g); return g;
  }
  function fresh(p, a, rnd) { a.grey = rnd() < (p.grey || 0); const k = rnd(); a.arms = k < (p.four || 0) ? 4 : k < (p.four || 0) + (p.three || 0) ? 3 : 2; a.rich = false; a.thor = !a.grey && rnd() < (p.thorium || 0); a.brew = 0; a.hit = 0; a.shot = false; a.split = 0; a.by = -1; a.depth = 0; a.born = 0; }
  function place(g) {
    const cells = g.cells = new Map(), move = g.p.move, cx = g.W / 2, cy = g.H / 2, t = g.t;
    for (const a of g.atoms) {
      if (a.split) continue; let x = a.x + a.wx * Math.sin(a.u + a.w * t), y = a.y + a.wy * Math.cos(a.u * 1.7 + a.w * 0.9 * t);
      if (move === 'rise') { const span = g.H + 8; y = ((((y - 7 * t + 4) % span) + span) % span) - 4; } else if (move === 'breathe') { const k = 0.88 + 0.12 * Math.cos(1.1 * t); x = cx + (x - cx) * k; y = cy + (y - cy) * k; } else if (move === 'lanes') { const span = g.W + 8, s = Math.floor(y / 15) % 2 ? 1 : -1; x = ((((x + s * 8 * t + 4) % span) + span) % span) - 4; }
      a.px = x; a.py = y; const k = ((x / CELL) | 0) + ((y / CELL) | 0) * g.nx, l = cells.get(k); if (l) l.push(a); else cells.set(k, [a]);
    }
  }
  function around(g, x, y, r, each) { const x0 = Math.max(0, ((x - r) / CELL) | 0), x1 = ((x + r) / CELL) | 0, y0 = Math.max(0, ((y - r) / CELL) | 0), y1 = ((y + r) / CELL) | 0; for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const l = g.cells.get(i + j * g.nx); if (l) for (const a of l) if (each(a)) return a; } return null; }
  function nearest(g, x, y, r, shot) { let best = null, d = r * r; around(g, x, y, r, (a) => { if (a.split || a.hit || a.grey || a.brew || (shot && a.thor)) return false; const k = ((a.px - x) ** 2 + (a.py - y) ** 2) * (shot && a.rich && g.live ? 0.25 : 1); // in a chain, a shot near a bright atom means the bright atom
    if (k < d) { d = k; best = a; } return false; }); return best; }
  // a shot splits the atom nearest to the finger. Fired while the chain still runs, it carries on from the chain's depth
  function shoot(g, x, y) { if (g.over || g.shots <= 0) return null; const a = nearest(g, x, y, 22, true); if (!a) return null; g.shots--; if (!g.fired++) g.began = g.t; a.shot = true; a.hit = g.t + 1e-6; a.wait = 0; a.by = -1; a.depth = g.live ? g.deep : 0; g.live = true; g.pending = (g.pending || 0) + 1; return a; }
  // once a run: for a moment every atom pays double
  function surge(g) { if (!g.p.surge || g.surged || !g.live || g.over) return false; g.surged = true; g.wet = g.t + g.p.surge; return true; }
  const TURN = 2.5; // seconds for thorium to become fuel, once a neutron has hit it
  function tick(g) {
    const { p } = g; g.t += DT; const t = g.t, half = DT * p.speed; place(g);
    if (p.refuel && g.fired && g.spent.length) { g.refill += p.refuel * DT; while (g.refill >= 1 && g.spent.length) { g.refill--; const a = g.spent.shift(); fresh(p, a, g.rnd); a.rich = !a.grey && !a.thor && g.rnd() < (p.rich || 0) / p.n; a.born = t; g.refuelled = (g.refuelled || 0) + 1; } }
    if (p.thorium) for (const a of g.atoms) if (a.brew && t >= a.brew + TURN) { a.brew = 0; a.thor = false; a.rich = true; a.arms = 3; a.born = t; }
    for (const a of g.atoms) if (a.hit && !a.split && t >= a.hit + a.wait) {
      a.split = t; g.pending--; if (a.grey) { g.spent.push(a); continue; }
      g.count++; g.deep = Math.max(g.deep, a.depth); g.top = Math.max(g.top, a.depth); const soaked = p.twin && g.hand && ((a.px - g.hand.x) ** 2 + (a.py - g.hand.y) ** 2 < p.reach * p.reach || (a.px - g.W + g.hand.x) ** 2 + (a.py - g.hand.y) ** 2 < p.reach * p.reach); // under either water
      const e = p.worth * (a.rich ? p.pay * (a.shot ? 2 : 1) : 1) * (1 + p.combo * a.depth) * (t < (g.wet || 0) ? 2 : 1) * (soaked ? 1 + p.twin : 1); if (a.rich) { g.riches++; g.richAt = Math.max(g.richAt, a.depth); } g.energy += e; g.log.push({ a: a.i, x: a.px, y: a.py, e, rich: a.rich, depth: a.depth, by: a.by, turn: a.turn + a.spin * t }); g.spent.push(a);
      const arms = a.arms + (g.count === 1 && p.source ? p.source : 0); const aims = g.count === 1 ? g.atoms.filter((b) => !b.split && !b.grey && !b.thor && b !== a).map((b) => [Math.hypot(b.px - a.px, b.py - a.py), b]).sort((b, c) => b[0] - c[0]).slice(0, 2) : []; // the first atom always finds its neighbours
      for (let k = 0; k < arms; k++) { const d = aims[k] ? Math.atan2(aims[k][1].py - a.py, aims[k][1].px - a.px) : a.turn + a.spin * t + ((k * TAU) / arms) * (arms === 2 ? 0.84 : 1); g.neutrons.push({ x: a.px, y: a.py, ux: Math.cos(d), uy: Math.sin(d), left: aims[k] ? Math.max(p.far, aims[k][0] + 6) : p.far, depth: a.depth, from: a.i, turns: p.bounce }); }
      if (p.late && g.rnd() < p.late) g.late.push({ at: t + 1 + g.rnd() * 1.5, x: a.px, y: a.py, depth: a.depth });
    }
    if (g.late.length) g.late = g.late.filter((l) => { if (t < l.at) return true; const d = g.rnd() * TAU; g.neutrons.push({ x: l.x, y: l.y, ux: Math.cos(d), uy: Math.sin(d), left: p.far, depth: l.depth, from: -1, turns: p.bounce, slow: true }); return false; });
    const l = g.neutrons, h = g.hand, h2 = h && p.twin ? { x: g.W - h.x, y: h.y } : null, r1 = p.reach * p.reach; let keep = 0;
    for (let k = 0; k < l.length; k++) {
      const b = l[k]; let go = half, free = 0; b.held = false;
      if (h) { if ((b.x - h.x) ** 2 + (b.y - h.y) ** 2 < r1 || (h2 && (b.x - h2.x) ** 2 + (b.y - h2.y) ** 2 < r1)) { // in the water under the finger: slower, not tiring, and bent to the nearest atom
        go *= 0.72; free = p.pull; b.held = true; const a = nearest(g, b.x, b.y, 15 + p.reach * 0.3); if (a) { const ex = a.px - b.x, ey = a.py - b.y, d = Math.hypot(ex, ey) || 1, q = Math.min(1, p.pull * 9 * DT); b.ux += (ex / d - b.ux) * q; b.uy += (ey / d - b.uy) * q; const m = Math.hypot(b.ux, b.uy) || 1; b.ux /= m; b.uy /= m; } } }
      b.x += b.ux * go; b.y += b.uy * go; b.left -= go * (1 - Math.min(0.8, free)); let gone = b.left <= 0;
      if (b.x < 1 || b.x > g.W - 1 || b.y < 1 || b.y > g.H - 1) { if (b.turns > 0) { b.turns--; b.left = Math.max(b.left, p.far * 0.6); if (b.x < 1 || b.x > g.W - 1) { b.ux = b.x < 1 ? Math.abs(b.ux) : -Math.abs(b.ux); b.x = clamp(b.x, 1, g.W - 1); } if (b.y < 1 || b.y > g.H - 1) { b.uy = b.y < 1 ? Math.abs(b.uy) : -Math.abs(b.uy); b.y = clamp(b.y, 1, g.H - 1); } } else gone = true; }
      if (!gone) { const a = around(g, b.x, b.y, HIT, (c) => !c.split && !c.hit && !c.brew && c.i !== b.from && (c.px - b.x) ** 2 + (c.py - b.y) ** 2 <= HIT * HIT); if (a) { if (a.thor) { a.brew = t; gone = true; } else if (a.grey && p.breed && g.rnd() < p.breed) { a.grey = false; a.arms = 3; a.born = t; gone = true; } else { a.hit = t; a.by = b.from; a.depth = b.depth + 1; a.wait = a.grey ? 0 : 0.09; g.pending++; gone = true; } } }
      if (!gone) l[keep++] = b;
    }
    l.length = keep; const was = g.live; g.live = keep > 0 || g.pending > 0 || g.late.length > 0;
    if (g.live) { g.liveFor += DT; g.longest = Math.max(g.longest, g.liveFor); } else if (was) { g.deep = 0; g.liveFor = 0; }
    if (p.limit && g.fired && t - g.began >= p.limit) { g.over = true; g.full = g.live; }
    if (g.fired && !g.live && (g.shots <= 0 || !g.atoms.some((a) => !a.split && !a.grey && (!a.thor || a.brew)))) g.over = true;
  }
  function run(g, dt) { g.acc += Math.min(dt, 0.1); while (g.acc >= DT - 1e-9 && !g.over) { g.acc -= DT; tick(g); } }

  /* ---------- upgrades: what each level gives and costs ---------- */
  // v(level) is the value, c the first price, g how fast the price grows, max the last level, at how many countries lit it opens
  const T = {
    atoms: { max: 6, c: 6, g: 2.1, v: (l) => [20, 26, 33, 41, 50, 60, 72][l], at: 0, till: 2 },
    water: { max: 8, c: 12, g: 2.7, v: (l) => 13 + 2.6 * l, at: 0 },
    range: { max: 8, c: 15, g: 2.8, v: (l) => 27 + 1.9 * l, at: 0 },
    shots: { max: 4, c: 30, g: 5.5, v: (l) => 2 + l, at: 0 },
    third: { max: 8, c: 40, g: 3, v: (l) => 0.15 + 0.065 * l, at: 0 },
    turbine: { max: 99, c: 20, g: 1.5, v: (l) => Math.pow(1.2, l), at: 0 },
    bonus: { max: 10, c: 400, g: 3.6, v: (l) => 0.05 + 0.015 * l, at: 1 },
    mine: { max: 14, c: 900, g: 2.05, v: (l) => 72 * Math.pow(1.115, l), at: 2 },
    mill: { max: 4, c: 1500, g: 9, v: (l) => 84 * Math.pow(1.42, l), at: 2 },
    enrich: { max: 4, c: 2200, g: 9, v: (l) => 92 * Math.pow(1.42, l), at: 2 },
    rods: { max: 4, c: 3000, g: 9, v: (l) => 100 * Math.pow(1.42, l), at: 2 },
    refuel: { max: 10, c: 12000, g: 3.4, v: (l) => (l ? +(0.8 + 0.8 * l).toFixed(1) : 0), at: 5 },
    cooling: { max: 6, c: 30000, g: 6.5, v: (l) => 18 + 3 * l, at: 8 },
    surge: { max: 6, c: 30000, g: 5, v: (l) => (l ? +(1.4 + 0.6 * l).toFixed(1) : 0), at: 11 },
    thorium: { max: 6, c: 350000, g: 4, v: (l) => (l ? 0.004 + 0.008 * l : 0), at: 16 },
    twin: { max: 4, c: 2e6, g: 4.5, v: (l) => (l ? +(0.1 + 0.2 * l).toFixed(1) : 0), at: 21 }
  };
  const CHAIN = ['mine', 'mill', 'enrich', 'rods'], FULL = 320, FIRST = 520;
  const fresh0 = (seed) => ({ v: 1, seed: seed || 'a', e: 0, runs: 0, play: 0, lv: {}, lit: [], gifts: {}, here: null, got: 0, avg: 0, best: 0, deep: 0, news: null, next: 0, mods: null, old: [], dare: null, usual: { top: 0, count: 0, riches: 0 } });
  const lvl = (S, k) => S.lv[k] || 0, has = (S, k) => S.gifts[k] || 0, val = (S, k) => T[k].v(lvl(S, k));
  // the value of a track with the player's gifts on top, as it counts in the core
  const real = (S, k, l) => { const v = T[k].v(l); return k === 'shots' ? v + has(S, 'shot') : k === 'cooling' ? v + 3 * has(S, 'time') : k === 'water' ? v * (1 + 0.25 * has(S, 'wide')) : k === 'bonus' ? v + 0.02 * has(S, 'steps') : k === 'turbine' ? v * Math.pow(1.12, has(S, 'heat')) : v; }, now = (S, k) => real(S, k, lvl(S, k));
  const cost = (S, k) => (lvl(S, k) >= T[k].max ? Infinity : Math.round(T[k].c * Math.pow(T[k].g, lvl(S, k)) * Math.pow(0.86, has(S, 'deal'))));
  const open = (S, k) => S.lit.length >= T[k].at && !(T[k].till != null && S.lit.length >= T[k].till);
  const slowest = (S) => CHAIN.reduce((a, b) => (val(S, b) < val(S, a) ? b : a));
  const load = (S) => (S.lit.length >= T.mine.at ? Math.min(FULL, Math.floor(val(S, slowest(S)))) : val(S, 'atoms'));
  const buy = (S, k) => { const c = cost(S, k); if (!open(S, k) || S.e < c) return false; S.e -= c; S.lv[k] = lvl(S, k) + 1; return true; };

  /* ---------- the world: countries, what is odd about each core, and the gift for lighting it ---------- */
  const TWIST = {
    still: {}, rise: { move: 'rise' }, breathe: { move: 'breathe' }, lanes: { move: 'lanes' }, tight: { room: 270, far: 0.84 }, wide: { room: 500, far: 1.16 },
    heavy: { grey: 0.22, far: 1.35 }, gas: { reach: 0.68, far: 1.4 }, fast: { speed: 1.45, grey: 0.3, breed: 0.6 }
  };
  const GIFT = { reflect: 2, late: 2, four: 3, breed: 1, shot: 3, wide: 2, strong: 2, deal: 3, grid: 3, heat: 99, steps: 3, source: 2, time: 2, dense: 2, rich: 3 };
  let world = []; // { id, name, n, mw, twist }, smallest first
  const setWorld = (list) => { const turn = ['still', 'breathe', 'lanes', 'tight', 'wide']; let k = 0; world = list.slice().sort((a, b) => a.n - b.n || a.mw - b.mw).map((c) => { const t = c.type; return { id: c.id, name: c.name, n: c.n, mw: c.mw, twist: t === 'PHWR' ? 'heavy' : t === 'GCR' ? 'gas' : t === 'BWR' ? 'rise' : t === 'FBR' ? 'fast' : turn[k++ % 5] }; }); return world; };
  function offers(S) { // the three smallest countries still dark, each with a gift of its own
    const left = world.filter((c) => !S.lit.includes(c.id)).slice(0, 3); if (!left.length) return []; const rnd = dice(S.seed + 'offer' + S.lit.length), mid = left.map((c) => c.mw).sort((a, b) => a - b)[left.length >> 1];
    const pool = Object.keys(GIFT).filter((g) => has(S, g) < GIFT[g] && (g !== 'grid' || S.lit.length > 1) && (g !== 'time' || S.lit.length > 4) && (g !== 'breed' || load(S) < 280));
    return left.map((c) => { const gift = pool.splice((rnd() * pool.length) | 0, 1)[0] || 'heat'; return { id: c.id, twist: c.twist, gift, need: Math.round(need(S.lit.length) * clamp(Math.sqrt(c.mw / mid), 0.75, 1.35)) }; });
  }
  const choose = (S, i) => { const o = offers(S)[i]; if (!o || S.here) return false; S.here = o; S.got = 0; return true; };

  /* ---------- news: something happens in the world, with two answers ---------- */
  // each answer changes the next runs: x multiplies, add adds; now pays (or costs) that many average runs at once
  const NEWS = {
    drought: { a: { x: { reach: 0.55, worth: 1.1 } }, b: { now: -0.3 } },
    cold: { a: { x: { worth: 1.45, limit: 0.6 } }, b: { x: { combo: 1.35 } } },
    flood: { a: { x: { n: 0.62 } }, b: { now: -1.1 }, at: 2 },
    outage: { a: { add: { shots: -2 }, x: { worth: 1.12 } }, b: { add: { shots: 1 } }, fits: (S) => now(S, 'shots') >= 4 },
    warheads: { a: { add: { three: 0.3 }, x: { worth: 1.2 } }, b: { now: 1.2 } },
    wind: { a: { x: { worth: 0.82, n: 1.35 } }, b: { x: { worth: 1.15, n: 0.85 } }, at: 2, fits: (S) => load(S) * 1.35 <= FULL },
    uprate: { a: { x: { speed: 1.35, worth: 1.15, pull: 0.5 } }, b: {} },
    ship: { a: { x: { refuel: 0.4, worth: 1.1 } }, b: { now: -0.7 }, at: 6, fits: (S) => lvl(S, 'refuel') > 0 }
  };
  const EVERY = 7, LAST = 4;
  function draw(S) { // called after a run: is there news?
    if (S.news || S.mods || S.lit.length < 2 || !S.here || S.runs < S.next) return null; const rnd = dice(S.seed + 'news' + S.runs), l = Object.keys(NEWS).filter((k) => S.lit.length >= (NEWS[k].at || 0) && !S.old.includes(k) && (!NEWS[k].fits || NEWS[k].fits(S)));
    S.news = l[(rnd() * l.length) | 0]; S.old = S.old.concat(S.news).slice(-4); return S.news;
  }
  const price = (S, w) => Math.round((NEWS[S.news][w].now || 0) * S.avg); // below zero: what the answer costs
  function answer(S, w) { const n = NEWS[S.news]; if (!n || S.e + price(S, w) < 0) return false; const o = n[w]; S.e += price(S, w); if (o.x || o.add) S.mods = { id: S.news, w, left: LAST }; S.news = null; S.next = S.runs + EVERY; return true; }

  /* ---------- dares: one small aim at a time, a little above what the player usually does ---------- */
  const DARE = { chain: (S) => Math.max(8, Math.ceil(S.usual.top * 1.2)), rich: (S) => { const p = core(S), n = Math.max(2, Math.ceil(S.usual.riches * 1.25)); return p.refuel ? n : n <= p.rich ? n : 0; }, late: (S) => Math.max(6, Math.ceil(S.usual.top * 0.8)), count: (S) => { const p = core(S), n = Math.ceil(S.usual.count * 1.2); return p.refuel ? n : Math.min(n, Math.floor(p.n * 0.7)); } }, PAYS = 2, TRIES = 8;
  const dareAt = (S, g) => (!S.dare ? 0 : S.dare.k === 'chain' ? g.top : S.dare.k === 'rich' ? g.riches : S.dare.k === 'late' ? g.richAt : g.count);
  function dare(S) { if (!S.start || S.runs < 12) return null; const rnd = dice(S.seed + 'dare' + S.runs), l = Object.keys(DARE).filter((k) => (!S.dare || k !== S.dare.k) && DARE[k](S) > 0), k = l[(rnd() * l.length) | 0]; S.dare = { k, n: DARE[k](S), tries: TRIES }; return S.dare; }

  /* ---------- from upgrades, gifts, country and news to the core of the next run ---------- */
  function core(S) {
    const l = S.lit.length, p = { n: load(S), three: val(S, 'third'), four: 0.14 * has(S, 'four'), far: val(S, 'range'), reach: now(S, 'water'), pull: 0.35 + 0.05 * lvl(S, 'water') + 0.12 * has(S, 'strong'), shots: now(S, 'shots'), combo: now(S, 'bonus'), worth: now(S, 'turbine'), refuel: open(S, 'refuel') ? val(S, 'refuel') : 0, limit: now(S, 'cooling'), surge: open(S, 'surge') ? val(S, 'surge') : 0, thorium: open(S, 'thorium') ? val(S, 'thorium') : 0, twin: open(S, 'twin') ? val(S, 'twin') : 0, speed: 50, bounce: has(S, 'reflect'), late: 0.2 * has(S, 'late'), breed: has(S, 'breed'), source: 4 * has(S, 'source'), room: 372 * Math.pow(0.88, has(S, 'dense')), grey: 0 };
    const w = S.here && TWIST[S.here.twist]; if (w) { if (w.move) p.move = w.move; if (w.room) p.room *= w.room / 372; if (w.grey) p.grey = w.grey; if (w.breed) p.breed = Math.max(p.breed, w.breed); if (w.far) p.far *= w.far; if (w.reach) p.reach *= w.reach; if (w.speed) p.speed *= w.speed; }
    if (S.mods) { const o = NEWS[S.mods.id][S.mods.w]; for (const k in o.x || {}) p[k] *= o.x[k]; for (const k in o.add || {}) p[k] += o.add[k]; }
    p.n = Math.min(FULL, Math.round(p.n * (has(S, 'breed') ? 1.1 : 1))); p.rich = 1 + Math.round(p.n / 80) + has(S, 'rich'); p.pay = 5 + p.n * 0.11; p.shots = Math.max(1, p.shots); p.pull = Math.min(1, p.pull); p.three = Math.min(0.95, p.three); return p;
  }
  // what one country asks for, by how many are lit already: written by scripts/balance-yellowcake.mjs from simulated games
  const NEEDS = /*needs*/[850,1900,3800,6800,13000,21000,32000,48000,73000,110000,170000,250000,350000,500000,740000,1100000,1500000,2000000,2800000,4000000,5800000,8000000,11000000,15000000,21000000,29000000,38000000,48000000,63000000,82000000,100000000,120000000]/*end*/;
  const need = (step) => NEEDS[Math.min(step, NEEDS.length - 1)] || 1;
  // the end of a run: energy in the bank and on the bar. A country that is full is lit, and its gift is the player's
  function finish(S, g) {
    const e = Math.round(g.energy), out = { e, best: e > S.best && S.runs > 0, from: S.got }; S.runs++; S.play += Math.round(g.t); S.e += e; S.best = Math.max(S.best, e); S.deep = Math.max(S.deep, g.top); S.avg = S.avg ? S.avg * 0.7 + e * 0.3 : e; if (S.mods && --S.mods.left <= 0) { S.mods = null; S.next = S.runs + EVERY - LAST; }
    if (S.dare) { if (dareAt(S, g) >= S.dare.n) { out.dare = Math.round(PAYS * S.avg); S.e += out.dare; S.dares = (S.dares || 0) + 1; dare(S); } else if (--S.dare.tries <= 0) dare(S); }
    const u = S.usual, mix = u.top ? 0.75 : 0; u.top = u.top * mix + g.top * (1 - mix); u.count = u.count * mix + g.count * (1 - mix); u.riches = u.riches * mix + g.riches * (1 - mix); if (!S.dare) dare(S);
    const need = S.start ? (S.here ? S.here.need : 0) : FIRST; if (!need) return out; S.got += e; out.need = need; out.to = Math.min(S.got, need);
    if (S.got >= need) { if (!S.start) { S.start = true; out.lit = 'chicago'; } else { out.lit = S.here.id; out.gift = S.here.gift; S.lit.push(S.here.id); S.gifts[out.gift] = has(S, out.gift) + 1; S.here = null; if (world.every((c) => S.lit.includes(c.id))) { S.done = S.done || S.runs; out.done = true; } } S.got = 0; }
    return out;
  }
  // power from the lit countries while nobody plays: with all of them lit, a full day is worth eight average runs
  const DAY = 1440, perMinute = (S) => (S.avg * 8 * S.lit.length * (1 + 0.5 * has(S, 'grid'))) / (DAY * Math.max(1, world.length));
  const away = (S, ms) => Math.round(perMinute(S) * clamp(ms / 60000, 0, DAY));

  // a save from another version, another device or a torn paste: what is not understood is dropped, the rest is kept
  function tidy(s) {
    if (!s || typeof s !== 'object' || s.v !== 1 || !Array.isArray(s.lit)) return null; const o = fresh0(String(s.seed || 'a')), num = (v, d) => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : d), whole = (v) => Math.floor(num(v, 0)), obj = (v) => (v && typeof v === 'object' ? v : {});
    for (const k of ['e', 'runs', 'play', 'got', 'avg', 'best', 'deep', 'next', 'dares', 'done', 'idle', 'at', 'born']) if (s[k] != null) o[k] = num(s[k], 0); o.start = !!s.start; o.lit = [...new Set(s.lit.filter((x) => typeof x === 'string'))]; o.old = (Array.isArray(s.old) ? s.old : []).filter((k) => NEWS[k]);
    for (const k in T) if (whole(obj(s.lv)[k])) o.lv[k] = Math.min(T[k].max, whole(s.lv[k])); for (const k in GIFT) if (whole(obj(s.gifts)[k])) o.gifts[k] = Math.min(GIFT[k], whole(s.gifts[k]));
    const h = s.here; if (h && typeof h.id === 'string' && TWIST[h.twist] && GIFT[h.gift] && num(h.need, 0) > 0) o.here = { id: h.id, twist: h.twist, gift: h.gift, need: h.need };
    if (typeof s.news === 'string' && NEWS[s.news]) o.news = s.news; const m = s.mods; if (m && NEWS[m.id] && (m.w === 'a' || m.w === 'b') && whole(m.left)) o.mods = { id: m.id, w: m.w, left: Math.min(LAST, whole(m.left)) }; const d = s.dare; if (d && DARE[d.k] && whole(d.n)) o.dare = { k: d.k, n: whole(d.n), tries: Math.min(TRIES, whole(d.tries) || 1) }; for (const k in o.usual) o.usual[k] = num(obj(s.usual)[k], 0); return o;
  }

  root.YC = { DT, R, HIT, FULL, FIRST, EVERY, LAST, dice, clamp, start, nearest, shoot, tick, run, T, CHAIN, TWIST, GIFT, NEWS, NEEDS, cost, open, val, slowest, load, buy, fresh: fresh0, core, setWorld, world: () => world, offers, choose, draw, answer, price, dareAt, PAYS, finish, perMinute, away, tidy, real, surge, TURN };
})(typeof window !== 'undefined' ? window : globalThis);
