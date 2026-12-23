/* The sums behind "Hold it at critical" (/play/reactor/). No drawing here, so the same code runs in the page and in
   scripts/build-reactor.mjs, which checks it against the textbook answer every time the site is built.
   Point kinetics: one number for the power of the whole core, six groups of late neutrons, one fuel temperature.
   Power 1 = 100%. Reactivity is written in units of "beta", the share of neutrons that arrive late. */
(function (root) {
  'use strict';
  // Late neutrons after uranium-235 splits: half-life in seconds, and share of all neutrons.
  // US Department of Energy, DOE-HDBK-1019/2-93, Reactor Theory (Reactor Operations), table 1.
  const GROUPS = [[55.6, 0.00021], [22.7, 0.00141], [6.22, 0.00127], [2.3, 0.00255], [0.61, 0.00074], [0.23, 0.00027]];
  const BETA = GROUPS.reduce((a, g) => a + g[1], 0), LAM = GROUPS.map((g) => Math.LN2 / g[0]), B = GROUPS.map((g) => g[1]);
  const GEN = 1e-4;            // seconds from one split to the next, thermal reactor, order of magnitude
  // Set for play, not taken from a real plant:
  const WORTH = 0.95 * BETA;   // pull of all the rods, fully in to fully out: gentle, so 45% to 120% power is a third of the travel
  const BEND = 0.25;           // how much more the rods do in the middle of the core than at the ends
  const HEAT = 0.5 * BETA;     // how much 100% power, once the fuel is hot, holds the reaction back
  const TAU = 6;               // seconds for the fuel to warm up or cool down
  const LIMIT = 1.5;           // above this power the rods drop by themselves
  const COLD = 0.11 * BETA;    // a splash of colder water
  const STOP = 1.3;            // the drive stops pulling the rods at this power
  const DT = 1 / 240, FLOOR = 0.002;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const room = (n) => clamp((STOP - n) * 0.8, 0, 0.45) * BETA;         // the most push the drive will pull for at this power: a careless pull climbs and settles
  const curve = (z) => z - (BEND * Math.sin(2 * Math.PI * z)) / (2 * Math.PI);
  const HOME = 0.6, S0 = curve(HOME) - HEAT / WORTH;                  // at HOME the reactor is steady at 100%

  function create() {
    const s = { n: 1, T: 1, C: B.map((b, i) => b / (GEN * LAM[i])), z: HOME, want: HOME, late: true, heat: true, hold: 1, cold: 0, coldT: 0, trip: false, trips: 0, blocked: false, t: 0, acc: 0 };
    const rods = (z) => WORTH * (curve(z) - S0);
    s.push = (z) => rods(z == null ? s.z : z) - HEAT * (s.heat ? s.T : s.hold) + s.cold; // reactivity now
    s.k = () => 1 / (1 - s.push());                                                       // new splits per split
    s.store = () => { let a = 0, b = 0; for (let i = 0; i < 6; i++) { a += s.C[i]; b += B[i] / (GEN * LAM[i]); } return a / b; };
    s.setLate = (on) => { s.late = on; if (on) s.C = B.map((b, i) => (b * s.n) / (GEN * LAM[i])); };
    s.setHeat = (on) => { if (!on) s.hold = s.T; s.heat = on; };
    s.splash = () => { s.coldT = 6; };
    function tick() {
      // rods: they follow the hand, at a limited speed, and fall fast after a trip
      if (s.trip) { s.want = 0; s.z = Math.max(0, s.z - 2.6 * DT); if (s.z === 0 && s.n < 0.75) s.trip = false; } else {
        const d = s.want - s.z, v = Math.max(-0.9, Math.min(0.8, d * 14)); let z = s.z + v * DT; s.blocked = false;
        if (v > 0 && s.push(z) > room(s.n)) { z = s.z; s.want = Math.min(s.want, z + 0.03); s.blocked = d > 0.02; } // the hand cannot run ahead of rods that have stopped
        s.z = Math.max(0, Math.min(1, z));
      }
      s.coldT = Math.max(0, s.coldT - DT); s.cold = COLD * Math.sin((Math.PI * s.coldT) / 6) ** 2;
      const r = s.push();
      if (s.late) { // backward Euler, solved exactly
        let q = 0, k = 0; for (let i = 0; i < 6; i++) { const e = 1 / (1 + DT * LAM[i]); q += LAM[i] * s.C[i] * e; k += (LAM[i] * B[i] * DT * e) / GEN; }
        s.n = (s.n + DT * q) / (1 - DT * ((r - BETA) / GEN + k));
        for (let i = 0; i < 6; i++) s.C[i] = (s.C[i] + (DT * B[i] * s.n) / GEN) / (1 + DT * LAM[i]);
      } else s.n *= Math.exp((r / GEN) * DT);
      s.n = Math.max(FLOOR, Math.min(20, s.n));
      s.T += ((s.n - s.T) * DT) / TAU; s.t += DT;
      if (s.n > LIMIT && !s.trip) { s.trip = true; s.trips++; }
    }
    // move on by `dt` seconds of real time; `each` is called after every small step
    s.step = (dt, each) => { s.acc += dt; while (s.acc >= DT - 1e-9) { s.acc -= DT; tick(); if (each) each(s); } };
    return s;
  }

  // Seconds for power to double after a steady push `rho`, with and without the late neutrons (the inhour equation).
  function doubling(rho, late) {
    if (!late) return (Math.LN2 * GEN) / rho;
    let lo = 1e-9, hi = 1e6; const f = (w) => rho - w * GEN - B.reduce((a, b, i) => a + (b * w) / (w + LAM[i]), 0);
    for (let i = 0; i < 200; i++) { const m = Math.sqrt(lo * hi); if (f(m) > 0) lo = m; else hi = m; }
    return Math.LN2 / lo;
  }

  /* ---------- the 60-second run ---------- */
  const LEN = 60, HALF = 0.07;
  const rng = (seed) => { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  // The band to follow: levels joined by smooth ramps. The same number always gives the same band.
  function course(seed) {
    const r = rng(Math.imul(seed, 7919) + 13); let t = 4 + r() * 1.5, v = 1; const legs = [];
    while (t < LEN - 5) {
      const up = v < 0.62 ? true : v > 1.02 ? false : r() < 0.5; let to = v + (up ? 1 : -1) * (0.18 + r() * 0.34); to = Math.round(Math.max(0.45, Math.min(1.2, to)) * 20) / 20;
      const span = 1.5 + Math.abs(to - v) * 4 + r() * 1.5; legs.push({ t, end: t + span, from: v, to }); t += span + 1.2 + r() * 2.2; v = to;
    }
    const at = (x) => { let y = 1; for (const l of legs) { if (x < l.t) break; const u = Math.min(1, (x - l.t) / (l.end - l.t)); y = l.from + (l.to - l.from) * u * u * (3 - 2 * u); } return y; };
    const cold = [16 + r() * 8, 36 + r() * 10]; // when a splash of cold water arrives
    return { seed, legs, cold, at };
  }
  const tenth = (v) => Math.round(v * 10) / 10; // scores are shown, shared and compared to one decimal
  // Scoring: seconds spent inside the band, out of 60. Twelve five-second blocks go into the shared result.
  function scorer(c) {
    const o = { held: 0, blocks: new Array(12).fill(0), inside: true, t: 0 };
    o.tick = (n, dt) => { if (o.t >= LEN) return; o.inside = Math.abs(n - c.at(o.t)) <= HALF; if (o.inside) { o.held += dt; o.blocks[Math.min(11, Math.floor(o.t / 5))] += dt; } o.t += dt; };
    return o;
  }

  // A plain automatic operator: follows the level `want(t)` for `len` seconds. Draws the minute before a visitor arrives.
  function autopilot(s, want, len, each) {
    let t = 0; s.step(len, (q) => { t += DT; q.want = clamp(HOME + ((want(t + 0.3) - 1) * HEAT) / WORTH + (want(t + 0.1) - q.n) * 4, 0, 1); if (each) each(q); });
  }

  const api = { create, autopilot, doubling, course, scorer, tenth, rng, curve, GROUPS, BETA, GEN, WORTH, HEAT, COLD, TAU, LIMIT, STOP, LEN, HALF, HOME, DT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ReactorCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
