/* The rules of "Which is more?": which two things meet, how the gap narrows, and how a value is written.
   No page code in here, so scripts/build-higher.mjs can run the same rules over thousands of games before it ships.

   A kind of question: { id, c, token, unit, words, floor, gap, about, items: [[name, place, clue, value, fact, href, linkOnName, estimate], ...] }
   A mixed kind:       { id, mix: [kindId, kindId], sub: [text, text], words, floor }. Both kinds in it must share one unit.
   floor is the smallest ratio ever asked for that kind, gap the smallest difference in its own unit. about marks a kind
   whose values are all modelled or proposed; estimate marks one thing whose value is an outside estimate. */
(function (root) {
  'use strict';
  // How many times bigger the bigger one is, from the first question on: [at least, at most].
  const STEPS = [[3, 12], [2.6, 9], [2.2, 6], [2, 4.5], [1.8, 3.6], [1.65, 3], [1.55, 2.5], [1.45, 2.2], [1.38, 1.95], [1.32, 1.8], [1.27, 1.65], [1.22, 1.55], [1.18, 1.45], [1.15, 1.38], [1.12, 1.32], [1.1, 1.27], [1.08, 1.22]];
  const REST = 24; // a thing that has been weighed sits out this many questions
  const SURE = 1.5; // an estimate only meets something at least this many times bigger or smaller
  const least = (k, x, y) => (x[7] || y[7] ? Math.max(k.floor, SURE) : k.floor);

  const rng = (seed) => { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  // units: 'lb' is million pounds, 'MW', 'years' (whole) and 'years1' (one decimal)
  const text = (v, unit, about) => {
    const n = (d) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    return (about ? 'about ' : '') + (unit === 'lb' ? n(v < 1 ? 2 : about && v >= 10 ? 0 : 1) + ' million lb' : unit === 'MW' ? n(0) + ' MW' : n(unit === 'years1' ? 1 : 0) + ' years');
  };
  // One drum, tower or block stands for a round amount, so that the bigger pile has 12 to 30 of them (fewer for short times).
  const each = (v, unit) => {
    if (/^years/.test(unit)) return [0.5, 1, 2, 5].find((s) => v / s <= 30) || 10;
    for (let p = -3; p < 6; p++) for (const m of [1, 2, 5]) { const s = m * Math.pow(10, p); if (v / s <= 30) return +s.toPrecision(1); }
    return 1;
  };
  const eachText = (s, unit) => (unit === 'lb' ? (s >= 1 ? s + ' million lb' : Math.round(s * 1e6).toLocaleString('en-US') + ' lb') : unit === 'MW' ? s.toLocaleString('en-US') + ' MW' : s === 1 ? '1 year' : s < 1 ? Math.round(s * 12) + ' months' : s + ' years');

  function create(D, seed) {
    const kinds = new Map(D.kinds.map((k) => [k.id, k])), rand = rng(seed), used = [];
    let bag = [], prev = null;
    const key = (k, i) => k.id + ':' + i, rested = (k, i) => used.indexOf(key(k, i)) < 0;
    const sides = (k) => (k.mix ? k.mix.map((id) => kinds.get(id)) : [k, k]);
    const nextKind = (round) => {
      if (!bag.length) { bag = D.kinds.filter((k) => round >= 3 || k.open).map((k) => k.id); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } }
      const i = bag.findIndex((id) => id !== prev); // never the same question twice running
      return kinds.get(bag.splice(Math.max(0, i), 1)[0]);
    };
    // every fair pair of this kind whose ratio falls between lo and hi
    function fair(k, lo, hi) {
      const [A, B] = sides(k), out = [];
      for (let i = 0; i < A.items.length; i++) {
        if (!rested(A, i)) continue;
        for (let j = A === B ? i + 1 : 0; j < B.items.length; j++) {
          const a = A.items[i][3], b = B.items[j][3], hiV = Math.max(a, b), loV = Math.min(a, b), r = hiV / loV;
          if (r < Math.max(lo, least(k, A.items[i], B.items[j])) || r > hi || hiV - loV < (k.gap || 0) || !rested(B, j) || A.items[i][0] === B.items[j][0]) continue;
          out.push([i, j]);
        }
      }
      return out;
    }
    let round = 0;
    return {
      next() {
        const step = STEPS[Math.min(round, STEPS.length - 1)];
        for (let tries = 0; tries < 40; tries++) {
          const k = nextKind(round), lo = Math.max(step[0], k.floor), hi = Math.max(step[1], lo * 1.18) * (1 + Math.floor(tries / 8) * 0.5), list = fair(k, tries > 23 ? k.floor : lo, hi);
          if (!list.length || k.id === prev) continue;
          prev = k.id;
          const p = list[Math.floor(rand() * list.length)], S = sides(k), flip = rand() < 0.5;
          let two = [0, 1].map((n) => { const s = S[n], x = s.items[p[n]]; return { name: x[0], place: x[1], clue: k.sub ? k.sub[n] : x[2], v: x[3], fact: x[4], href: x[5], own: x[6], c: s.c, token: s.token, about: !!(s.about || x[7]), text: text(x[3], s.unit, s.about || x[7]) }; });
          if (two[0].text === two[1].text) continue; // would read the same once rounded
          if (flip) two = two.reverse();
          S.forEach((x, n) => used.push(key(x, p[n]))); while (used.length > REST * 2) used.shift();
          const big = Math.max(two[0].v, two[1].v), small = Math.min(two[0].v, two[1].v), unit = sides(k)[0].unit, size = each(big, unit);
          round++;
          return { round, kind: k, a: two[0], b: two[1], more: two[0].v > two[1].v ? 0 : 1, ratio: big / small, size, sizeText: eachText(size, unit), says: says(big, small, unit, k.words, two[0].about || two[1].about) };
        }
        return null;
      },
    };
  }
  // How much more, in words: ['twice', 'as much'], ['2.4 times', 'as much'], ['19%', 'more'] or, for years, ['9 years', 'older'].
  // words: [after a number of times, after a difference], for example ['as much', 'more']
  const says = (big, small, unit, words, about) => {
    const r = big / small, d = +(big - small).toFixed(1), ab = about ? 'about ' : '';
    if (/^years/.test(unit)) return [d < 1 ? Math.round(d * 12) + ' months' : d === 1 ? '1 year' : d + ' years', words[1]];
    if (r < 1.95) return [ab + Math.round((r - 1) * 100) + '%', words[1]];
    const t = r >= 9.95 ? String(Math.round(r)) : r.toFixed(1).replace(/\.0$/, '');
    return [ab + (t === '2' ? 'twice' : t + ' times'), words[0]];
  };

  /* ---------- shapes both the page and the build draw ---------- */
  const SHAPE = { drum: [10, 1.42], tower: [10, 1.5], block: [8, 0.72], clock: [8, 1] }; // how many in the bottom row, and height over width
  // where the i-th of n weights sits: rows of 10, 9, 8 and so on, each row centred. Returns [how many widths across, row]
  const seat = (i, n, kind) => { let row = 0, left = i, size = SHAPE[kind][0]; while (left >= size) { left -= size; size--; row++; } const here = Math.min(size, n - (i - left)); return [left - (here - 1) / 2, row]; };
  // a steel drum standing on (0,0): a is half its width, h its height. body is one closed shape, lines are the rim and two hoops
  const drum = (a, h) => {
    const f = (v) => v.toFixed(1), ry = Math.min(a * 0.3, h * 0.42), arc = (y) => 'M' + f(-a) + ' ' + f(y) + 'A' + f(a) + ' ' + f(ry) + ' 0 0 0 ' + f(a) + ' ' + f(y), top = -h + ry, tall = h - 2 * ry;
    return { body: 'M' + f(-a) + ' ' + f(top) + 'A' + f(a) + ' ' + f(ry) + ' 0 0 1 ' + f(a) + ' ' + f(top) + 'V' + f(-ry) + 'A' + f(a) + ' ' + f(ry) + ' 0 0 1 ' + f(-a) + ' ' + f(-ry) + 'Z', lines: arc(top) + (tall > a * 0.9 ? arc(top + tall * 0.36) + arc(top + tall * 0.7) : '') };
  };
  root.HigherCore = { create, text, each, eachText, says, least, SURE, seat, drum, SHAPE, STEPS };
})(typeof window === 'undefined' ? globalThis : window);
