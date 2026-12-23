/* /owners/: makes the ownership map live. The first map and the list are already in the page; this adds the switch between
   output and plans, picking an owner, and tracing who shares a mine. Geometry and drawing are in owners-geo.js. */
(function () {
  'use strict';
  const G = window.OwnersGeo, root = document.getElementById('map'), D = JSON.parse(document.getElementById('own-data').textContent);
  const $ = (q, el) => (el || root).querySelector(q), $$ = (q, el) => [...(el || root).querySelectorAll(q)], wide = matchMedia('(min-width: 640px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const S = { view: 'now', o: null, m: null, all: false }, svgs = Object.fromEntries($$('.own-map').map((s) => [s.dataset.shape, s])), drawn = {};
  const shape = () => (wide.matches ? 'wide' : 'tall'), head = $('.own-panel__h'), pane = $('.own-panel__b'), tip = document.createElement('div');
  tip.className = 'tip'; tip.setAttribute('aria-hidden', 'true'); document.body.appendChild(tip);
  const held = (o) => D.hold.filter((h) => h[0] === o).map((h) => ({ m: h[1], pct: h[2], named: h[3], land: h[4], v: (D.mines[h[1]][S.view] * h[2]) / 100 })).filter((h) => h.v > 0).sort((a, b) => b.v - a.v);
  const holders = (m) => D.hold.filter((h) => h[1] === m).map((h) => ({ o: h[0], pct: h[2] })).sort((a, b) => b.pct - a.pct);
  const pc = (v) => (v < 1 ? String(+v.toFixed(2)) : v % 1 && v > 99 ? v.toFixed(1) : String(Math.round(v * 10) / 10)) + '%';
  const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

  /* ---------- the map ---------- */
  function draw() {
    const k = shape(), svg = svgs[k], map = G.compose(D.maps[k].g, D.maps[k][S.view]);
    if (drawn[k] !== S.view) svg.innerHTML = G.markup(D, k, S.view, map); drawn[k] = S.view; svg.dataset.live = '1'; svg._map = map; mark();
  }
  let run = 0;
  function morph(from, to) {
    const k = shape(), svg = svgs[k], g = D.maps[k].g, A = D.maps[k][from], B = D.maps[k][to], me = ++run;
    if (calm.matches || !svg.animate) return draw();
    tip.dataset.on = '0'; drawn[k] = null; const step = G.tween(g, A, B), t0 = performance.now(), T = 1100, ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const frame = (now) => {
      if (me !== run) return; const x = Math.min(1, (now - t0) / T); if (x >= 1) return draw();
      svg.innerHTML = G.markup(D, k, to, G.compose(g, step(ease(x))), { step: g.step * 2.4, quiet: true });
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  // the picked owner, and the pieces of one mine wherever they lie
  function mark() {
    const svg = svgs[shape()], pick = $('.own-pick', svg), under = $('.own-under', svg); if (!pick) return; 
    const leaves = $$('.own-mines path', svg), own = S.o == null ? [] : [...new Set(leaves.filter((p) => +p.dataset.o === S.o).map((p) => p.dataset.t))]; svg.classList.toggle('is-picked', own.length > 0 || S.m != null); let out = '', low = '';
    leaves.forEach((p) => { const on = S.m != null ? +p.dataset.m === S.m : S.o != null && +p.dataset.o === S.o; if (on) low += '<path class="k-' + D.lands[+p.dataset.t].tone[0] + '" d="' + p.getAttribute('d') + '"/>'; });
    $$('.own-name', svg).forEach((n) => n.classList.toggle('is-off', S.m != null ? !D.hold.some((h) => h[1] === S.m && h[0] === +n.dataset.o) : own.length > 0 && +n.dataset.o !== S.o));
    own.forEach((t) => { const inner = $('.own-line--in [data-o="' + S.o + '"][data-t="' + t + '"]', svg); out += inner ? '<path class="own-ring" d="' + inner.getAttribute('d') + '"/>' : '<use class="own-ring" href="#' + shape()[0] + '-' + D.lands[+t].id + '"/>'; });
    if (S.m != null) {
      const at = leaves.filter((p) => +p.dataset.m === S.m).map((p) => { const b = p.getBBox(); return { p, x: b.x + b.width / 2, y: b.y + b.height / 2 }; }), hub = holders(S.m)[0], h = at.find((q) => +q.p.dataset.o === hub.o) || at[0];
      out += at.map((q) => '<path class="own-part" d="' + q.p.getAttribute('d') + '"/>').join('') + at.filter((q) => q !== h).map((q) => { const mx = (q.x + h.x) / 2, my = (q.y + h.y) / 2, dx = q.x - h.x, dy = q.y - h.y; return '<path class="own-route" d="M' + h.x.toFixed(1) + ' ' + h.y.toFixed(1) + 'Q' + (mx + dy * 0.16).toFixed(1) + ' ' + (my - dx * 0.16).toFixed(1) + ' ' + q.x.toFixed(1) + ' ' + q.y.toFixed(1) + '"/>'; }).join('') + at.map((q) => '<circle class="own-port" cx="' + q.x.toFixed(1) + '" cy="' + q.y.toFixed(1) + '" r="' + (shape() === 'wide' ? 4 : 2.2) + '"/>').join('');
    }
    pick.innerHTML = out; under.innerHTML = low;
  }

  /* ---------- the panel ---------- */
  const STAGE = { next: 'restart or in development', maybe: 'proposed' };
  const link = (m) => (m.page ? '<a href="../mines/' + m.id + '/">' + G.esc(m.name) + '</a>' : '<span>' + G.esc(m.name) + '</span>');
  function inset(o, hs) { // the owner's land on its own, large enough to number its mines
    const k = shape(), g = D.maps[k].g, node = svgs[k]._map.land.flatMap((l) => l.owners).find((x) => x.i === o); if (!node) return '';
    const W = 340, H = 210, pts = G.rough(g, node.poly, g.step), xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, f = Math.min((W - 16) / w, (H - 16) / h), tx = (W - w * f) / 2 - x0 * f, ty = (H - h * f) / 2 - y0 * f;
    const tone = D.lands[svgs[k]._map.land.find((l) => l.owners.includes(node)).i].tone;
    return '<svg class="own-inset" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true" focusable="false"><defs>' + G.hatch('in-', 1 / f) + '</defs><g transform="translate(' + tx.toFixed(2) + ' ' + ty.toFixed(2) + ') scale(' + f.toFixed(4) + ')"><path class="t-' + tone + '" d="' + G.path(pts) + '"/>' + node.mines.map((m) => '<path class="own-inset__m"' + (S.view === 'plan' && D.mines[m.i].stage !== 'now' ? ' style="fill:url(#in-' + D.mines[m.i].stage + ')"' : '') + ' data-m="' + m.i + '" d="' + G.path(G.rough(g, m.poly, g.step / 2)) + '"/>').join('') + '<path class="own-inset__o" d="' + G.path(pts) + '"/></g>' +
      (node.mines.length > 1 ? node.mines.map((m) => { const n = String(hs.findIndex((x) => x.m === m.i) + 1), p = G.fit(G.room(g, m.poly, 0), G.width(n), 1), s = p ? Math.min(19, p.s * f * 0.85) : 0; if (s < 9) return ''; return '<text x="' + (p.x * f + tx).toFixed(1) + '" y="' + (p.y * f + ty + s * 0.35).toFixed(1) + '" font-size="' + s.toFixed(1) + '">' + n + '</text>'; }).join('') : '') + '</svg>';
  }
  const back = $('[data-back]');
  function panel() {
    back.hidden = S.o == null; $('.own-panel').classList.toggle('is-one', S.o != null);
    if (S.o == null) { head.textContent = 'The largest owners'; pane.innerHTML = G.index(D, S.view, S.all); return; }
    const w = D.owners[S.o], hs = held(S.o), v = G.output(D, S.o, S.view); head.textContent = w.name;
    pane.innerHTML = '<p class="own-of">' + (S.o === 0 ? 'Mines whose record gives no owner’s share' : /^Government of /.test(w.name) ? 'A government' : w.state ? 'Controlled by <b>' + G.esc(w.state) + '</b>' : 'No controlling state on record') + '</p>' +
      (v > 0 ? '<p class="own-big"><b>' + G.share(v, D, S.view) + '</b> <span>of the world’s ' + (S.view === 'now' ? D.year + ' output' : 'planned output') + '<br>' + G.n0(v) + ' tU' + (S.view === 'now' ? '' : ' a year') + '</span></p>' + (S.o ? inset(S.o, hs) : '') : '<p class="own-none">' + (S.view === 'now' ? 'Mined nothing in ' + D.year + '.' : 'No plan on record.') + '</p>') +
      '<ol class="own-mine' + (S.o ? '' : ' own-mine--plain') + '">' + hs.map((h, i) => { const m = D.mines[h.m], co = holders(h.m).filter((x) => x.o !== S.o && x.o !== 0).map((x) => D.owners[x.o].name), sub = S.o === 0 ? (h.named ? 'Named: ' + list(h.named) : 'Small holders, not named') : co.length ? 'with ' + (co.length > 2 ? co[0] + ' and ' + (co.length - 1) + ' others' : list(co)) : ''; return '<li data-m="' + h.m + '"><span class="own-mine__i">' + (S.o && hs.length > 1 ? i + 1 : '') + '</span><span class="own-mine__n">' + link(m) + '<small>' + G.esc([m.country, sub, S.view === 'plan' ? STAGE[m.stage] : m.est ? 'estimate' : ''].filter(Boolean).join(' · ')) + '</small></span><span class="own-mine__p">' + pc(h.pct) + '</span><span class="own-mine__v">' + G.n0(h.v) + '<small>tU</small></span></li>'; }).join('') + '</ol>' + also(w.name);
  }
  let last = null; // the owner looked at before going back to the list
  // mines where this owner is named but the record gives no share, so they are not in its figures
  const also = (name) => { const ms = D.hold.filter((h) => h[0] === 0 && h[3] && h[3].includes(name) && D.mines[h[1]][S.view] > 0).map((h) => D.mines[h[1]]); return ms.length ? '<p class="own-also">Also named at ' + list(ms.map(link)) + ', ' + (ms.length > 1 ? 'shares' : 'share') + ' not on record.</p>' : ''; };
  function pick(o, how) {
    S.o = o; S.m = null; if (o != null) last = o; panel(); mark(); pane.scrollTop = 0; tip.dataset.on = '0';
    history.replaceState(null, '', o == null ? location.pathname + location.search : '#' + D.owners[o].id);
    if (how === 'map' && o != null) { const t = $('.own-panel').getBoundingClientRect().top; if (t > innerHeight - 150) scrollBy({ top: Math.min(t - innerHeight + 260, $('.own-frame').getBoundingClientRect().top - 64), behavior: calm.matches ? 'auto' : 'smooth' }); }
    if (how === 'key') { const row = o == null && $('[data-pick="' + last + '"]'); if (row) return row.focus(); head.tabIndex = -1; head.focus({ preventScroll: true }); }
  }
  function trace(m) { if (S.m === m) return; S.m = m; mark(); $$('[data-m]', $('.own-panel')).forEach((el) => el.classList.toggle('is-on', m != null && +el.dataset.m === m)); }

  /* ---------- input ---------- */
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b && b.dataset.view) { if (b.dataset.view === S.view) return; const from = S.view; S.view = b.dataset.view; S.m = null; $$('[data-view]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); words(); morph(from, S.view); panelSoon(); return; }
    if (b && b.dataset.pick) return pick(+b.dataset.pick, 'key');
    if (b && 'all' in b.dataset) { const n = $$('.own-row').length; S.all = true; panel(); $$('.own-row')[n].focus({ preventScroll: true }); return; }
    if (b && 'back' in b.dataset) return pick(null, 'key');
    if (e.target.closest('a')) return;
    const li = e.target.closest('.own-mine li, .own-inset [data-m]'); if (li) { const m = +li.dataset.m; return trace(S.m === m && e.detail !== 0 && !matchMedia('(hover: hover)').matches ? null : m); }
    const p = e.target.closest('.own-mines path'); if (p) return pick(+p.dataset.o === S.o && !matchMedia('(hover: hover)').matches ? null : +p.dataset.o, 'map');
    if (e.target.closest('.own-map')) pick(null);
  });
  function panelSoon() { const k = shape(); svgs[k]._map = G.compose(D.maps[k].g, D.maps[k][S.view]); panel(); }
  function words() {
    const now = S.view === 'now'; $('.own-total b').textContent = Math.round(D.total[S.view]).toLocaleString('en-US'); $('.own-total span').textContent = now ? 'tU mined in ' + D.year : 'tU a year if every plan were built'; $$('[data-plan]').forEach((x) => { x.hidden = now; });
    $('.own-say').textContent = now ? 'Land area is output. Dotted lines divide one owner’s mines. Shades only tell neighbours apart.' : 'Land area is planned output. Hatched and dotted land is not operating now, and some of it may never be built.';
  }
  const over = (e) => {
    if (e.pointerType === 'touch') return; const p = e.target.closest && e.target.closest('.own-mines path'); if (!p) { tip.dataset.on = '0'; svgs[shape()].querySelectorAll('.is-over').forEach((x) => x.classList.remove('is-over')); return; }
    const o = +p.dataset.o, m = +p.dataset.m, t = +p.dataset.t, w = D.owners[o], h = D.hold.find((x) => x[0] === o && x[1] === m), v = o ? G.output(D, o, S.view) : held(0).filter((x) => x.land === t).reduce((a, x) => a + x.v, 0);
    if (!p.classList.contains('is-over')) { p.parentNode.querySelectorAll('.is-over').forEach((x) => x.classList.remove('is-over')); p.classList.add('is-over'); tip.innerHTML = '<div class="tip__t">' + G.esc(G.called(D, o, t)) + '</div><div class="tip__s">' + G.esc([o ? w.state : t ? D.lands[t].name : '', G.n0(v) + ' tU', G.share(v, D, S.view)].filter(Boolean).join(' · ')) + '</div><dl class="tip__rows"><dt>' + G.esc(D.mines[m].name) + ', ' + pc(h[2]) + '</dt><dd>' + G.n0((D.mines[m][S.view] * h[2]) / 100) + ' tU</dd></dl>'; }
    const r = tip.getBoundingClientRect(), x = Math.min(innerWidth - r.width - 12, e.clientX + 16), y = e.clientY + r.height + 26 > innerHeight ? e.clientY - r.height - 14 : e.clientY + 18; tip.style.transform = 'translate3d(' + Math.round(Math.max(12, x)) + 'px,' + Math.round(y) + 'px,0)'; tip.dataset.on = '1';
  };
  Object.values(svgs).forEach((s) => { s.addEventListener('pointermove', over); s.addEventListener('pointerleave', over); });
  root.addEventListener('pointerover', (e) => { if (e.pointerType === 'touch') return; const el = e.target.closest('.own-mine li, .own-inset [data-m]'); if (el) trace(+el.dataset.m); else if (S.m != null && !e.target.closest('.own-mine, .own-inset')) trace(null); });
  root.addEventListener('focusin', (e) => { const li = e.target.closest('.own-mine li'); if (li) trace(+li.dataset.m); });
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.o != null) pick(null, 'key'); });
  wide.addEventListener('change', () => { run++; draw(); if (S.o != null) panel(); });
  addEventListener('hashchange', read);
  function read() {
    let id = ''; try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { /* not an address of ours */ }
    const i = D.owners.findIndex((o) => o.id === id); if (i < 0 && S.o != null) return pick(null); if (i >= 0 && i !== S.o) { if (!G.output(D, i, S.view)) $('[data-view="plan"]').click(); pick(i); }
  }

  $('.own-seg').hidden = false; root.classList.add('is-live'); draw(); panel(); read();
})();
