/* The plants page. The same file draws the river of fuel in the browser and in the build (scripts/build-plants.mjs),
   so the page reads without JavaScript and the moving version matches it. No numbers live here: they all come from the build. */
(function (root) {
  'use strict';
  const r1 = (v) => Math.round(v * 10) / 10;

  /* The river. gates: [{ k, name, unit, blocks: [{ iso, c, l, v, s }] }]. l and v are the lowest and highest figures for that
     country as a share of what reactors need, s is its share of world capacity. Solid is the lowest, pale runs to the highest.
     w: { iso: 0..1 } how much of each country is still there. Returns { box, els: [[tag, id, attributes, text]] }. */
  function river(gates, w, wide) {
    const els = [], put = (tag, id, at, text) => els.push([tag, id, at, text]);
    const U = wide ? 168 : 146, mid = wide ? 262 : 180, T = 46, len = wide ? 1160 : 600, at = wide ? [214, 540, 866] : [104, 282, 460];
    const lo = wide ? 40 : 8, hi = wide ? 484 : 352; // the walls run from here to here, across the river
    // along the river is "a", across it is "b"; swap() turns the drawing a quarter turn for narrow screens
    const box = (a, b, da, db) => (wide ? { x: r1(a), y: r1(b), width: r1(da), height: r1(db) } : { x: r1(b), y: r1(a), width: r1(db), height: r1(da) });
    const pt = (a, b) => (wide ? r1(a) + ' ' + r1(b) : r1(b) + ' ' + r1(a));
    const left = (b) => (w[b.iso] == null ? 1 : w[b.iso]), total = (g, k) => g.blocks.reduce((s, b) => s + b[k] * left(b), 0), open = gates.map((g) => ({ lo: total(g, 'l'), hi: total(g, 'v') }));
    const flow = [{ lo: 1, hi: 1 }]; open.forEach((o, i) => flow.push({ lo: Math.min(flow[i].lo, o.lo), hi: Math.min(flow[i].hi, o.hi) }));
    const edge = [0].concat(at.map((a) => a + T / 2), [len]), foot = (f) => mid + (f.hi * U) / 2; // both rivers share their lower bank; the pale one is wider at the top
    const bank = (k) => { let up = '', down = ''; flow.forEach((f, i) => { const y = foot(f), t = y - f[k] * U; up += (i ? 'L' : 'M') + pt(edge[i], t) + 'L' + pt(edge[i + 1], t); down = 'L' + pt(edge[i + 1], y) + 'L' + pt(edge[i], y) + down; }); return up + down + 'Z'; };
    put('path', 'band', { class: 'rv__band rv__band--pale', d: bank('hi') });
    put('path', 'sure', { class: 'rv__band', d: bank('lo') });
    put('path', 'need', { class: 'rv__need', d: 'M' + pt(0, mid - U / 2) + 'L' + pt(len, mid - U / 2) + 'M' + pt(0, mid + U / 2) + 'L' + pt(len, mid + U / 2) });
    for (let j = 0; j < 7; j++) { // the current: each line only runs as far as the river is that wide
      const off = ((j - 3) / 3) * (U / 2 - 9); let end = 0; for (let i = 0; i < flow.length; i++) { const y = mid + off, b = foot(flow[i]); if (y > b - 3 || y < b - flow[i].lo * U + 3) break; end = edge[i + 1]; }
      put('path', 'c' + j, { class: 'rv__flow', style: 'animation-delay:-' + ((j * 1.7) % 4).toFixed(1) + 's', d: 'M' + pt(0, mid + off) + 'L' + pt(Math.max(1, end), mid + off) });
    }
    gates.forEach((g, i) => {
      const a = at[i], tot = open[i].hi * U, top = mid - tot / 2;
      put('rect', 'wa' + i, Object.assign({ class: 'rv__wall' }, box(a, lo, T, Math.max(0, top - lo))));
      put('rect', 'wb' + i, Object.assign({ class: 'rv__wall' }, box(a, top + tot, T, Math.max(0, hi - top - tot))));
      let b = top; const said = [];
      g.blocks.forEach((x) => {
        const k = left(x), t = x.v * U * k, id = i + x.iso, full = x.v * U, gap = (x.v - x.l) * U, pale = gap < 2.4 ? 0 : gap * k; // thinner than this cannot be seen
        const y0 = b + (t > 3 ? 0.8 : 0), ht = t > 3 ? t - 1.6 : Math.max(t, 0.3), seen = t < 0.3 ? 0 : 1, p = Math.min(ht, pale);
        if (gap >= 2.4) put('rect', 'p' + id, Object.assign({ class: 'rv__b rv__b--pale', 'data-c': x.iso, opacity: seen }, box(a - 3, y0, T + 6, p)));
        put('rect', 'b' + id, Object.assign({ class: 'rv__b', 'data-c': x.iso, opacity: seen }, box(a - 3, y0 + p, T + 6, Math.max(0, ht - p))));
        if (wide) {
          if (full > 4) { // names sit beside their block and move down a little when the blocks get thin
            const show = k > 0.6, y = Math.max(b + t / 2 + 4, said.length ? said[said.length - 1] + 14 : 0), f = flow[i + 1], bed = foot(f); if (show) said.push(y);
            put('text', 't' + id, { class: 'rv__c', x: a + T + 12, y: r1(y), opacity: show ? 1 : 0, 'data-in': y > bed + 3 || y < bed - f.hi * U + 6 ? 0 : y < bed - f.lo * U + 6 ? 2 : 1 }, x.c + ' ' + x.s);
          }
        } else if (full > 15) put('text', 't' + id, { class: 'rv__iso', x: r1(b + pale + (t - pale) / 2), y: a + T / 2 + 4, 'text-anchor': 'middle', opacity: t - pale > 14 ? 1 : 0 }, x.iso);
        b += t;
      });
      const p = open[i].lo.toFixed(2), q = open[i].hi.toFixed(2), say = (p === q ? p : p + '–' + q) + '×', low = open[i].hi < 0.995 ? 1 : 0;
      if (wide) { put('text', 'n' + i, { class: 'rv__n', x: a - 3, y: 14 }, g.name); put('text', 'r' + i, { class: 'rv__r', x: a - 3, y: 522, 'data-low': low }, say); put('text', 'u' + i, { class: 'rv__u', x: a - 2, y: 542 }, 'of a year’s need'); } else { put('text', 'n' + i, { class: 'rv__n', x: 8, y: a - 13 }, g.name); put('text', 'r' + i, { class: 'rv__r', x: 352, y: a - 12, 'text-anchor': 'end', 'data-low': low }, say); }
    });
    if (wide) { put('text', 'from', { class: 'rv__end', x: 10, y: mid - U / 2 - 10 }, 'From the mines'); put('text', 'to', { class: 'rv__end', x: len, y: mid - U / 2 - 10, 'text-anchor': 'end' }, 'To the reactors'); } else { put('text', 'from', { class: 'rv__end', x: 180, y: 22, 'text-anchor': 'middle' }, 'From the mines'); put('text', 'to', { class: 'rv__end', x: 180, y: 588, 'text-anchor': 'middle' }, 'To the reactors'); }
    return { box: wide ? '0 0 1160 550' : '0 0 360 600', els, open };
  }
  root.PlantsRiver = river;
  if (typeof document === 'undefined') return;

  /* ---------- in the browser ---------- */
  const host = document.getElementById('plants'), src = document.getElementById('plants-data'); if (!host || !src) return;
  const D = JSON.parse(src.textContent), $$ = (s, e) => Array.from((e || host).querySelectorAll(s)), $ = (s, e) => (e || host).querySelector(s);
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rivers = $$('svg[data-river]').map((svg) => ({ svg, wide: svg.dataset.river === 'wide', el: new Map($$('[data-id]', svg).map((e) => [e.dataset.id, e])) }));
  let sel = null, w = {}, raf = 0;

  function draw() {
    rivers.forEach((r) => {
      river(D.gates, w, r.wide).els.forEach(([, id, at, text]) => {
        const e = r.el.get(id); if (!e) return;
        for (const k in at) if (k !== 'class' && k !== 'style' && e.getAttribute(k) !== String(at[k])) e.setAttribute(k, at[k]);
        if (text != null && e.textContent !== text) e.textContent = text;
      });
    });
  }
  function tween() {
    cancelAnimationFrame(raf); const from = Object.assign({}, w), keys = new Set(Object.keys(w).concat(sel ? [sel] : [])), t0 = performance.now(), ms = still ? 1 : 620;
    const step = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = 1 - Math.pow(1 - k, 3);
      keys.forEach((c) => { const a = from[c] == null ? 1 : from[c], b = c === sel ? 0 : 1; w[c] = a + (b - a) * e; });
      if (k >= 1) keys.forEach((c) => { if (c !== sel) delete w[c]; });
      draw(); if (k < 1 && keys.size) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  function pick(iso, quiet) {
    sel = iso && D.countries[iso] ? iso : null;
    host.classList.toggle('has-sel', !!sel);
    $$('[data-pick]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.pick || null) === sel)));
    $$('.pl__map [data-c]').forEach((e) => e.classList.toggle('on', e.dataset.c === sel));
    const c = sel ? D.countries[sel] : D.world;
    $$('[data-cell]').forEach((e, i) => { $('b', e).textContent = c.cells[i][0]; $('small', e).textContent = c.cells[i][1]; });
    $('#rv-say').textContent = c.river; if (!quiet) $('#pl-say').textContent = c.say + ' ' + c.river;
    const strip = $('.pl__picks'), chip = $('[data-pick="' + (sel || '') + '"]'); strip.scrollTo({ left: chip.offsetLeft - strip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2, behavior: still || quiet ? 'auto' : 'smooth' });
    tween();
    if (!quiet) { try { history.replaceState(null, '', sel ? '#' + sel.toLowerCase() : location.pathname + location.search); } catch (x) { /* sandboxed */ } }
  }
  $$('[data-live]').forEach((e) => { e.hidden = false; });
  host.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick]'); if (b) return pick(b.getAttribute('aria-pressed') === 'true' ? null : b.dataset.pick);
    const c = e.target.closest('svg [data-c]'); if (c && D.countries[c.dataset.c]) pick(c.dataset.c === sel ? null : c.dataset.c);
  });
  const fromHash = (quiet) => { const h = location.hash.slice(1).toUpperCase(); pick(D.countries[h] ? h : null, quiet); };
  window.addEventListener('hashchange', () => fromHash(false)); fromHash(true);
})(typeof window !== 'undefined' ? window : globalThis);
