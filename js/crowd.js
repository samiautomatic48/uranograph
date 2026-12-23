/* "You did better than 62% of players today", under the puzzle and the games.
   Off until the address of the optional service is set on the next line. While it is empty this file does nothing:
   no request, no storage, nothing on the page. How to set it up: services/README.md. After changing it, rebuild. */
(function (root) {
  'use strict';
  const SERVICE = ''; // for example 'https://uranograph.your-name.workers.dev'

  // which end of the scale is good, the result that means "did not find it", and what comes next. Ranges are checked in services/src/crowd.js.
  const GAMES = { puzzle: { better: 'low', miss: 6, next: 'New place tomorrow.' }, fuel: { better: 'high', next: 'Try another world.' } };
  const SHOW_FROM = 10; // with fewer players than this a percentage means nothing, so nothing is shown

  /* ---------- arithmetic (no page needed: services/test/crowd-client.test.js runs it) ---------- */
  const dayNumber = (y, m, d) => y * 10000 + m * 100 + d;
  const today = () => { const n = new Date(); return dayNumber(n.getFullYear(), n.getMonth() + 1, n.getDate()); };
  // the calendar day of puzzle number `no`, when number 1 was on `epoch` ("2026-12-22")
  const dayOf = (epoch, no) => { const d = new Date(Date.parse(epoch + 'T00:00:00Z') + (no - 1) * 864e5); return dayNumber(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); };

  // Where a result stands. counts: { result: players }. mine: this browser's own counted result, or null if it is not in there.
  function rank(game, counts, value, mine) {
    const low = GAMES[game].better === 'low', c = {}; for (const k in counts) if (counts[k] > 0) c[k] = counts[k];
    const players = Object.values(c).reduce((a, b) => a + b, 0) + (mine == null ? 1 : 0); // everyone, with you
    if (mine != null && c[mine]) c[mine]--;
    let worse = 0, level = 0, better = 0; for (const k in c) { if (+k === value) level += c[k]; else if (low ? +k > value : +k < value) worse += c[k]; else better += c[k]; }
    const others = worse + level + better, part = (n) => (others ? (n / others) * 100 : 0);
    // out of 100. The headline share is rounded down, so nobody is told they beat more people than they did.
    const w = Math.floor(part(worse)), rest = 100 - w, b = !better ? 0 : !level ? rest : Math.max(1, Math.min(rest - 1, Math.round(part(better))));
    return { players, others, worse: w, level: others && level ? rest - b : 0, better: b };
  }

  // { head, big, tail }: a large number only when it is good news or good company. A result near the bottom gets one kind line.
  // null while there are too few players to compare.
  function words(game, r, value) {
    if (r.players < SHOW_FROM) return null;
    const miss = value === GAMES[game].miss, next = GAMES[game].next, line = (tail) => ({ head: '', big: '', tail });
    if (r.worse >= 10) return { head: 'You did better than', big: r.worse + '%', tail: 'of players today' };
    if (miss && r.level >= 10) return { head: '', big: r.level + '%', tail: 'of players missed it too' };
    if (r.level >= 50) return line('Most players got the same result today.');
    return line((!r.level && !r.worse ? (miss ? 'Everyone else found it.' : 'Everyone else did better today.') : (r.better >= 50 ? 'Most' : 'Many') + ' players ' + (miss ? 'found it' : 'did better') + ' today.') + ' ' + next);
  }

  // A reactor core seen from above has exactly 100 places on this grid. Listed from the middle outwards.
  const CORE = (() => {
    const cut = [5, 3, 2, 1, 0, 0, 0, 0, 1, 2, 3, 5], a = [];
    cut.forEach((c, y) => { for (let x = c; x < 12 - c; x++) a.push([x, y, Math.hypot(x - 5.5, y - 5.5), Math.atan2(y - 5.5, x - 5.5)]); });
    return a.sort((p, q) => p[2] - q[2] || p[3] - q[3]);
  })();

  const at = SERVICE.trim().replace(/\/+$/, ''), on = /^https?:\/\/[\w.:-]+$/.test(at), Crowd = { on, today, dayOf, rank, words, CORE, SHOW_FROM, show: () => null };
  root.Crowd = Crowd;
  if (!on || typeof document === 'undefined') return;

  /* ---------- the figure ---------- */
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = new URL('../css/crowd.css', document.currentScript.src).href; document.head.append(css);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const NS = 'http://www.w3.org/2000/svg', draw = (tag, at, host) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); host.append(e); return e; };
  // the vessel wall with its eight pipes, then the 100 squares; a dot marks where the control rods go in
  function core(r) {
    const s = document.createElementNS(NS, 'svg'), S = 15, M = 30, C = 120; s.setAttribute('viewBox', '0 0 240 240'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'crowd__core');
    for (let k = 0; k < 8; k++) draw('path', { d: 'M' + (C - 6) + ' 14V2M' + (C + 6) + ' 14V2', transform: 'rotate(' + (22.5 + k * 45) + ' 120 120)', class: 'crowd__wall' }, s);
    [106, 99].forEach((v) => draw('circle', { cx: C, cy: C, r: v, class: 'crowd__wall' }, s));
    CORE.forEach(([x, y], i) => {
      const g = draw('g', { class: 'crowd__rod ' + (i < r.worse ? 'is-worse' : i < r.worse + r.level ? 'is-level' : 'is-better'), style: '--i:' + i }, s); draw('rect', { x: M + x * S + 1, y: M + y * S + 1, width: S - 2, height: S - 2 }, g);
      if (x % 3 === 1 && y % 3 === 1) draw('circle', { cx: M + (x + 0.5) * S, cy: M + (y + 0.5) * S, r: 2 }, g);
    });
    return s;
  }
  // Put on the page empty and out of sight before the answer arrives, so a screen reader is already listening when it is filled.
  function empty() { const f = el('figure', 'crowd vh'), t = el('figcaption', 'crowd__t'), say = el('p', 'crowd__say'); say.setAttribute('role', 'status'); t.append(say); f.append(t); return { f, t, say }; }
  function fill({ f, t, say }, r, w) {
    f.prepend(core(r)); f.className = 'crowd';
    if (w.big) [['span', '', w.head], ['b', 'crowd__big', w.big], ['span', '', w.tail]].forEach(([g, c, x]) => { if (x) say.append(el(g, c, x), ' '); }); else say.append(el('span', 'crowd__line', w.tail));
    // the colors of the drawing, without a number the headline has given already
    const k = el('ul', 'crowd__key'), said = w.head ? 'is-worse' : w.big ? 'is-level' : '';
    [['is-worse', r.worse, 'did worse'], ['is-level', r.level, 'level with you'], ['is-better', r.better, 'did better']].forEach(([c, n, x]) => { if (n) k.append(el('li', c, (c === said || n === 100 ? '' : n + '% ') + x)); });
    t.append(k, el('p', 'crowd__n', r.players.toLocaleString('en-US') + ' players. No names kept.')); return f;
  }

  /* ---------- talking to the service ---------- */
  const store = { get(k) { try { return JSON.parse(localStorage.getItem('u.crowd.' + k)); } catch (e) { return null; } }, set(k, v) { try { if (v) localStorage.setItem('u.crowd.' + k, JSON.stringify(v)); else localStorage.removeItem('u.crowd.' + k); return true; } catch (e) { return false; } } };
  const wait = () => (AbortSignal.timeout ? { signal: AbortSignal.timeout(6000) } : {});
  // a browser that asks not to be tracked is shown the comparison but is not counted
  const quiet = () => navigator.globalPrivacyControl || navigator.doNotTrack === '1' || root.doNotTrack === '1';

  // Gives { counts, mine }. A browser is counted once per game per day, with its first result.
  async function ask(game, day, value) {
    let had = store.get(game); had = had && had.day === day ? had : null;
    // noted before sending, so a lost answer can never be counted twice; without storage we only look
    if (!had && !quiet() && store.set(game, { day, value })) {
      const r = await fetch(at + '/crowd', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ game, day, value }), credentials: 'omit', ...wait() });
      const a = r.ok ? await r.json() : null; if (a && a.counted) return { counts: a.counts, mine: value };
      store.set(game, null); if (a) return { counts: a.counts, mine: null }; // refused, or the day is full: compare anyway
    }
    const r = await fetch(at + '/crowd?game=' + game + '&day=' + day, { credentials: 'omit', ...wait() }); if (!r.ok) throw new Error('not available');
    return { counts: (await r.json()).counts, mine: had ? had.value : null };
  }

  let turn = 0, shown = null;
  // after: the element to put the figure under. Call with no game to clear it. Too few players or any trouble: nothing is shown.
  Crowd.show = async (after, game, value, day) => {
    const me = ++turn; if (shown) shown.remove(); shown = null; if (!after || !game) return null;
    const e = empty(); shown = e.f; after.after(e.f);
    try {
      const { counts, mine } = await ask(game, day || today(), value); if (me !== turn || !after.isConnected) return null;
      const r = rank(game, counts, value, mine), w = words(game, r, value); if (w) return fill(e, r, w);
    } catch (x) { /* nothing to show */ }
    e.f.remove(); if (me === turn) shown = null; return null;
  };
})(typeof window !== 'undefined' ? window : globalThis);
