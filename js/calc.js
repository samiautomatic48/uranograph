/* Makes the calculators on /calculator/ live. The page arrives with its default answers already written in. */
(function () {
  'use strict';
  // the box for "tails" is called tails-in, because #tails in an address is the section
  const F = window.FuelMath, $ = (id) => document.getElementById(id === 'tails' ? 'tails-in' : id), num = (id) => { const v = parseFloat($(id).value); return isFinite(v) ? v : NaN; };
  const PELLET = +document.body.dataset.pelletKwh, fmt = (v, d) => (isFinite(v) ? v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');
  const smart = (v) => (!isFinite(v) ? '–' : v === 0 ? '0' : v >= 1000 ? fmt(v, 0) : v >= 10 ? fmt(v, 1) : v >= 0.01 ? fmt(v, 2) : v.toPrecision(2));
  const put = (id, v) => { $(id).textContent = v; };
  const unit = (id, u) => { $(id).nextElementSibling.textContent = u; };

  /* ---------- inputs: slider and box follow each other ---------- */
  const IDS = ['mwe', 'cf', 'product', 'burnup', 'tails', 'p-u', 'p-c', 'p-s', 't-product', 'kwh', 'c-v', 'c-u'], start = {};
  IDS.forEach((id) => { start[id] = $(id).value; });
  document.querySelectorAll('.inp input[type=range]').forEach((r) => {
    const box = $(r.id.slice(0, -2));
    r.addEventListener('input', () => { box.value = r.value; changed(); });
    box.addEventListener('input', () => { if (box.value !== '') r.value = box.value; changed(); });
  });
  ['kwh', 'c-v', 'c-u'].forEach((id) => $(id).addEventListener('input', changed));
  function set(id, v) { const e = $(id); if (!e) return; e.value = v; const r = $(e.id + '-r'); if (r) r.value = v; }
  document.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => { Object.entries(JSON.parse(b.dataset.preset)).forEach(([k, v]) => set(k, v)); changed(); }));

  /* ---------- a number that cannot be used: mark its box, name it, and show no answer ---------- */
  const NAT = 0.711, LIMIT = {
    mwe: ['Net power has to be above 0.', (v) => v > 0], cf: ['Time at full power has to be between 0 and 100%.', (v) => v > 0 && v <= 100], burnup: ['Burnup has to be above 0.', (v) => v > 0],
    product: ['Enrichment has to be between 0.711% and 100%.', (v) => v > NAT && v < 100], tails: ['Tails have to be between 0 and 0.711%.', (v) => v > 0 && v < NAT],
    'p-u': ['Uranium needs a price.', (v) => v >= 0], 'p-c': ['Conversion needs a price.', (v) => v >= 0], 'p-s': ['Enrichment needs a price above 0.', (v) => v > 0], 't-product': ['Enrichment level has to be between 0.711% and 100%.', (v) => v > NAT && v < 100],
    kwh: ['', (v) => v >= 0],
  };
  const wrong = (ids) => { const bad = ids.filter((id) => { const no = !LIMIT[id][1](num(id)); $(id).setAttribute('aria-invalid', no); return no; }); return bad.length ? LIMIT[bad[0]] : null; };
  const dash = (ids) => ids.forEach((id) => put(id, '–'));

  /* ---------- answers ---------- */
  function reactor() {
    const no = wrong(['mwe', 'cf', 'burnup', 'product', 'tails']); if (no) { dash(['o-lb', 'o-tu', 'o-swu', 'o-fuel']); put('o-note', no[0]); return; }
    const y = F.reactorYear({ mwe: num('mwe'), cf: num('cf') / 100, eff: F.TYPICAL.eff, burnup: num('burnup'), product: num('product') / 100, tails: num('tails') / 100 });
    const small = y.lbU3O8 < 1e5; put('o-lb', small ? fmt(y.lbU3O8, 0) : fmt(y.lbU3O8 / 1e6, 2)); unit('o-lb', small ? 'lb U₃O₈' : 'Mlb U₃O₈');
    put('o-tu', smart(y.feedKg / 1000)); put('o-swu', fmt(y.swu, 0)); put('o-fuel', smart(y.fuelKg / 1000));
    put('o-note', 'Makes ' + (y.twh >= 1 ? fmt(y.twh, 1) + ' terawatt-hours. ' : fmt(y.twh * 1000, y.twh >= 0.1 ? 0 : 1) + ' gigawatt-hours. ') + Math.round((1 - y.fuelKg / y.feedKg) * 100) + '% of the uranium mined stays behind as tails.');
  }
  function tails() {
    const p = { u3o8: num('p-u'), conversion: num('p-c'), swu: num('p-s') }, x = num('t-product') / 100;
    const no = wrong(['p-u', 'p-c', 'p-s', 't-product']); if (no) { dash(['t-best', 't-cost', 't-feed', 't-swu']); const n = document.createElement('p'); n.className = 'note'; n.textContent = no[0]; $('t-chart').replaceChildren(n); return; }
    const t = F.bestTails(x, p), e = F.enrich(x, t), cost = F.costPerKg(x, t, p);
    put('t-best', (t * 100).toFixed(2)); put('t-cost', '$' + fmt(cost, 0)); put('t-feed', smart(e.feed)); put('t-swu', smart(e.swu));
    chart(x, p, t);
  }
  function chart(x, p, best) {
    const W = Math.min(560, $('t-chart').clientWidth || 560), H = 230, m = { l: 52, r: 16, t: 18, b: 34 }, lo = 0.0005, hi = Math.max(0.004, Math.min(0.007, best + 0.0004)), n = 70, pts = [];
    for (let i = 0; i <= n; i++) { const t = lo + ((hi - lo) * i) / n; pts.push([t, F.costPerKg(x, t, p)]); }
    const min = Math.min(...pts.map((q) => q[1])), top = Math.min(Math.max(...pts.map((q) => q[1])), min * 1.6), y0 = Math.min(min * 0.94, min - (top - min) * 0.21); // always room under the dot for its label
    const X = (t) => m.l + ((t - lo) / (hi - lo)) * (W - m.l - m.r), Y = (c) => m.t + (1 - (Math.min(c, top) - y0) / (top - y0)) * (H - m.t - m.b);
    const b = Math.max(lo, Math.min(hi, best)), bc = F.costPerKg(x, b, p), side = X(b) + 144 > W ? 'end' : 'start', dx = side === 'end' ? -10 : 10;
    const ticks = [1, 2, 3, 4, 5, 6, 7].map((k) => k / 1000).filter((t) => t <= hi).map((t) => '<g><line x1="' + X(t) + '" x2="' + X(t) + '" y1="' + (H - m.b) + '" y2="' + (H - m.b + 5) + '" stroke="var(--ink-3)"/><text x="' + X(t) + '" y="' + (H - m.b + 19) + '" text-anchor="middle">' + (t * 100).toFixed(1) + '%</text></g>').join('');
    const grid = [y0 + (top - y0) * 0.33, y0 + (top - y0) * 0.66, top].map((c) => '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + Y(c) + '" y2="' + Y(c) + '" stroke="var(--rule-2)"/><text x="' + (m.l - 8) + '" y="' + (Y(c) + 4) + '" text-anchor="end">$' + fmt(c, 0) + '</text>').join('');
    $('t-chart').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Cost of a kilogram of enriched uranium at each tails level. The lowest is at ' + (best * 100).toFixed(2) + ' percent.">' + grid + ticks +
      '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + (H - m.b) + '" y2="' + (H - m.b) + '" stroke="var(--ink)"/><path d="' + pts.map((q, i) => (i ? 'L' : 'M') + X(q[0]).toFixed(1) + ',' + Y(q[1]).toFixed(1)).join('') + '" fill="none" stroke="var(--market)" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<line x1="' + X(b) + '" x2="' + X(b) + '" y1="' + Y(bc) + '" y2="' + (H - m.b) + '" stroke="var(--market)" stroke-dasharray="3 3"/><circle cx="' + X(b) + '" cy="' + Y(bc) + '" r="5.5" fill="var(--market)" stroke="var(--paper)" stroke-width="2"/><text class="lead" x="' + (X(b) + dx) + '" y="' + (Y(bc) + 22) + '" text-anchor="' + side + '">Cheapest at ' + (best * 100).toFixed(2) + '%</text></svg><p class="note">Cost of a kilogram of enriched uranium at each tails level.</p>';
  }
  function power() {
    if (wrong(['kwh'])) return dash(['e-u', 'e-lb', 'e-f', 'e-p']); const k = num('kwh');
    const e = F.forElectricity(k, F.TYPICAL), mass = (id, kg) => { if (kg >= 1000) { put(id, smart(kg / 1000)); unit(id, 't'); } else if (kg >= 1) { put(id, smart(kg)); unit(id, 'kg'); } else { put(id, smart(kg * 1000)); unit(id, 'g'); } };
    mass('e-u', e.feedKg); mass('e-f', e.fuelKg); put('e-lb', smart(e.lbU3O8)); put('e-p', smart(k / PELLET));
  }
  function convert() {
    const v = num('c-v'), u = $('c-u').value, host = $('c-out'); host.textContent = '';
    Object.entries(F.UNITS).forEach(([k, x]) => { if (k === u) return; const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'), r = F.convert(v, u, k); a.textContent = x.name; b.textContent = isFinite(r) ? Number(r.toPrecision(6)).toLocaleString('en-US', { maximumFractionDigits: 6 }) : '–'; d.append(a, b); host.append(d); });
  }

  /* ---------- the address keeps the numbers, so an answer can be sent to someone ---------- */
  let timer = 0, wide = innerWidth; window.addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; tails(); } }); // the chart is drawn to fit; a phone's address bar coming and going changes only the height
  function changed() {
    reactor(); tails(); power(); convert();
    clearTimeout(timer); timer = setTimeout(() => {
      const q = new URLSearchParams(); IDS.forEach((id) => { if ($(id).value !== start[id]) q.set(id, $(id).value); });
      history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    }, 300);
  }
  new URLSearchParams(location.search).forEach((v, k) => { if (IDS.includes(k) && (k === 'c-u' ? F.UNITS[v] : isFinite(parseFloat(v)))) set(k, k === 'c-u' ? v : parseFloat(v)); });
  changed();
})();
