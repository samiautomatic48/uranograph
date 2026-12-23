/* Two countries as one mirrored cross-section. The top half of this file is the drawing: plain functions that turn two
   country records into HTML. scripts/build-compare.mjs runs them to write the first pair into the page, and the bottom
   half runs them again in the browser whenever the pair changes. Nothing here knows a number of its own. */
(function () {
  'use strict';
  const LB = 2599.8; // lb U3O8 per tonne U
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const nf = (v, d) => (+v).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  const inn = (c) => (c.the ? 'the ' : '') + c.n, up = (s) => s.charAt(0).toUpperCase() + s.slice(1), plural = (n, w) => nf(n) + ' ' + w + (n === 1 ? '' : 's');
  const RUN = 0, IDLE = 1, BUILD = 2, PLAN = 3, SHUT = 4, count = (c, k) => c.u.filter((u) => u[2] === k).length;

  const guess = (c, i) => (c.g && c.g.includes(i) ? 'about ' : ''); // that year's figure is somebody's estimate
  // the newest year on record for a country, and what it mined then
  function last(data, c) { if (c.m) for (let i = c.m.length - 1; i >= 0; i--) if (c.m[i] != null) return { v: c.m[i], y: data.years[i], g: guess(c, i) }; return { v: 0, y: null, g: '' }; }
  const amount = (tu, unit) => { if (unit !== 'lb') return tu > 0 && tu < 1 ? 'under 1' : nf(tu); const v = (tu * LB) / 1e6; return v > 0 && v < 0.01 ? 'under 0.01' : nf(v, v >= 10 ? 1 : 2); };
  const word = (unit) => (unit === 'lb' ? 'million lb' : 'tonnes');
  // what the reactors need is a model, so it is said with two figures, or three when the first one is a 1
  function about(tu, unit) { const v = unit === 'lb' ? (tu * LB) / 1e6 : tu; if (!(v > 0)) return '0'; const e = Math.floor(Math.log10(v)) - (v / 10 ** Math.floor(Math.log10(v)) < 2 ? 2 : 1); return 'about ' + nf(e < 0 ? v : Math.round(v / 10 ** e) * 10 ** e, unit === 'lb' ? Math.max(0, -e) : 0); }
  // uranium sites in a country that mines none today
  const sites = (c) => [c.p ? plural(c.p, 'uranium project') + ', not yet producing' : '', c.k ? plural(c.k, 'idle site') : ''].filter(Boolean).join(', and ');

  /* ---------- one or two plain sentences ---------- */
  function say(data, a, b) {
    const ma = last(data, a).v, mb = last(data, b).v, ra = count(a, RUN), rb = count(b, RUN), out = [];
    if (ma > 0 && mb > 0) {
      const [p, q, r] = ma >= mb ? [a, b, ma / mb] : [b, a, mb / ma];
      out.push(r < 1.05 ? up(inn(a)) + ' and ' + inn(b) + ' mine about the same amount of uranium.' : up(inn(p)) + ' mines ' + (r >= 1000 ? 'more than a thousand times as much uranium as ' : 'about ' + (r < 1.85 ? nf((r - 1) * 100) + '% more uranium than ' : r < 2.25 ? 'twice as much uranium as ' : nf(r >= 100 ? Math.round(r / 10) * 10 : r) + ' times as much uranium as ')) + inn(q) + '.');
    } else if (a.q && b.q) out.push('Both mine uranium, but neither publishes a figure.');
    else if ((ma > 0 || a.q) && (mb > 0 || b.q)) out.push(up(inn(a.q ? b : a)) + ' and ' + inn(a.q ? a : b) + ' both mine uranium, but ' + inn(a.q ? a : b) + ' publishes no figure.');
    else if (ma > 0 || mb > 0) out.push('Only ' + inn(ma > 0 ? a : b) + ' mines uranium.');
    else if (a.q || b.q) out.push('Only ' + inn(a.q ? a : b) + ' mines uranium, and it publishes no figure.');
    else if (!ra && !rb) return 'Neither mines uranium or runs a reactor.';
    else out.push('Neither mines uranium.');
    if (ra && rb) out.push(ra === rb ? 'Each runs ' + plural(ra, 'reactor') + '.' : up(inn(ra > rb ? a : b)) + ' runs ' + plural(Math.max(ra, rb), 'reactor') + ', ' + inn(ra > rb ? b : a) + ' ' + nf(Math.min(ra, rb)) + '.');
    else if ((ra && (ma > 0 || a.q) && !(mb > 0 || b.q)) || (rb && (mb > 0 || b.q) && !(ma > 0 || a.q))) out.push('It also runs ' + plural(ra + rb, 'reactor') + '.');
    else if (ra || rb) out.push('Only ' + inn(ra ? a : b) + ' runs reactors' + (ra + rb === 1 ? ', and just one.' : ': ' + nf(ra + rb) + ' of them.'));
    else out.push('Neither runs a reactor.');
    return esc(out.join(' '));
  }

  /* ---------- could its own mines feed its reactors? ---------- */
  function feed(data, c, unit) {
    const l = last(data, c), n = c.need, w = word(unit), r = n ? l.v / n : 0, needs = 'needs ' + about(n, unit) + ' ' + w + ' a year';
    if (c.q) return { big: n ? 'Not known' : 'No reactors to feed', sub: n ? needs : 'mines uranium, amount not published' };
    if (!(l.v > 0)) return { big: n ? 'No, it mines none' : 'No reactors to feed', sub: n ? needs : sites(c) || 'and no uranium mined', more: n ? sites(c) : '' };
    if (!n) return { big: 'No reactors to feed', sub: 'mines ' + l.g + amount(l.v, unit) + ' ' + w + ' a year' };
    const old = l.y !== data.years[data.years.length - 1]; // the newest figure can be a year behind
    const sub = (old ? 'mined ' : 'mines ') + l.g + amount(l.v, unit) + (old ? ' in ' + l.y : '') + ', ' + needs;
    if (r >= 1.95) return { big: 'Yes, about ' + nf(r) + ' times over', sub, yes: 1 };
    if (r >= 1) return { big: r < 1.02 ? 'Yes, just' : 'Yes, with ' + nf((r - 1) * 100) + '% to spare', sub, yes: 1 };
    return { big: r < 0.005 ? 'No, under 1% of its need' : 'No, about ' + nf(r * 100) + '% of its need', sub };
  }

  /* ---------- pieces of the drawing ---------- */
  const TOWER = 'M3.2 1h13.6c-1.9 7-1.6 14 2.7 22.5H.5C4.8 15 5.1 8 3.2 1Z';
  const DEFS = '<svg class="cmp__defs" width="0" height="0" aria-hidden="true"><defs>' +
    '<clipPath id="tw-low"><path d="M0 11.5h20V24H0z"/></clipPath>' +
    '<symbol id="tw0" viewBox="0 0 20 24"><path d="' + TOWER + '"/></symbol>' +
    '<symbol id="tw2" viewBox="0 0 20 24"><path fill="none" vector-effect="non-scaling-stroke" d="' + TOWER + '"/><path clip-path="url(#tw-low)" d="' + TOWER + '"/></symbol>' +
    '<symbol id="tw3" viewBox="0 0 20 24"><path fill="none" vector-effect="non-scaling-stroke" d="' + TOWER + '"/></symbol></defs></svg>';
  const KIND = ['running', 'idle', 'being built', 'planned', 'closed for good'];
  const tower = (u) => { const k = u[2]; return '<svg class="tw tw--' + k + '" data-t="' + esc(u[0] + '|' + (u[1] ? nf(u[1]) + ' MW, ' : '') + KIND[k] + (k === RUN && u[4] ? ' since ' + u[4] : k === BUILD && u[3] ? ' since ' + u[3] : '')) + '"><use href="#tw' + (k === BUILD ? 2 : k === PLAN || k === SHUT ? 3 : 0) + '"/></svg>'; };
  const head = (l, name, r) => '<div class="band__h"><b>' + l + '</b><span class="label">' + name + '</span><b>' + r + '</b></div>';
  const two = (f, a, b) => f(a, 'l') + f(b, 'r');

  function bandOf(a, b, kinds, name, cls) {
    const list = (c) => c.u.filter((u) => kinds.includes(u[2])), n = (c) => count(c, kinds[0]);
    if (!list(a).length && !list(b).length && !cls) return '';
    const also = (c) => { const t = [[IDLE, 'idle'], [SHUT, 'closed']].filter(([k]) => kinds.includes(k) && count(c, k)).map(([k, w]) => nf(count(c, k)) + ' ' + w); return t.length ? '<small>' + t.join(', ') + '</small>' : ''; };
    return '<div class="band' + (cls ? ' ' + cls : '') + (list(a).length || list(b).length ? '' : ' band--bare') + '">' + head(also(a) + '<em>' + nf(n(a)) + '</em>', name, '<em>' + nf(n(b)) + '</em>' + also(b)) +
      '<div class="band__b">' + two((c, s) => '<div class="tws tws--' + s + '" aria-hidden="true">' + list(c).map(tower).join('') + '</div>', a, b) + '</div></div>';
  }

  function timeBand(a, b) {
    const list = (c) => c.u.filter((u) => u[5] != null); if (!list(a).length && !list(b).length) return '';
    // the scale runs to the slowest build of either country. A country with a long record may stop where nearly all of
    // its reactors do; the few that took longer then sit at the edge, marked "+"
    const ysOf = (c) => list(c).map((u) => u[5]).sort((p, q) => p - q), end = (y) => (y.length > 20 ? y[Math.ceil(y.length * 0.95) - 1] : y[y.length - 1] || 0);
    const A = ysOf(a), B = ysOf(b), longest = Math.max(A[A.length - 1] || 0, B[B.length - 1] || 0), max = Math.max(10, Math.ceil(Math.max(end(A), end(B)) / 5) * 5), step = max > 25 ? 10 : 5, ticks = [];
    for (let v = step; v <= max; v += step) ticks.push(v);
    const pct = (v) => (Math.min(1, v / max) * 100).toFixed(2) + '%', few = (y) => { const t = y.map((v) => nf(v, 1)), l = t.pop(); return '<small>' + (l ? nf(y.length) + ' built: ' + (t.length ? t.join(', ') + ' and ' : '') + l : 'none finished') + '</small>'; };
    const big = (c, y) => (c.bt == null ? few(y) : '<em>' + nf(c.bt, 1) + '</em>'); // too few to call any time typical: say each one
    const side = (c, s) => '<div class="days days--' + s + '" aria-hidden="true">' + ticks.map((v) => '<span style="--x:' + pct(v) + '">' + v + (v === max && longest > max ? '+' : '') + '</span>').join('') +
      (c.bt == null ? '' : '<u style="--x:' + pct(c.bt) + '"></u>') +
      list(c).map((u, i) => '<i style="--x:' + pct(u[5]) + ';--y:' + (8 + ((i * 37) % 53)) + '%" data-t="' + esc(u[0] + '|' + nf(u[5], 1) + ' years to build, ' + u[6] + ' to ' + u[7]) + '"></i>').join('') + '</div>';
    return '<div class="band band--time">' + head(big(a, A), a.bt || b.bt ? 'Typical years to build' : 'Years to build', big(b, B)) + '<div class="band__b">' + two(side, a, b) + '</div></div>';
  }

  function maps(data, a, b) {
    if (!a.map || !b.map) return '';
    const km = Math.max(a.map.km, b.map.km, data.km); // data.km: no outline is drawn larger than its detail allows
    const dot = (l, k) => ['', 0, 1].map((live) => { if (live === '') return ''; const d = l.filter((p) => (live ? p[2] : !p[2])).map((p) => 'M' + p[0] + ' ' + p[1] + 'h0').join(''); return d ? '<path class="pt pt--' + k + '" d="' + d + '"/>' + (live ? '' : '<path class="pt pt--hole" d="' + d + '"/>') : ''; }).join('');
    return two((c, s) => { const m = c.map, wide = ((m.km / km) * (m.w / Math.max(m.w, m.h))).toFixed(4); return '<div class="map map--' + s + '" aria-hidden="true"><svg viewBox="0 0 ' + m.w + ' ' + m.h + '" style="--f:' + wide + '"><path class="land" d="' + m.d + '"/>' + (m.x ? '<path class="land land--open" d="' + m.x + '"/>' : '') + dot(m.r, 'r') + dot(m.m, 'm') + '</svg>' + (m.x ? '<span class="map__note">Dotted: disputed</span>' : '') + '</div>'; }, a, b);
  }

  const FRAME = '<svg class="rig" viewBox="0 0 64 92" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="32" cy="15" r="11.5"/><circle cx="32" cy="15" r="2"/><path d="M32 3.5v23M20.5 15h23M23.9 6.9l16.2 16.2M40.1 6.9 23.9 23.1M24 18 14 91M40 18l10 73M21.6 36h20.8M19 55h26M16.5 74h31M21.6 36 45 55M42.4 36 19 55M19 55l28.5 19M45 55 16.5 74M43.5 15v76"/></g></svg>';
  const HATCH = '<svg class="turf" width="100%" height="12" aria-hidden="true"><defs><pattern id="turf" width="34" height="12" patternUnits="userSpaceOnUse"><path d="M2 11 11 1M8 11 17 1M14 11 23 1" stroke="currentColor" stroke-width="1" fill="none"/></pattern></defs><rect width="100%" height="12" fill="url(#turf)"/></svg>';

  // the rock between the years: one thin line per layer, level at the shaft and uneven further out, the same on both sides
  function rock(n) {
    let d = '', x; const seed = (i, k) => { x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) - 0.5; };
    for (let i = 0; i <= n; i++) for (const m of [-1, 1]) { let px = 0, py = 0; d += 'M' + (600 + m * 30) + ' ' + i * 10; for (let k = 1; k <= 6; k++) { const nx = 30 + k * 95, ny = seed(i, k) * Math.min(9, 1.6 * k) + seed(0, k) * 1.5 * k; const cx = (px || 30) + 47; d += 'C' + [600 + m * cx, (i * 10 + py).toFixed(1), 600 + m * cx, (i * 10 + ny).toFixed(1), 600 + m * nx, (i * 10 + ny).toFixed(1)].join(' '); px = nx; py = ny; } }
    return '<svg class="rock" viewBox="0 0 1200 ' + n * 10 + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + '"/></svg>';
  }

  const dug = (c) => !!c.m && c.m.some((v) => v > 0);
  // the year the lift starts at: the newest one with a figure on either side
  const newest = (data, a, b) => { let i = data.years.length - 1; while (i > 0 && ![a, b].some((c) => c.m && c.m[i] != null)) i--; return i; };

  function deep(data, a, b, unit, sel) {
    const max = Math.max(1, a.need, b.need, ...(a.m || [0]), ...(b.m || [0])), ys = data.years, w = word(unit);
    const f = [feed(data, a, unit), feed(data, b, unit)];
    const answer = '<div class="ans"><p class="label">Could it feed its own reactors?</p>' + [a, b].map((c, i) => '<div class="ans__s"><b' + (f[i].yes ? ' class="yes"' : '') + '>' + esc(f[i].big) + '</b><span>' + esc(f[i].sub) + '</span>' + (f[i].more ? '<span>' + esc(f[i].more) + '</span>' : '') + '</div>').join('') + '</div>';
    const need = two((c, s) => { if (!c.need) return ''; const t = 'needs ' + about(c.need, unit); return '<div class="need need--' + s + '" style="--v:' + (c.need / max).toFixed(4) + ';--ch:' + t.length + '"><i></i><span>' + t + '</span></div>'; }, a, b);
    const cell = (c, i) => {
      const v = c.m ? c.m[i] : null, part = (v || 0) / max;
      return '<div class="lay__s" role="cell" style="--v:' + part.toFixed(4) + '">' + (v > 0 ? '<i></i>' : '') + '<b' + (part > 0.62 ? ' class="in"' : '') + '>' + (v == null ? (dug(c) ? 'no figure yet' : '') : (v > 0 ? guess(c, i) : '') + amount(v, unit)) + '</b></div>';
    };
    // a side with nothing to see gets a line of text instead: no mining, no figure, or too little to show at this scale
    const quiet = (c) => { if (c.q) return 'Mines uranium, but publishes no figure.'; if (!dug(c)) return 'No uranium mined from ' + ys[0] + ' to ' + ys[ys.length - 1] + '.'; const m = Math.max(...c.m); return m / max < 0.02 ? 'Never more than ' + amount(m, unit) + ' ' + (unit === 'lb' ? w : m === 1 ? 'tonne' : w) + ' a year since ' + ys[0] + '.' : ''; };
    const dry = quiet(a) === quiet(b) ? (quiet(a) ? '<p class="dry dry--mid"><span>' + quiet(a) + '</span></p>' : '') : two((c, s) => (quiet(c) ? '<p class="dry dry--' + s + '"><span>' + quiet(c) + '</span></p>' : ''), a, b);
    if (!dug(a) && !dug(b)) return HATCH + '<div class="wrap">' + answer + '<div class="lays lays--none' + (a.need || b.need ? '' : ' lays--bare') + '">' + need + dry + '</div></div>';
    const order = ys.map((y, i) => i).reverse(), at = order.indexOf(sel == null ? newest(data, a, b) : sel);
    const nice = [1, 2, 5].flatMap((k) => [0, 1, 2, 3, 4].map((e) => k * 10 ** e)).sort((p, q) => q - p).find((v) => v <= max * 0.4) || 1, bar = unit === 'lb' ? [1, 2, 5].flatMap((k) => [-2, -1, 0, 1].map((e) => k * 10 ** e)).sort((p, q) => q - p).find((v) => (v * 1e6) / LB <= max * 0.4) || 0.01 : nice;
    return HATCH + '<div class="wrap">' + answer + '<div class="lays" id="cmp-lays" style="--n:' + ys.length + ';--at:' + at + '">' + rock(ys.length) + need +
      '<div class="cable" aria-hidden="true"></div><div role="table" aria-label="Uranium mined each year, ' + w + '"><div class="vh" role="row"><span role="columnheader">' + esc(a.n) + '</span><span role="columnheader">Year</span><span role="columnheader">' + esc(b.n) + '</span></div>' +
      order.map((i, k) => '<div class="lay' + (k === at ? ' is-on' : '') + '" role="row" data-i="' + i + '">' + cell(a, i) + '<span role="rowheader"><u>' + ys[i] + '</u></span>' + cell(b, i) + '</div>').join('') + '</div>' +
      dry +
      '<div class="lift cmp-js" id="cmp-lift" role="slider" tabindex="0" aria-orientation="vertical" aria-label="Year" aria-valuemin="' + ys[0] + '" aria-valuemax="' + ys[ys.length - 1] + '"></div></div>' +
      '<div class="lays__f"><span class="rule" style="--v:' + ((unit === 'lb' ? (bar * 1e6) / LB : bar) / max).toFixed(4) + '"><i></i><small>' + nf(bar, bar < 1 ? (bar < 0.1 ? 2 : 1) : 0) + ' ' + w + '</small></span><small class="cmp-js">Move the lift to read any year</small></div></div>';
  }

  function draw(data, a, b, unit, sel) {
    const most = Math.max(...[a, b].flatMap((c) => [count(c, RUN) + count(c, IDLE) + count(c, SHUT), count(c, BUILD), count(c, PLAN)]));
    const size = most <= 6 ? 's1' : most <= 16 ? 's2' : most <= 48 ? 's3' : 's4';
    const sky = maps(data, a, b) + '<div class="bands bands--' + size + '">' + timeBand(a, b) + bandOf(a, b, [PLAN], 'Planned') + bandOf(a, b, [BUILD], 'Being built') + bandOf(a, b, [RUN, IDLE, SHUT], 'Reactors running', 'band--run') + '</div>' + (dug(a) || dug(b) || a.q || b.q ? FRAME : '');
    const go = '<span>' + [a, b].map((c) => (c.page ? '<a href="../countries/' + c.s + '/">More on ' + esc(inn(c)) + '</a>' : '')).join('</span><span>') + '</span>';
    return { say: say(data, a, b), sky, deep: deep(data, a, b, unit, sel), go };
  }

  const C = (window.UCompare = { draw, say, feed, last, amount, about, DEFS });
  if (typeof document === 'undefined') return;

  /* ---------- in the browser ---------- */
  const $ = (id) => document.getElementById(id), src = $('cmp-data'); if (!src) return;
  const root = document.documentElement, data = JSON.parse(src.textContent), by = new Map(data.countries.map((c) => [c.s, c])), N = data.years.length;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
  const home = [$('cmp-a').querySelector('[selected]').value, $('cmp-b').querySelector('[selected]').value];
  const st = { a: null, b: null, unit: get('u.unit') === 'lb' ? 'lb' : 'tU', sel: null, ride: 0 };
  const low = (v) => String(v || '').trim().toLowerCase();
  const asked = () => { const q = new URLSearchParams(location.search), a = by.get(low(q.get('a'))), b = by.get(low(q.get('b'))); const p = [a || by.get(home[b && b.s === home[0] ? 1 : 0]), b || by.get(home[a && a.s === home[1] ? 0 : 1])]; return p[0] === p[1] ? [p[0], by.get(home[p[0].s === home[1] ? 0 : 1])] : p; };
  const address = () => '?a=' + st.a.s + '&b=' + st.b.s;

  function choose(i, by_) { // move the lift to a year
    i = Math.max(0, Math.min(N - 1, i)); if (by_) { st.ride = 0; st.sel = i; }
    st.at = i; const lays = $('cmp-lays'); if (!lays) return;
    lays.style.setProperty('--at', N - 1 - i);
    lays.querySelectorAll('.lay').forEach((r) => r.classList.toggle('is-on', +r.dataset.i === i));
    const lift = $('cmp-lift'), read = (c) => c.n + ' ' + (c.q ? 'no figure' : c.m ? (c.m[i] == null ? 'no figure yet' : C.amount(c.m[i], st.unit) + ' ' + word(st.unit)) : 'none');
    lift.setAttribute('aria-valuenow', data.years[i]); lift.setAttribute('aria-valuetext', data.years[i] + ': ' + read(st.a) + ', ' + read(st.b));
  }

  function wire() {
    const lays = $('cmp-lays'), lift = $('cmp-lift'); if (!lays) return;
    const rows = lays.querySelector('[role=table]'), at = (e) => { const r = rows.getBoundingClientRect(); return N - 1 - Math.floor(((e.clientY - r.top) / r.height) * N); };
    // a mouse only looks: the lift goes back when it leaves. A click, a drag or a key makes the year stay.
    const rest = () => (st.sel == null ? newest(data, st.a, st.b) : st.sel);
    lays.addEventListener('pointermove', (e) => { if (lays.dataset.drag) choose(at(e), 1); else if (e.pointerType === 'mouse' && !st.ride) choose(at(e)); });
    lays.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !st.ride && !lays.dataset.drag) choose(rest()); });
    lays.addEventListener('click', (e) => choose(at(e), 1));
    lift.addEventListener('pointerdown', (e) => { lays.dataset.drag = '1'; lift.setPointerCapture(e.pointerId); st.ride = 0; });
    ['pointerup', 'pointercancel'].forEach((k) => lift.addEventListener(k, () => { delete lays.dataset.drag; }));
    lift.addEventListener('keydown', (e) => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[e.key], j = e.key === 'Home' ? 0 : e.key === 'End' ? N - 1 : d ? st.at + d : null; if (j == null) return; e.preventDefault(); choose(j, 1); });
    choose(rest());
  }

  const grow = () => [...$('cmp-deep').querySelectorAll('.need, .lay__s')];
  const keyOf = (el) => (el.classList.contains('need') ? el.className.slice(5, 12) : el.parentElement.dataset.i + (el === el.parentElement.firstElementChild ? 'l' : 'r'));
  function show(a, b, how) {
    const was = new Map(grow().map((el) => [keyOf(el), el.style.getPropertyValue('--v')])), changed = a !== st.a || b !== st.b;
    if (changed && !(a === st.b && b === st.a)) { st.sel = null; st.ride = 0; } // a new pair starts at its newest year
    st.a = a; st.b = b; const d = draw(data, a, b, st.unit, st.sel);
    if (changed) { $('cmp-say').innerHTML = d.say; $('cmp-sky').innerHTML = d.sky; $('cmp-sky').classList.toggle('is-new', !calm() && how !== 'first'); }
    $('cmp-deep').innerHTML = d.deep; $('cmp-go').innerHTML = d.go; wire();
    if (changed && how !== 'first' && !calm()) { // the seams slide from the old pair to the new one
      const now = grow().map((el) => [el, el.style.getPropertyValue('--v')]); now.forEach(([el]) => { el.style.setProperty('--v', was.get(keyOf(el)) || 0); });
      void $('cmp-deep').offsetWidth; $('cmp-deep').classList.add('is-moving'); now.forEach(([el, v]) => el.style.setProperty('--v', v));
      clearTimeout(show.t); show.t = setTimeout(() => $('cmp-deep').classList.remove('is-moving'), 1100);
    }
    [['a', a], ['b', b]].forEach(([k, c]) => { $('cmp-' + k).value = c.s; $('cmp-n' + k).textContent = c.n; });
    document.title = up(inn(a)) + ' and ' + inn(b) + ' compared · Uranograph';
    document.querySelectorAll('.cmp__pairs a').forEach((l) => { const here = l.getAttribute('href') === address(); if (here) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current'); });
    if (how === 'push') history.pushState(null, '', address()); else if (how === 'replace') history.replaceState(null, '', address());
  }

  [['a', 'b'], ['b', 'a']].forEach(([me, other]) => $('cmp-' + me).addEventListener('change', (e) => { const c = by.get(e.target.value), old = st[me], p = { [me]: c, [other]: c === st[other] ? old : st[other] }; show(p.a, p.b, 'replace'); }));
  $('cmp-swap').addEventListener('click', () => show(st.b, st.a, 'replace'));
  $('cmp-any').addEventListener('click', () => { const l = data.countries.filter((c) => count(c, RUN) || count(c, BUILD) || C.last(data, c).v > 0), any = (not) => { let c; do c = l[Math.floor(Math.random() * l.length)]; while (not.includes(c)); return c; }, a = any([st.a, st.b]); show(a, any([st.a, st.b, a]), 'push'); });
  document.querySelector('.cmp__pairs').addEventListener('click', (e) => { const l = e.target.closest('a'); if (!l || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); const q = new URLSearchParams(l.getAttribute('href')); show(by.get(q.get('a')), by.get(q.get('b')), 'push'); });
  document.querySelectorAll('.cmp__tools [data-u]').forEach((x) => { const mark = () => document.querySelectorAll('.cmp__tools [data-u]').forEach((y) => y.setAttribute('aria-pressed', String(y.dataset.u === st.unit))); mark(); x.addEventListener('click', () => { st.unit = x.dataset.u; set('u.unit', st.unit); mark(); show(st.a, st.b); }); });
  $('cmp-copy').addEventListener('click', () => {
    const x = $('cmp-copy'), url = location.origin + location.pathname + address(), done = (t) => { x.textContent = t; setTimeout(() => { x.textContent = 'Copy link'; }, 1800); };
    if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ title: document.title, url }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => done('Copied'), () => { show(st.a, st.b, 'replace'); done('Copy it from the address bar'); }); else { show(st.a, st.b, 'replace'); done('Copy it from the address bar'); }
  });
  addEventListener('popstate', () => { const [a, b] = asked(); show(a, b); });

  // what a tower or a dot stands for
  const tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('aria-hidden', 'true'); document.body.appendChild(tip);
  const hide = () => { tip.dataset.on = '0'; }, point = (e) => {
    const el = e.target.closest && e.target.closest('[data-t]'); if (!el) return hide();
    const [t, s] = el.dataset.t.split('|'), r = el.getBoundingClientRect(); tip.innerHTML = '<div class="tip__t">' + esc(t) + '</div><div class="tip__s">' + esc(s) + '</div>'; tip.dataset.on = '1';
    const w = tip.offsetWidth, h = tip.offsetHeight, x = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)), y = r.top - h - 8 < 64 ? r.bottom + 8 : r.top - h - 8; tip.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0)';
  };
  $('cmp-sky').addEventListener('pointerover', point); $('cmp-sky').addEventListener('pointerleave', hide); $('cmp-sky').addEventListener('click', point); addEventListener('scroll', hide, { passive: true });

  const fold = $('cmp-all'); if (fold) fold.open = false; // open for readers without JavaScript
  { // an address that names no country, the same one twice or only one is put right, so the wrong one is not shared again
    const [a, b] = asked(), q = new URLSearchParams(location.search); show(a, b, 'first'); root.classList.remove('cmp-wait');
    if ((q.has('a') || q.has('b')) && (q.get('a') !== a.s || q.get('b') !== b.s)) history.replaceState(null, '', address());
  }

  // the first time the shaft comes into view, the lift rides up from the oldest year to the newest
  if (window.IntersectionObserver && !calm()) {
    const io = new IntersectionObserver((es) => { if (!es.some((e) => e.isIntersecting)) return; io.disconnect(); if (st.sel != null) return; const t0 = performance.now(), lasts = 1900, to = newest(data, st.a, st.b); st.ride = 1; const step = (t) => { if (!st.ride) return; const k = Math.min(1, (t - t0) / lasts), e = 1 - Math.pow(1 - k, 2.2); choose(Math.round(e * to)); if (k < 1) requestAnimationFrame(step); else st.ride = 0; }; requestAnimationFrame(step); }, { threshold: 0.45 });
    const lays = $('cmp-lays'); if (lays) io.observe(lays);
  }
})();
