/* The rules of "Keep the lights on" (/play/fuel/). No page code, so bots can play it too (scripts/test-site.mjs).
   Everything is in tonnes of uranium a year. The world (need, existing mines, projects) comes from data/game.json,
   which is the site's own model and mine list. Delays are drawn from what really happened to mines since 2000.
   A world is its number: each project's fate and each year's news come from their own draws, so two people who play
   the same world meet the same late mines and the same shocks, whatever they approve and in whatever order. */
(function (root) {
  'use strict';
  const RULES = { stock: 70000, go: 4, bank: 8, hand: 6, stretch: 3, stretchCut: 0.06, fail: 0.12, full: 18 }; // full: more months than this in store at the end costs points
  const cost = (t) => (t < 900 ? 1 : t < 2200 ? 2 : t < 5000 ? 3 : 5);
  const random = (seed) => { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  const draws = (seed, key) => { let h = seed | 0; for (const c of 'u' + key) h = Math.imul(h ^ c.charCodeAt(0), 0x5bd1e995) ^ (h >>> 13); return random(h); };

  function create(D, seed) {
    const rnd = random(seed), pick = (a, r) => a[Math.floor(r() * a.length)];
    const deck = D.projects.map((p) => p.id); for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    // big, ready projects should not all sit at the bottom of the deck: the first hand always holds two that are in development
    const ready = deck.filter((id) => byId(id).ready).slice(0, 2); ready.forEach((id) => { deck.splice(deck.indexOf(id), 1); deck.unshift(id); });
    function byId(id) { return D.projects.find((p) => p.id === id); }
    const G = { seed, i: 0, year: D.years[0], stock: RULES.stock, go: RULES.go, stretch: RULES.stretch, stretched: false, swapped: false, hand: [], deck, built: [], effects: [], log: [], history: [], over: false };
    // only projects that can still open before the last year are on offer
    const inTime = (id) => G.i + byId(id).lead < D.years.length, keep = (l) => { for (let k = l.length - 1; k >= 0; k--) if (!inTime(l[k])) l.splice(k, 1); };
    const deal = () => { keep(G.hand); keep(deck); while (G.hand.length < RULES.hand && deck.length) G.hand.push(deck.shift()); };
    deal();

    const need = (i) => D.need[i] + G.effects.filter((e) => e.side === 'need' && i >= e.from && i < e.to).reduce((a, e) => a + e.t, 0);
    const base = (i) => Math.max(0, D.base[i] + G.effects.filter((e) => e.side === 'supply' && i >= e.from && i < e.to).reduce((a, e) => a + e.t, 0));
    const from = (b, i) => { if (b.lost || i < b.opens) return 0; return b.t * Math.min(1, (i - b.opens + 1) / 3); };
    const mine = (i) => G.built.reduce((a, b) => a + from(b, i), 0);
    // what the player can see coming: owners' dates for anything not open yet, and no future shocks
    const planned = (i) => G.built.reduce((a, b) => { if (b.lost) return a; const o = b.shown; return a + (i < o ? 0 : b.t * Math.min(1, (i - o + 1) / 3)); }, 0);

    G.outlook = () => D.years.map((y, i) => ({ y, need: need(i), base: base(i), mine: i < G.i ? G.history[i].mine : planned(i), past: i < G.i }));
    G.cover = () => G.stock / need(Math.min(G.i, D.years.length - 1)) * 12; // months
    G.costOf = (id) => cost(byId(id).t);
    G.project = byId;

    G.approve = (id) => {
      const p = byId(id), c = cost(p.t), at = G.hand.indexOf(id), r = draws(seed, id); if (G.over || c > G.go || at < 0) return false;
      G.go -= c; G.hand.splice(at, 1);
      const d = pick(p.kind === 'Restart' ? D.restarts : D.delays, r), dead = !p.ready && r() < D.neverShare; // how late it will really be; and some proposals never happen
      G.built.push({ id, name: p.name, t: p.t, since: G.i, says: p.lead, shown: G.i + p.lead, opens: G.i + p.lead + d, dead, lost: false, open: false, at, swapped: G.swapped });
      return true;
    };
    // until the year is closed an approval can be taken back. If the hand has been changed since, the project goes under the pile with the old hand.
    G.undo = (id) => {
      const k = G.built.findIndex((b) => b.id === id && b.since === G.i); if (G.over || k < 0) return false;
      const b = G.built.splice(k, 1)[0]; G.go += cost(b.t); if (b.swapped === G.swapped) G.hand.splice(b.at, 0, id); else G.deck.push(id); return true;
    };
    G.useStretch = () => { if (G.over || G.stretched || !G.stretch) return false; G.stretch--; G.stretched = true; return true; };
    G.unstretch = () => { if (G.over || !G.stretched) return false; G.stretch++; G.stretched = false; return true; };
    /* every year as it was or as promised: need, supply, what comes out of the store and what nobody can supply.
       With a project's id, as it would be with that project approved too. */
    G.forecast = (id) => {
      const p = id && byId(id); let s = G.stock;
      return D.years.map((y, i) => {
        if (i < G.i) { const h = G.history[i]; return { y, need: h.need, base: h.base, mine: h.mine, add: 0, draw: h.draw, short: h.short, stock: h.stock, months: h.months, past: true }; }
        const n = need(i) * (i === G.i && G.stretched ? 1 - RULES.stretchCut : 1), b = base(i), m = planned(i), o = G.i + (p ? p.lead : 0), a = p && i >= o ? p.t * Math.min(1, (i - o + 1) / 3) : 0, gap = n - b - m - a, draw = Math.max(0, Math.min(s, gap)), short = Math.max(0, gap - s);
        s = Math.max(0, s - gap); return { y, need: n, base: b, mine: m, add: a, draw, short, stock: s, months: (s / need(i)) * 12, past: false };
      });
    };

    /* close the year: news, then uranium in and uranium out */
    G.next = () => {
      if (G.over) return null;
      const i = G.i, out = { year: G.year, news: [] }, r = draws(seed, 'year ' + i);
      // projects: opening, slipping, falling through
      G.built.forEach((b) => {
        if (b.lost || b.open) return;
        if (b.dead && i >= b.shown - 1) { b.lost = true; out.news.push({ kind: 'bad', type: 'lost', name: b.name, text: b.name + ' is shelved. It never gets built.' }); return; }
        if (i >= b.opens) { b.open = true; const late = b.opens - b.since - b.says; out.news.push({ kind: 'good', type: 'open', name: b.name, late, text: b.name + ' makes its first uranium' + (late > 0 ? ', ' + late + (late === 1 ? ' year' : ' years') + ' late.' : ', on time.') }); return; }
        if (i >= b.shown) { b.shown = i + 1; out.news.push({ kind: 'bad', type: 'slip', name: b.name, text: b.name + ' slips a year.' }); }
      });
      // one shock in about half the years
      if (r() < 0.55 && i > 0) {
        const left = D.events.filter((e) => !G.effects.some((x) => x.id === e.id) && (e.type !== 'flood' || G.built.some((b) => !b.open && !b.lost))); let e = null; while (left.length && !left.includes(e)) e = pick(D.events, r);
        if (e) {
          if (e.type === 'flood') { const b = pick(G.built.filter((x) => !x.open && !x.lost), r); b.opens += 2; b.shown += 2; out.news.push({ kind: 'bad', type: 'flood', name: b.name, text: b.name + ' floods during construction. Two more years.', ref: e }); G.effects.push({ id: e.id, side: 'none', t: 0, from: i, to: i }); }
          else { G.effects.push({ id: e.id, side: e.side, t: e.t, from: i, to: i + e.years }); out.news.push({ kind: e.good ? 'good' : 'bad', type: 'shock', text: e.text, ref: e }); }
        }
      }
      const n = need(i) * (G.stretched ? 1 - RULES.stretchCut : 1), b = base(i), m = mine(i), draw = Math.max(0, Math.min(G.stock, n - b - m)); let stock = G.stock + b + m - n, dark = 0, short = 0;
      if (stock < 0) { short = -stock; dark = short / D.perReactor; stock = 0; }
      G.stock = stock; Object.assign(out, { need: n, base: b, mine: m, draw, short, stock, dark: Math.round(dark), months: (stock / need(i)) * 12 });
      G.history.push(out); G.i++; G.stretched = false; G.swapped = false; G.go = Math.min(RULES.bank, G.go + RULES.go);
      if (G.i >= D.years.length) { G.over = true; out.final = G.score(); } else { G.year = D.years[G.i]; deal(); }
      return out;
    };
    /* score: 100 for a fleet that never went dark and no mountain of unwanted uranium at the end */
    G.score = () => {
      const lost = G.history.reduce((a, h) => a + h.dark, 0), total = D.need.reduce((a, n) => a + n, 0) / D.perReactor, last = G.history[G.history.length - 1];
      const lights = Math.max(0, 1 - lost / (total * RULES.fail)), months = last ? last.months : 0, glut = Math.max(0, months - RULES.full) / 30;
      const s = Math.round(100 * Math.max(0, lights) * (1 - Math.min(0.5, glut)));
      return { score: s, lost, months: Math.round(months), squares: G.history.map((h) => (h.dark ? '⬛' : h.months < 3 ? '🟧' : h.months > 24 ? '🟦' : '🟩')).join('') };
    };
    // once a year: put back what is left and look at the next projects
    G.swap = () => { if (G.over || G.swapped || !G.hand.length || !G.deck.length) return false; const back = G.hand.splice(0); deal(); G.deck.push(...back); deal(); G.swapped = true; return true; };
    return G;
  }
  root.FuelGame = { create, RULES, cost };
})(typeof window !== 'undefined' ? window : globalThis);
