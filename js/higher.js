/* "Which is more?" at /play/higher/. Two things hang from a balance. Pick one, and what each amounts to drops into its
   pan as drums, towers, blocks or clocks until one side goes down. The beam is a damped spring moved by what has
   landed; the pans swing from it. Rules are in higher-core.js, the things to weigh are written into the page. */
(function () {
  'use strict';
  const C = window.HigherCore, $ = (id) => document.getElementById(id), box = $('game'), src = $('hl-data');
  if (!C || !box || !src) return;
  const D = JSON.parse(src.textContent), NS = 'http://www.w3.org/2000/svg', RAD = Math.PI / 180, calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const el = (tag, at, into) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); if (into) into.appendChild(n); return n; };
  const keep = { get(s, k) { try { return JSON.parse(s.getItem('u.higher.' + k)); } catch (e) { return null; } }, set(s, k, v) { try { s.setItem('u.higher.' + k, JSON.stringify(v)); } catch (e) { /* private window */ } } };
  const LS = (() => { try { return window.localStorage; } catch (e) { return null; } })(), SS = (() => { try { return window.sessionStorage; } catch (e) { return null; } })();
  const COLOR = { supply: 'var(--glow-supply)', demand: 'var(--glow-demand)' };

  /* ---------- drawing ---------- */
  const f1 = (v) => v.toFixed(1), scale = $('hl-scale');
  let G = null, beam, pans, piles; // geometry and the moving parts
  const low = window.matchMedia('(max-height: 480px) and (min-width: 560px)'); // a phone on its side: names stand beside the scale, as in higher.css
  // one weight, standing on (0,0). part < 1 is the last one in the pile, cut to its true share
  function token(kind, w, h, part, color) {
    const g = el('g', { style: '--c:' + color }), a = w * 0.47, H = h * 0.95;
    if (kind === 'clock') {
      const r = Math.min(a, H / 2), t = part * 360 * RAD, x = r * Math.sin(t), y = -r - r * Math.cos(t);
      if (part > 0.995) { el('circle', { class: 'tok', cx: 0, cy: -r, r }, g); el('path', { class: 'cut', d: 'M0 ' + f1(-r * 1.62) + 'V' + f1(-r) + 'L' + f1(r * 0.42) + ' ' + f1(-r * 0.78) }, g); }
      else { el('circle', { class: 'rim', cx: 0, cy: -r, r: r - 0.5 }, g); el('path', { class: 'tok', d: 'M0 ' + f1(-r) + 'V' + f1(-2 * r) + 'A' + r + ' ' + r + ' 0 ' + (part > 0.5 ? 1 : 0) + ' 1 ' + f1(x) + ' ' + f1(y) + 'Z' }, g); }
    } else if (kind === 'tower') {
      const at = (t) => a * (1 - 0.4 * Math.sin(Math.min(1, t / 0.74) * 90 * RAD) + (t > 0.74 ? (t - 0.74) * 0.34 : 0)), L = [], R = [], n = 9;
      for (let i = 0; i <= n; i++) { const t = (i / n) * part; L.push(f1(-at(t)) + ' ' + f1(-t * H)); R.unshift(f1(at(t)) + ' ' + f1(-t * H)); }
      el('path', { class: 'tok', d: 'M' + L.concat(R).join('L') + 'Z' }, g);
      if (part > 0.3) el('path', { class: 'cut', d: 'M' + f1(-at(0.13)) + ' ' + f1(-0.13 * H) + 'H' + f1(at(0.13)) }, g);
    } else {
      const k = H * Math.max(0.08, part);
      if (kind === 'drum') { const d = C.drum(w * 0.43, H * Math.max(0.16, part)); el('path', { class: 'tok', d: d.body }, g); el('path', { class: 'cut', 'stroke-width': w > 20 ? 1.5 : 0.9, d: d.lines }, g); }
      else {
        el('rect', { class: 'tok', x: f1(-a), y: f1(-k), width: f1(2 * a), height: f1(k), rx: 0.5 }, g);
        [[-0.5, 0.3], [0.15, 0.62], [0.55, 0.28]].forEach(([x, y]) => { if (part > y + 0.12) el('path', { class: 'cut', 'stroke-linecap': 'round', d: 'M' + f1(x * a) + ' ' + f1(-y * H) + 'h' + f1(w * 0.08) }, g); });
      }
    }
    return g;
  }
  const SHAPE = C.SHAPE, seat = C.seat, unitW = (k) => (G.pan * 0.86) / SHAPE[k][0], unitH = (k) => unitW(k) * SHAPE[k][1];

  function build() {
    const w = Math.max(280, scale.clientWidth), big = w >= 640, vh = window.innerHeight;
    const small = low.matches; const pan = big ? Math.min(330, w * 0.34) : w * 0.475, half = big ? Math.min(330, w * 0.32) : w / 2 - pan / 2 - 1, chain = big ? Math.max(vh < 500 ? 112 : 150, Math.min(214, vh * 0.2)) : small ? 88 : Math.max(100, Math.min(128, vh * 0.14));
    const max = (big ? 13 : 21) * RAD, top = big ? 16 : small ? 8 : 12, py = top + half * Math.sin(max), h = py + half * Math.sin(max) + chain + (big ? 34 : small ? 20 : 24);
    G = { w, h, big, px: w / 2, py, half, chain, pan, max };
    scale.textContent = ''; const svg = el('svg', { viewBox: '0 0 ' + w + ' ' + f1(h), width: w, height: f1(h) }, scale), px = G.px, by = h - 3, D1 = big ? 13 : 7, r = big ? 138 : 66;
    // ground, plinth, column, and the arc the pointer reads against
    el('path', { class: 'l2', d: 'M0 ' + f1(by) + 'H' + w }, svg);
    let ticks = ''; for (let x = px % 16; x < w; x += 16) ticks += 'M' + f1(x) + ' ' + f1(by) + 'v' + (Math.round((x - px) / 16) % 5 ? 3 : 6); el('path', { class: 'l3', d: ticks }, svg);
    const cw = big ? 6 : 3.4, col = el('g', {}, svg), b1 = big ? 58 : 7, b2 = big ? 34 : 5.5;
    el('path', { class: 'l1 solid', d: 'M' + (px - cw * 0.6) + ' ' + f1(py) + 'L' + (px - cw) + ' ' + f1(by - 14) + 'H' + (px + cw) + 'L' + (px + cw * 0.6) + ' ' + f1(py) + 'Z' }, col);
    el('path', { class: 'l1 solid', d: 'M' + (px - b2) + ' ' + f1(by - 7) + 'v-7h' + 2 * b2 + 'v7zM' + (px - b1) + ' ' + f1(by) + 'v-7h' + 2 * b1 + 'v7z' }, col);
    let arc = ''; const span = max * 1.12, n = big ? 12 : 8; for (let i = -n; i <= n; i++) { const t = (i / n) * span, long = i % (n / 2) === 0 ? (big ? 11 : 7) : big ? 6 : 4; arc += 'M' + f1(px + r * Math.sin(t)) + ' ' + f1(py + r * Math.cos(t)) + 'L' + f1(px + (r + long) * Math.sin(t)) + ' ' + f1(py + (r + long) * Math.cos(t)); }
    el('path', { class: 'l2', d: 'M' + f1(px - r * Math.sin(span)) + ' ' + f1(py + r * Math.cos(span)) + 'A' + r + ' ' + r + ' 0 0 0 ' + f1(px + r * Math.sin(span)) + ' ' + f1(py + r * Math.cos(span)) + arc }, svg);
    // the pans: two chains behind the pile, the pile, the dish in front
    piles = []; pans = [0, 1].map(() => {
      const g = el('g', {}, svg), e = pan / 2, sag = big ? 15 : 9;
      el('path', { class: 'l2', d: 'M0 0L' + f1(-e + 3) + ' ' + chain + 'M0 0L' + f1(e - 3) + ' ' + chain }, g);
      piles.push(el('g', { transform: 'translate(0 ' + chain + ')' }, g));
      el('path', { class: 'l1 solid dish', d: 'M' + f1(-e) + ' ' + chain + 'H' + f1(e) + 'C' + f1(e * 0.82) + ' ' + (chain + sag) + ' ' + f1(e * 0.4) + ' ' + (chain + sag) + ' 0 ' + (chain + sag) + 'S' + f1(-e * 0.82) + ' ' + (chain + sag) + ' ' + f1(-e) + ' ' + chain + 'Z' }, g);
      el('circle', { class: 'l1 solid', cx: 0, cy: 0, r: big ? 4.5 : 3 }, g); return g;
    });
    // the beam: a tapered truss with its pointer, drawn level at the pivot
    beam = el('g', {}, svg); const end = big ? 3.5 : 2.2, cells = big ? 9 : 5; let web = '';
    for (const s of [-1, 1]) for (let i = 0; i < cells; i++) { const q = (t) => D1 + (end - D1) * t, a = i / cells, b = (i + 1) / cells, m = (a + b) / 2; web += 'M' + f1(s * half * a) + ' ' + f1(-q(a)) + 'L' + f1(s * half * m) + ' ' + f1(q(m)) + 'L' + f1(s * half * b) + ' ' + f1(-q(b)); }
    el('path', { class: 'l2', d: 'M0 0V' + (r - 3) }, beam); el('path', { class: 'ink', d: 'M-3.2 ' + (r - 14) + 'h6.4L0 ' + (r - 1) + 'Z' }, beam);
    el('path', { class: 'l1 solid', d: 'M' + f1(-half) + ' ' + -end + 'L0 ' + -D1 + 'L' + f1(half) + ' ' + -end + 'V' + end + 'L0 ' + D1 + 'L' + f1(-half) + ' ' + end + 'Z' }, beam); el('path', { class: 'l2', d: web }, beam);
    el('circle', { class: 'l1 solid', r: big ? 9 : 6 }, beam); el('circle', { class: 'ink', r: big ? 3 : 2 }, beam);
    if (S.q && S.tokens.length) S.tokens.forEach((t) => { t.node = null; if (t.done) land(t, true); });
    pose();
  }

  /* ---------- motion ---------- */
  const S = { state: 'ask', q: null, tokens: [], load: [0, 0], push: 0, th: 0, om: 0, sw: [0, 0], sv: [0, 0], t: 0, streak: 0, best: (LS && keep.get(LS, 'best')) || 0, seed: 0, vs: null, log: [], pick: 0 };
  let raf = 0, was = 0;
  const wake = () => { if (!raf && !document.hidden) { was = performance.now(); raf = requestAnimationFrame(frame); } };
  function pose() {
    beam.setAttribute('transform', 'translate(' + G.px + ' ' + f1(G.py) + ') rotate(' + (S.th / RAD).toFixed(2) + ')');
    [-1, 1].forEach((s, i) => pans[i].setAttribute('transform', 'translate(' + (G.px + s * G.half * Math.cos(S.th)).toFixed(2) + ' ' + (G.py + s * G.half * Math.sin(S.th)).toFixed(2) + ') rotate(' + (S.sw[i] / RAD).toFixed(2) + ')'));
  }
  const rest = () => { const d = S.load[1] - S.load[0]; return G.max * Math.tanh(d / 2.3 + S.push); };
  function step(dt) {
    const a = 62 * (rest() - S.th) - 4.4 * S.om; S.om += a * dt; S.th += S.om * dt;
    if (Math.abs(S.th) > G.max * 1.12) { S.th = Math.sign(S.th) * G.max * 1.12; S.om *= -0.35; } // the stop
    for (let i = 0; i < 2; i++) { S.sv[i] += (-46 * S.sw[i] - 3.2 * S.sv[i] - a * 0.05) * dt; S.sw[i] += S.sv[i] * dt; }
  }
  function land(t, quiet) {
    const w = unitW(t.kind), h = unitH(t.kind), [x, row] = seat(t.i, t.n, t.kind);
    if (!t.node) t.node = piles[t.side].appendChild(token(t.kind, w, h, t.part, t.color));
    t.node.setAttribute('transform', 'translate(' + f1(x * w) + ' ' + f1(-row * h) + ') rotate(' + t.lean + ')');
    if (quiet) return;
    t.done = true; S.load[t.side] += t.part; S.om += (t.side ? 1 : -1) * 0.16; S.sv[t.side] += x * 0.01;
    show(t.side, Math.min(S.q[t.side ? 'b' : 'a'].v, (t.i + t.part) * S.q.size), t.i === t.n - 1); Snd.hit(t.kind, t.i / 30);
  }
  function frame(now) {
    raf = 0; const real = Math.min(0.25, Math.max(0, now - was) / 1000), dt = Math.min(0.05, real); was = now; // slow devices skip ahead, they do not go in slow motion
    for (let left = dt; left > 0; left -= 1 / 120) step(Math.min(left, 1 / 120));
    let busy = false;
    if (S.state === 'drop') {
      S.t += real; busy = true; const fall = 0.26, from = G.py + G.chain + 8; let all = true;
      for (const t of S.tokens) {
        if (t.done) continue; const u = (S.t - t.at) / fall;
        if (u >= 1) { land(t); continue; } all = false; if (u <= 0) continue;
        const w = unitW(t.kind), h = unitH(t.kind), [x, row] = seat(t.i, t.n, t.kind); if (!t.node) t.node = piles[t.side].appendChild(token(t.kind, w, h, t.part, t.color));
        t.node.setAttribute('transform', 'translate(' + f1(x * w) + ' ' + f1(-row * h - (from - row * h) * (1 - u * u)) + ') rotate(' + t.lean + ')');
      }
      if (all && S.t > S.end) verdict();
    }
    if (S.falling.length) { busy = true; S.falling = S.falling.filter((x) => { x.t += dt; const u = x.t / 0.3; if (u >= 1) { x.node.remove(); return false; } x.node.setAttribute('transform', x.from + ' translate(0 ' + f1(260 * u * u) + ')'); x.node.setAttribute('opacity', f1(1 - u)); return true; }); }
    pose();
    if (busy || Math.abs(S.om) > 0.004 || Math.abs(rest() - S.th) > 0.0008 || Math.abs(S.sw[0]) + Math.abs(S.sw[1]) + Math.abs(S.sv[0]) + Math.abs(S.sv[1]) > 0.004) wake();
    else { S.th = rest(); S.om = 0; S.sw = [0, 0]; S.sv = [0, 0]; pose(); }
  }
  S.falling = [];
  const settle = () => { S.th = rest(); S.om = 0; S.sw = [0, 0]; S.sv = [0, 0]; pose(); };
  document.addEventListener('visibilitychange', wake);

  /* ---------- sound, off until asked for ---------- */
  const Snd = (() => {
    let ctx = null, on = false; const btn = $('hl-sound');
    const ping = (f, len, vol, type, when) => { if (!on || !ctx) return; const t = ctx.currentTime + (when || 0), o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len); };
    const set = (v) => { on = v; btn.setAttribute('aria-pressed', String(v)); btn.textContent = v ? 'Sound: on' : 'Sound: off'; if (v && !ctx) { const A = window.AudioContext || window.webkitAudioContext; if (A) ctx = new A(); } if (v && ctx && ctx.state === 'suspended') ctx.resume(); };
    btn.hidden = !(window.AudioContext || window.webkitAudioContext); set(false);
    btn.addEventListener('click', () => { set(!on); ping(520, 0.12, 0.08); });
    return { hit(kind, u) { const f = kind === 'drum' ? 210 : kind === 'tower' ? 160 : kind === 'block' ? 120 : 760; ping(f + 90 * u, 0.09, 0.07, 'triangle'); ping((f + 90 * u) * 2.76, 0.05, 0.025); }, right() { ping(660, 0.16, 0.06); ping(990, 0.24, 0.05, 'sine', 0.07); }, wrong() { ping(150, 0.3, 0.1, 'triangle'); ping(98, 0.42, 0.09, 'triangle', 0.09); } };
  })();

  /* ---------- the game ---------- */
  const side = [$('hl-a'), $('hl-b')], taps = [$('hl-ta'), $('hl-tb')], next = $('hl-next'), share = $('hl-share'), other = $('hl-more'), say = $('hl-say');
  const put = (n, cls, t) => { n.querySelector('.' + cls).textContent = t; };
  const state = (v) => { S.state = v; box.dataset.state = v; taps.forEach((b) => { b.hidden = v !== 'ask'; }); };
  function show(i, v, last) {
    const x = S.q[i ? 'b' : 'a'], unit = (S.q.kind.mix ? D.kinds.find((k) => k.id === S.q.kind.mix[0]) : S.q.kind).unit, t = last ? x.text : C.text(v, unit, x.about), m = t.match(/^(about )?([\d.,]+) (.+)$/), host = side[i].querySelector('.hl__val');
    host.textContent = ''; const s = (z) => { const n = document.createElement('small'); n.textContent = z; host.append(n); }; if (m[1]) s('about '); host.append(m[2] + ' '); s(m[3]);
  }
  const head = () => { const m = document.querySelector('.mast'); return m && getComputedStyle(m).position === 'sticky' ? m.offsetHeight : 0; }, glide = (top) => window.scrollBy({ top, behavior: calm.matches ? 'auto' : 'smooth' });
  // small screens: bring the button into view, but never push the scale (or, where it all fits, the question) off the top
  function reveal() {
    const foot = box.querySelector('.hl__foot').getBoundingClientRect().bottom + 12, top = box.getBoundingClientRect().top, room = window.innerHeight - head();
    const by = Math.min(foot - window.innerHeight, (foot - top <= room ? top : scale.getBoundingClientRect().top) - head() - 4); if (by > 0) glide(by);
  }
  const HOLD = 400; // a second tap this soon belongs to the first one: it must not answer the next question
  const early = (t) => performance.now() - t < HOLD;
  function ask() {
    let q = S.game.next(); if (!q) { S.game = C.create(D, S.seed + S.streak + 1); q = S.game.next(); }
    // clear the pans: what was in them drops away
    if (!calm.matches) S.tokens.forEach((t) => { if (t.node) S.falling.push({ node: t.node, from: t.node.getAttribute('transform'), t: 0 }); }); else piles.forEach((p) => { p.textContent = ''; });
    S.q = q; S.tokens = []; S.load = [0, 0]; S.push = 0; S.t = 0; state('ask'); S.asked = performance.now();
    $('hl-label').textContent = q.kind.label; $('hl-q').textContent = q.kind.q; $('hl-each').textContent = ''; box.dataset.hit = '0';
    [q.a, q.b].forEach((x, i) => { const n = side[i]; delete n.dataset.m; delete pans[i].dataset.m; n.style.setProperty('--c', COLOR[x.c]); put(n, 'hl__name', x.name); put(n, 'hl__place', [x.place, x.clue].filter(Boolean).join(' · ')); show(i, x.v, true); put(n, 'hl__fact', x.fact); taps[i].setAttribute('aria-label', [x.name, x.place, x.clue].filter(Boolean).join(', ')); }); // the answer is in place but out of sight, so nothing moves when it shows
    if (!calm.matches) [box.querySelector('.hl__ask'), box.querySelector('.hl__sides')].forEach((n) => { n.classList.remove('is-new'); void n.offsetWidth; n.classList.add('is-new'); });
    next.hidden = share.hidden = other.hidden = true; say.textContent = S.streak ? '' : S.hello || '';
    const up = box.querySelector('.hl__ask').getBoundingClientRect().top - head() - 8; if (up < 0 && S.log.length) glide(up); // small screens: the question must not start behind the header
    if (calm.matches) settle(); else wake();
  }
  function choose(i) {
    if (S.state !== 'ask') return; const q = S.q; S.pick = i; S.push = 0; S.t = 0; say.textContent = '';
    const most = Math.max(q.a.v, q.b.v) / q.size, gap = Math.min(0.06, 0.82 / most); S.tokens = [];
    show(0, 0); show(1, 0);
    [q.a, q.b].forEach((x, s) => { const all = x.v / q.size, n = Math.max(1, Math.ceil(all - 0.04)); for (let k = 0; k < n; k++) S.tokens.push({ side: s, i: k, n, part: Math.min(1, all - k), kind: x.token, color: COLOR[x.c], at: k * gap + s * gap * 0.5, lean: x.token === 'clock' ? 0 : f1(((k * 7919) % 5) * 0.5 - 1), done: false, node: null }); });
    S.picked = performance.now(); reveal();
    S.end = (Math.ceil(most) + 0.5) * gap + 0.32; state('drop');
    const tk = q.a.token; $('hl-each').textContent = 'One ' + tk + ' is ' + q.sizeText;
    if (calm.matches) { finish(); settle(); } else wake();
  }
  function finish() { S.tokens.forEach((t) => { if (!t.done) land(t); }); verdict(); }
  function verdict() {
    if (S.state !== 'drop') return; const q = S.q, right = S.pick === q.more, big = q.more ? q.b : q.a;
    if (right) { S.streak++; shelf(true); box.dataset.hit = '1'; Snd.right(); } else { topple(); Snd.wrong(); }
    if (navigator.vibrate && !calm.matches && window.matchMedia('(pointer: coarse)').matches) try { navigator.vibrate(right ? 12 : [18, 50, 18]); } catch (e) { /* not allowed */ }
    if (S.streak > S.best) { S.best = S.streak; if (LS) keep.set(LS, 'best', S.best); }
    $('hl-n').textContent = S.streak; $('hl-best').textContent = S.best; side[S.pick].dataset.m = right ? 'ok' : 'no'; S.log.push({ q, right }); pans[S.pick].dataset.m = right ? 'ok' : 'no'; S.at = performance.now();
    [q.a, q.b].forEach((x, i) => { const at = side[i].querySelector(x.own || !x.place ? '.hl__name' : '.hl__place'), l = document.createElement('a'); l.href = x.href; l.textContent = x.own || !x.place ? x.name : x.place; at.textContent = ''; at.append(l); if (!x.own && x.place && x.clue) at.append(' · ' + x.clue); });
    say.textContent = ''; const b = document.createElement('b'), over = right ? '' : S.vs != null ? (S.streak > S.vs ? ' You beat ' + S.vs + '.' : S.vs ? ' ' + S.vs + ' still stands.' : '') : S.streak > S.old && S.streak > 1 ? ' New best.' : '';
    b.textContent = right ? 'Right.' : 'No.'; b.style.setProperty('--c', right ? 'var(--ok)' : 'var(--no)'); say.append(b, ' ' + (!big.place && /^(United|Czech|Netherlands)/.test(big.name) ? 'The ' : '') + big.name + ' ' + (q.kind.mix ? (big.c === 'supply' ? 'made' : 'needs') : q.kind.verb === 'is' && / and /.test(big.name) ? 'are' : q.kind.verb) + ' ' + q.says.join(' ') + '.' + over);
    $('hl-live').textContent = say.textContent + ' ' + q.a.name + ', ' + q.a.text + '. ' + q.b.name + ', ' + q.b.text + '. ' + (right ? S.streak + ' in a row.' : 'The run ends at ' + S.streak + '.');
    state(right ? 'shown' : 'over'); next.textContent = right ? 'Next' : 'Play again'; next.hidden = false; share.hidden = other.hidden = right; share.textContent = 'Share'; log();
    if (SS) keep.set(SS, 'run', right ? { issue: D.issue, seed: S.seed, n: S.streak, vs: S.vs } : null);
    if (S.keys) next.focus({ preventScroll: true }); reveal();
  }
  function go() { if (S.state === 'drop') return finish(); if (S.state === 'over') { S.hello = ''; S.vs = null; begin(Math.floor(Math.random() * 2147483647), 0); } else if (S.state === 'shown') ask(); else return; if (S.keys) $('hl-q').focus({ preventScroll: true }); }
  function begin(seed, n, vs) {
    S.seed = seed; S.game = C.create(D, seed); S.streak = 0; S.old = S.best; S.log = []; if (vs != null) S.vs = vs;
    for (let i = 0; i < n; i++) { const q = S.game.next(); if (!q) break; S.streak++; S.log.push({ q, right: true }); } // back from a link: the same run, where it was
    $('hl-n').textContent = S.streak; $('hl-best').textContent = S.best; shelf(false); log(); ask();
  }

  /* ---------- the shelf and the list ---------- */
  const won = (q) => (q.more ? q.b : q.a).c; // a weight takes the color of the heavier thing
  function shelf(fresh) {
    const host = $('hl-shelf'), w = host.clientWidth || 200; host.textContent = ''; const got = S.log.filter((x) => x.right).map((x) => won(x.q)); if (fresh) got.push(won(S.q)); if (!got.length) return;
    const size = (i) => [8 + Math.min(i, 14) * 0.7, 11 + Math.min(i, 14) * 1.35], total = got.reduce((a, k, i) => a + size(i)[0] + 4, 0), k = Math.min(1, w / total), svg = el('svg', { viewBox: '0 0 ' + w + ' 40' }, host); let x = 0;
    got.forEach((c, i) => { const [a0, b] = size(i), a = a0 * k, y = 40; el('path', { class: 'hl__w' + (fresh && i === got.length - 1 ? ' is-new' : ''), style: '--c:' + COLOR[c], d: 'M' + f1(x) + ' ' + y + 'V' + f1(y - b) + 'H' + f1(x + a * 0.36) + 'V' + f1(y - b - 2.5) + 'H' + f1(x + a * 0.22) + 'V' + f1(y - b - 6) + 'H' + f1(x + a * 0.78) + 'V' + f1(y - b - 2.5) + 'H' + f1(x + a * 0.64) + 'V' + f1(y - b) + 'H' + f1(x + a) + 'V' + y + 'Z' }, svg); x += a + 4 * k; }); // a long run: every weight gets thinner, none overlap
  }
  function topple() { const l = [...$('hl-shelf').querySelectorAll('.hl__w')]; l.forEach((n, i) => { n.classList.remove('is-new'); n.style.transitionDelay = i * 28 + 'ms'; n.classList.add('is-down'); }); }
  function log() {
    const host = $('hl-log'), unit = (q) => Math.max(q.a.v, q.b.v); host.textContent = ''; $('hl-run').hidden = !S.log.length;
    S.log.slice().reverse().forEach(({ q, right }) => {
      const li = document.createElement('li'), t = document.createElement('span'); t.className = 'label'; t.textContent = q.kind.q + (right ? '' : ' Missed'); li.dataset.m = right ? 'ok' : 'no'; li.append(t);
      (q.more ? [q.b, q.a] : [q.a, q.b]).forEach((x) => { const r = document.createElement('div'), a = document.createElement('a'), b = document.createElement('b'), i = document.createElement('i'); r.className = 'hl__bar'; r.style.setProperty('--c', 'var(--' + x.c + ')'); a.href = x.href; a.textContent = x.name; b.textContent = x.text; i.style.width = ((x.v / unit(q)) * 100).toFixed(1) + '%'; r.append(a, b, i); li.append(r); });
      host.append(li);
    });
  }

  /* ---------- sharing: the link carries the issue, the seed and the score, so a friend gets the same questions ---------- */
  const link = () => 'https://uranograph.com/play/higher/#' + D.issue + '.' + S.seed.toString(36) + '.' + S.streak;
  const text = () => 'Which is more? ' + S.streak + ' in a row on the uranium scale.\n' + S.log.slice(-16).map((x) => (!x.right ? '⬛' : won(x.q) === 'supply' ? '🟨' : '🟦')).join('') + '\n' + link();
  share.addEventListener('click', () => {
    const ok = (t) => { share.textContent = $('hl-live').textContent = t; setTimeout(() => { share.textContent = 'Share'; }, 1600); };
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) navigator.share({ text: text() }).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(text()).then(() => ok('Copied'), () => ok('Could not copy'));
  });
  function open() {
    const m = location.hash.match(/^#(\d+)\.([0-9a-z]{1,7})\.(\d{1,3})$/), old = SS && keep.get(SS, 'run');
    if (m) { const same = +m[1] === D.issue, vs = +m[3]; history.replaceState(null, '', location.pathname); S.hello = same ? 'A friend got ' + vs + ' on these questions. Your turn.' : 'A friend got ' + vs + '. Your turn.'; S.vs = vs; return begin(same ? parseInt(m[2], 36) % 2147483647 : Math.floor(Math.random() * 2147483647), 0, vs); }
    if (old && old.issue === D.issue && old.n > 0 && old.n < 400) return begin(old.seed, old.n, old.vs);
    begin(Math.floor(Math.random() * 2147483647), 0);
  }

  /* ---------- hands on ---------- */
  taps.forEach((b, i) => {
    const lean = (v) => { if (S.state !== 'ask' || calm.matches || (v > 0.5 && early(S.asked))) return; S.push = (i ? 1 : -1) * v; wake(); };
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') lean(0.2); }); b.addEventListener('pointerdown', () => { S.keys = false; lean(0.85); });
    ['pointerleave', 'pointercancel'].forEach((n) => b.addEventListener(n, () => lean(0))); b.addEventListener('focus', () => { if (S.keys) lean(0.3); }); b.addEventListener('blur', () => lean(0));
    b.addEventListener('click', (e) => { if (e.detail && early(S.asked)) return; choose(i); }); // detail is 0 for a key press
  });
  $('hl-field').addEventListener('click', (e) => { if (e.target.closest('a, button')) return; if ((S.state === 'drop' && !early(S.picked)) || (S.state === 'shown' && !early(S.at))) go(); });
  next.addEventListener('click', go);
  document.addEventListener('pointerdown', () => { S.keys = false; }, true);
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; S.keys = true;
    const r = box.getBoundingClientRect(); if (r.bottom < 120 || r.top > window.innerHeight - 120) return;
    if (S.state === 'ask' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); if (!e.repeat) choose(e.key === 'ArrowRight' ? 1 : 0); }
    else if ((e.key === 'Enter' || e.key === ' ') && S.state !== 'ask' && !e.target.closest('a, button, summary')) { e.preventDefault(); if (!e.repeat) go(); }
  });
  window.addEventListener('hashchange', () => { if (/^#\d+\./.test(location.hash)) open(); });
  low.addEventListener('change', () => { build(); });
  let wide0 = 0; new ResizeObserver(() => { const w = scale.clientWidth; if (w && w !== wide0) { wide0 = w; build(); shelf(false); } }).observe(scale);
  wide0 = scale.clientWidth; build(); open(); if (!calm.matches) { S.om = 0.9; wake(); } // a nudge, so the beam is seen to be loose
  window.__higher = { S, choose, go, text }; // for the site's own tests
})();
