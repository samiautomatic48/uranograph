/* The rules of Split (/play/split/). No drawing here, so the page and scripts/test-site.mjs run the same code.
   A core is a honeycomb of cells. A fuel atom has arms: the ways its neutrons fly when it splits. A neutron flies straight
   until it meets an atom and splits it, meets an absorber and is lost, or runs out of range. Atoms turn by sixths.
   The level is solved when the first atom sets off all the others.
   Every level is made from a real reactor: its name seeds the dice, its size sets the number of atoms, its type sets the rules. */
(function (root) {
  'use strict';
  // cells use doubled columns: x and y are both even or both odd. The six ways out, clockwise from the right.
  const DIR = [[2, 0], [1, 1], [-1, 1], [-2, 0], [-1, -1], [1, -1]], key = (x, y) => x + ',' + y;
  const SIZES = [[4, 5], [5, 5], [5, 6], [5, 7], [6, 7], [6, 8], [6, 9], [7, 9], [7, 10], [7, 11], [7, 12]];
  // far: how many cells a neutron can cross. Ordinary water soon swallows it, and boiling water, thinned by steam, a little
  // later; heavy water and graphite let it fly.
  const KIND = {
    water: { far: 2, thru: false },
    boiling: { far: 3, thru: false },
    heavy: { far: 12, thru: false },
    graphite: { far: 12, thru: false },
    fast: { far: 12, thru: true }, // no water to slow it: a neutron splits an atom and flies on
  };
  const kindOf = (type) => { const t = String(type).replace(/^SMR-/, ''); return /^(PHWR|HWLWR|HWGCR|SGHWR)$/.test(t) ? 'heavy' : /^(GCR|LWGR|HTGR|SGR)$/.test(t) ? 'graphite' : t === 'FBR' ? 'fast' : /BWR$/.test(t) ? 'boiling' : 'water'; };

  function dice(text) {
    let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function cellsOf(W, H) { // a pressure vessel: straight sides, rounded ends
    const out = []; for (let y = 0; y < H; y++) for (let x = y % 2; x <= 2 * (W - 1); x += 2) { const end = Math.min(y, H - 1 - y), cut = Math.max(0, Math.ceil((W - 1) / 2) - end); if (Math.abs(x - (W - 1)) <= W - 1 - cut) out.push([x, y]); }
    return out;
  }
  const atomsFor = (mw) => { const t = Math.max(0, Math.min(1, (mw - 30) / 1630)); return Math.round(5 + 25 * Math.pow(t, 0.85)); };

  // One try at a level: grow a chain from the first atom, so there is always an answer, then give every atom a turn.
  function attempt(rnd, n, kind, tight) {
    const { far } = KIND[kind], size = SIZES.find(([w, h]) => cellsOf(w, h).length >= n * 1.7 + 3) || SIZES[SIZES.length - 1], [W, H] = size, cells = cellsOf(W, H), inside = new Set(cells.map((c) => key(c[0], c[1])));
    const at = new Map(), water = new Set(), atoms = [], put = (x, y, up) => { const a = { i: atoms.length, x, y, out: [], up }; atoms.push(a); at.set(key(x, y), a); return a; };
    const low = cells.filter((c) => c[1] >= H - 2), first = low[(rnd() * low.length) | 0]; put(first[0], first[1], null);
    for (let miss = 0; atoms.length < n && miss < 4000;) {
      const p = rnd() < 0.62 ? atoms[atoms.length - 1 - ((rnd() * Math.min(3, atoms.length)) | 0)] : atoms[(rnd() * atoms.length) | 0], d = (rnd() * 6) | 0;
      if (p.out.length >= (rnd() < 0.3 ? 3 : 2) || p.out.includes(d)) { miss++; continue; }
      const k = far > 2 && rnd() < 0.45 ? 2 + ((rnd() * 3) | 0) : rnd() < 0.3 ? 2 : 1, path = []; let ok = k <= far;
      for (let s = 1; s <= k && ok; s++) { const c = key(p.x + DIR[d][0] * s, p.y + DIR[d][1] * s); if (!inside.has(c) || at.has(c) || (s === k && water.has(c))) ok = false; else path.push(c); }
      if (!ok) { miss++; continue; }
      p.out.push(d); path.slice(0, -1).forEach((c) => water.add(c)); put(p.x + DIR[d][0] * k, p.y + DIR[d][1] * k, p);
    }
    if (atoms.length < n) return null;
    // arms: the ones the answer needs, one for an atom that needs none, and a few spare
    for (const a of atoms) { a.need = a.out.slice(); const spare = a.need.length ? rnd() < (1 - tight) * 0.5 : false; if (!a.need.length || spare) { const free = [0, 1, 2, 3, 4, 5].filter((d) => !a.out.includes(d)); a.out.push(free[(rnd() * free.length) | 0]); } }
    // absorbers go where they cannot spoil the answer
    const rest = cells.filter(([x, y]) => !at.has(key(x, y)) && !water.has(key(x, y))), walls = [], want = Math.round(rest.length * (kind === 'heavy' ? 0.55 : 0.4) * (n > 8 ? 1 : 0.5)); // natural uranium has more that only swallows
    while (walls.length < want && rest.length) walls.push(rest.splice((rnd() * rest.length) | 0, 1)[0]);
    return { W, H, kind, cells, walls, atoms };
  }

  const turned = (a, by) => a.arms.map((d) => (d + by) % 6);
  function trace(level, turn) { // who splits, in what order, and where each neutron ends
    const { far, thru } = KIND[level.kind], hit = new Map([[0, 0]]), queue = [0], rays = [];
    while (queue.length) {
      const i = queue.shift(), a = level.atoms[i], step = hit.get(i);
      for (const d of turned(a, turn[i])) {
        let x = a.x, y = a.y, end = 'lost', s = 0; const met = [];
        while (s < far) { x += DIR[d][0]; y += DIR[d][1]; s++; const c = key(x, y); if (!level.inside.has(c)) { end = 'out'; break; } if (level.wall.has(c)) { end = 'wall'; break; } const b = level.at.get(c); if (b == null) continue; met.push([b, s]); if (!hit.has(b)) { hit.set(b, step + 1); queue.push(b); } if (!thru) { end = 'atom'; break; } }
        rays.push({ from: i, d, len: s, end, met, step });
      }
    }
    return { lit: hit, rays, done: hit.size === level.atoms.length };
  }

  function make(id, mw, type) {
    const kind = kindOf(type), n = atomsFor(mw), tight = Math.min(1, (n - 5) / 20);
    for (let round = 0; ; round++) {
      const rnd = dice(id + ':' + round), g = attempt(rnd, n, kind, tight); if (!g) { if (round > 400) throw new Error('No level for ' + id); continue; }
      const level = { id, kind, W: g.W, H: g.H, cells: g.cells, walls: g.walls, inside: new Set(g.cells.map((c) => key(c[0], c[1]))), wall: new Set(g.walls.map((c) => key(c[0], c[1]))), at: new Map(g.atoms.map((a) => [key(a.x, a.y), a.i])) };
      const start = g.atoms.map(() => (rnd() * 6) | 0);
      // arms as they lie when the level opens; `answer` is how far to turn each one from there
      level.atoms = g.atoms.map((a, i) => ({ x: a.x, y: a.y, arms: a.out.map((d) => (d + start[i]) % 6).sort(), need: a.need })); level.answer = start.map((s) => (6 - s) % 6);
      const zero = g.atoms.map(() => 0), fits = (i, by) => { const have = turned(level.atoms[i], by); return level.atoms[i].need.every((d) => have.includes(d)); };
      level.par = level.atoms.filter((a, i) => a.need.length && !fits(i, 0)).length; level.fits = fits;
      const opening = trace(level, zero); if (opening.lit.size > Math.max(2, n * 0.45) || level.par < Math.min(3, n - 3) || !trace(level, level.answer).done) continue;
      return level;
    }
  }
  // the next thing to put right: of the split atoms that do not point where the answer needs them, the one whose turn
  // leaves the most atoms split, so a hint seldom undoes what the player has built
  const fix = (level, turn, i) => { let by = 1; while (by < 6 && !level.fits(i, (turn[i] + by) % 6)) by++; return by; };
  function hint(level, turn) {
    let best = -1, most = -1; for (const i of trace(level, turn).lit.keys()) { if (!level.atoms[i].need.length || level.fits(i, turn[i])) continue; const t = turn.slice(); t[i] = (t[i] + fix(level, turn, i)) % 6; const n = trace(level, t).lit.size; if (n > most) { most = n; best = i; } }
    return best >= 0 ? best : level.atoms.findIndex((a, i) => a.need.length && !level.fits(i, turn[i]));
  }
  // what the first thing in the way of a neutron is, for a player who cannot see the board
  function meets(level, i, d) {
    const a = level.atoms[i]; let x = a.x, y = a.y; for (let s = 0; s < KIND[level.kind].far; s++) { x += DIR[d][0]; y += DIR[d][1]; const c = key(x, y); if (!level.inside.has(c)) return 'edge'; if (level.wall.has(c)) return 'block'; if (level.at.has(c)) return 'atom'; } return 'nothing';
  }
  // The fewest atoms anyone needs to turn, near enough: a wide search, run when the site is built. The answer a level grows
  // from is often not the shortest, so the number to aim for comes from here.
  function fewest(level, wide) {
    const n = level.atoms.length, full = n === 32 ? -1 : (1 << n) - 1, far = KIND[level.kind], reach = level.atoms.map((a) => [0, 1, 2, 3, 4, 5].map((d) => { let m = 0, x = a.x, y = a.y; for (let s = 0; s < far.far; s++) { x += DIR[d][0]; y += DIR[d][1]; const c = key(x, y); if (!level.inside.has(c) || level.wall.has(c)) break; const b = level.at.get(c); if (b == null) continue; m |= 1 << b; if (!far.thru) break; } return m; }));
    const mask = level.atoms.map((a, i) => [0, 1, 2, 3, 4, 5].map((t) => a.arms.reduce((m, d) => m | reach[i][(d + t) % 6], 0))), count = (v) => { let c = 0; while (v) { v &= v - 1; c++; } return c; };
    const run = (t) => { let lit = 1, todo = 1; while (todo) { const b = todo & -todo, i = 31 - Math.clz32(b); todo ^= b; const more = mask[i][t[i]] & ~lit; lit |= more; todo |= more; } return lit; };
    let front = [{ t: level.atoms.map(() => 0), moved: 0, lit: 0 }]; front[0].lit = run(front[0].t); if (front[0].lit === full) return 0;
    for (let k = 1; k <= level.par; k++) {
      const next = new Map(); for (const s of front) for (let i = 0; i < n; i++) { if (!(s.lit >> i & 1) || s.moved >> i & 1) continue; for (let r = 1; r < 6; r++) { const t = s.t.slice(); t[i] = r; const lit = run(t); if (lit === full) return k; const id = t.join(''); if (!next.has(id)) next.set(id, { t, moved: s.moved | 1 << i, lit, v: count(lit) + 0.45 * count(lit & ~(s.moved | 1 << i)) }); } }
      front = [...next.values()].sort((a, b) => b.v - a.v).slice(0, wide); if (!front.length) break;
    }
    return level.par;
  }
  const stars = (moves, par, helped) => (helped ? Math.min(2, moves <= par * 1.6 ? 2 : 1) : moves <= par ? 3 : moves <= Math.ceil(par * 1.6) ? 2 : 1);

  // The order to play in: small reactors first, the rarer kinds spread evenly through the ordinary ones, and never the same
  // country twice running while there is a choice.
  function journey(list) {
    const all = list.slice().sort((a, b) => a.mw - b.mw || (a.id < b.id ? -1 : 1)), plain = all.filter((r) => kindOf(r.type) === 'water'), rare = all.filter((r) => kindOf(r.type) !== 'water'), share = rare.length / all.length, out = [];
    let used = 0; const take = (pool, look, last) => { const k = pool.slice(0, look).findIndex((r) => !last.includes(r.country)); return k < 0 ? null : pool.splice(k, 1)[0]; };
    while (plain.length || rare.length) {
      const last = out.slice(-3).map((r) => r.country), due = used < Math.floor(share * (out.length + 1)); let r = due ? take(rare, 30, last) || take(rare, 99, last.slice(-1)) : null; if (r) used++;
      if (!r) r = take(plain, 45, last); if (!r && (r = take(rare, 99, last))) used++; if (!r) { r = (plain.length ? plain : rare).shift(); if (kindOf(r.type) !== 'water') used++; } out.push(r);
    }
    return out;
  }
  root.SplitCore = { DIR, KIND, kindOf, atomsFor, make, trace, turned, hint, fix, meets, fewest, stars, journey, dice };
})(typeof window !== 'undefined' ? window : globalThis);
