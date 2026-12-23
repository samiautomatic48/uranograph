/* The counting, the sentences and the drawings behind /you/. No page code here, so the same file runs in the browser
   and in the build (scripts/build-you.mjs): the page arrives with a finished example, and the two can never disagree.
   A reactor is [name, country index, first power year, year it stopped for good or 0, longitude, 1 if running today].
   Needs fuel-math.js. */
(function (root) {
  'use strict';
  const f1 = (v) => Math.round(v * 10) / 10, xml = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const n = (v, d) => v.toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });

  /* ---------- counting ---------- */
  // Counts from 1 January of the birth year to today, for the world and for one country.
  function life(units, born, country) {
    const c = { started: 0, stopped: 0, my: { ever: 0, started: 0, stopped: 0, now: 0 }, twins: [] };
    units.forEach((u) => {
      const mine = u[1] === country;
      if (mine) { c.my.ever++; if (u[5]) c.my.now++; }
      if (u[2] >= born) { c.started++; if (mine) c.my.started++; }
      if (u[3] && u[3] >= born) { c.stopped++; if (mine) c.my.stopped++; }
      if (u[2] === born && u[5]) c.twins.push(u);
    });
    return c;
  }
  function inYear(units, y, country) {
    const o = { on: 0, off: 0, myOn: [], myOff: [] };
    units.forEach((u) => { const m = u[1] === country; if (u[2] === y) { o.on++; if (m) o.myOn.push(u[0]); } if (u[3] === y) { o.off++; if (m) o.myOff.push(u[0]); } });
    return o;
  }
  // tonnes mined in every year on record from the birth year on
  function mined(years, born) {
    const ys = Object.keys(years || {}).map(Number).filter((y) => y >= born).sort((a, b) => a - b);
    return { from: ys[0] || null, to: ys[ys.length - 1] || null, tu: ys.reduce((s, y) => s + years[y], 0) };
  }
  const cube = (tu) => Math.cbrt(tu / 19.05); // side in metres of a cube of solid uranium, 19.05 tonnes to the cubic metre
  // uranium for a home: people x electricity each, for every year of the life so far
  function home(kwhYear, years) {
    const F = root.FuelMath, T = F.TYPICAL, kwh = kwhYear * years, e = F.forElectricity(kwh, T);
    const pelletKwh = 0.007 * 0.8815 * T.burnup * 24000 * T.eff; // a 7 gram pellet of uranium dioxide, 88.15% uranium
    return { kwh, minedKg: e.feedKg, fuelKg: e.fuelKg, pellets: kwh / pelletKwh, stackM: (kwh / pelletKwh) * 0.01 }; // a pellet is about 1 cm tall
  }

  /* ---------- numbers and sentences ---------- */
  const round2 = (v) => { const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(v)) - 1)); return Math.round(v / p) * p; };
  const tonnes = (tu) => (tu >= 1e6 ? n(tu / 1e6, 2) + ' million' : tu >= 1000 ? n(Math.round(tu / 1000) * 1000) : n(tu));
  const mass = (kg) => (kg >= 10 ? [n(kg), 'kg'] : kg >= 1 ? [n(kg, 1), 'kg'] : kg >= 0.01 ? [n(kg * 1000), 'g'] : [n(kg * 1000, 1), 'g']);
  const metres = (m) => (m >= 10 ? n(m) + ' m' : m >= 1 ? n(m, 1) + ' m' : m >= 0.01 ? n(m * 100) + ' cm' : 'under 1 cm');
  const names = (l, max) => (l.length <= max ? (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]) : l.slice(0, max).join(', ') + ' and ' + (l.length - max) + ' more');
  const inC = (c) => (c.the ? 'the ' : '') + c.n, startC = (c) => (c.the ? 'The ' : '') + c.n;
  // the electricity slider: 200 steps from 100 to 30,000 kWh, each about 3% more than the last
  const SLIDE = Math.log(300) / 200, fromSlide = (v) => round2(100 * Math.exp(v * SLIDE)), toSlide = (kwh) => Math.max(0, Math.min(200, Math.round(Math.log(Math.max(kwh, 1) / 100) / SLIDE)));
  const folk = (k) => (k === 1 ? '1 person' : k + ' people');
  const average = (d, s) => round2(d.countries[s.c].k * s.people), kwhOf = (d, s) => (s.kwh != null ? s.kwh : average(d, s));

  // every piece of text that changes, by name. s: { born, c: country index, people, kwh: null or the visitor's own figure }
  function say(d, s) {
    const c = d.countries[s.c], L = life(d.units, s.born, s.c), years = Math.max(1, d.now - s.born), t = {}, first = d.units.reduce((m, u) => Math.min(m, u[2]), 9999);
    t.born = String(s.born); t.on = n(L.started); t.off = n(L.stopped); t.in = 'In ' + inC(c); t.there = L.my.ever ? 'in ' + inC(c) : ''; t.mon = n(L.my.started); t.moff = n(L.my.stopped);
    t.none = L.my.ever ? '' : 'No power reactor has ever fed the grid in ' + inC(c) + '.' + (c.b ? ' ' + (c.b === 1 ? 'The first is' : n(c.b) + ' are') + ' being built.' : '');
    t.here = L.my.ever ? (L.my.now ? n(L.my.now) + (L.my.now === 1 ? ' is' : ' are') + ' running there today.' : 'None is running there today.') : '';
    const tw = L.twins.slice().sort((a, b) => (b[1] === s.c) - (a[1] === s.c)), old = d.units.filter((u) => u[5]).reduce((m, u) => (u[2] < m[2] ? u : m));
    t.age = s.born < first ? 'You are older than every reactor that has fed a power grid. The first started in ' + first + '.' :
      tw.length ? n(tw.length) + (tw.length === 1 ? ' reactor' : ' reactors') + ' that started in ' + s.born + (tw.length === 1 ? ' is' : ' are') + ' still running: ' + names(tw.map((u) => u[0] + (u[1] === s.c ? '' : ' (' + d.countries[u[1]].n + ')')), 3) + '.' :
        s.born < old[2] ? 'You are older than every reactor still running. The oldest, ' + old[0] + ' in ' + inC(d.countries[old[1]]) + ', started in ' + old[2] + '.' : 'No reactor that started in ' + s.born + ' is still running.';
    const W = mined(d.mined, s.born), all = Object.keys(d.mined).map(Number), y0 = Math.min(...all), M = mined(c.m, s.born), side = cube(W.tu), late = s.born < c.f ? ' since ' + c.f + ', where our figures for it start' : '';
    t.tu = W.tu ? tonnes(W.tu) : 'None yet'; t.tuU = W.tu ? 'tonnes' : ''; t.tuL = W.tu ? 'of uranium mined worldwide, ' + (W.from === W.to ? 'in ' : W.from + ' to ') + W.to : 'No full year of mining figures since you were born';
    t.cube = W.tu ? 'As solid metal, a cube ' + metres(side) + ' wide.' : '';
    t.my = !W.tu ? '' : M.tu >= 1 ? startC(c) + ' mined ' + tonnes(M.tu) + (M.tu < 1.5 ? ' tonne' : ' tonnes') + ' of it' + late + '.' : 'No mining on record in ' + inC(c) + (late || ' in that time') + '.';
    t.gap = s.born < y0 ? 'Mining figures start in ' + y0 + '.' : '';
    const k = kwhOf(d, s), H = home(k, years), g = mass(H.minedKg), p = H.pellets;
    t.kg = g[0]; t.kgU = g[1]; t.kgL = 'of mined uranium would have run your home ' + (d.now - s.born < 1 ? 'this year' : 'for ' + (years === 1 ? 'your first year' : 'all ' + years + ' years'));
    t.stack = p < 1 ? 'As fuel, that is less than one pellet.' : 'As fuel, that is ' + n(p) + (Math.round(p) === 1 ? ' pellet' : ' pellets, a stack ' + metres(H.stackM) + ' tall') + '.';
    t.more = c.p ? 'More on ' + inC(c) : '';
    const yr = ' (' + (c.y || d.kyear) + ').'; t.ppl = s.people === 1 ? 'person' : 'people';
    t.use = c.w ? 'We have no figure for ' + inC(c) + ', so the average is the world’s: about ' + n(round2(c.k)) + ' kWh a person at home in a year' + yr :
      s.kwh != null ? 'Your own figure. The average for ' + folk(s.people) + ' in ' + inC(c) + ' is about ' + n(average(d, s)) + ' kWh' + yr :
        'People in ' + inC(c) + ' use about ' + n(c.k >= 1000 ? Math.round(c.k / 10) * 10 : c.k) + ' kWh each at home in a year' + yr;
    return { t, L, W, side, H, years, kwh: k };
  }

  // one ring in words, short enough to keep to the same few lines whichever year it is
  function ring(d, s, y) {
    const r = inYear(d.units, y, s.c), age = y - s.born, my = r.myOn.length, off = r.myOff.length, there = inC(d.countries[s.c]), list = (l) => names(l.map((x) => x.replace(/ \(.*\)$/, '')), my && off ? 1 : 2);
    return [y + (y === d.now ? ', this year.' : age === 0 ? ', the year you were born.' : ', the year you turned ' + age + '.'),
      (r.on ? n(r.on) + (r.on === 1 ? ' reactor' : ' reactors') + ' started' : 'No reactor started') + (r.off ? ', ' + n(r.off) + ' shut down.' : ', none shut down.') +
      (my ? ' Started in ' + there + ': ' + list(r.myOn) + '.' : '') + (off ? ' Shut down ' + (my ? 'there' : 'in ' + there) + ': ' + list(r.myOff) + '.' : '')];
  }

  /* ---------- the drawing: a log sawn through ----------
     One ring for each year of a life, birth in the middle. Going round the log is going round the world: Greenwich at
     the top, the Americas on the left, Asia on the right. Every year is drawn, at least one step wide, and the reactors
     that started that year push it outward at their own longitudes. The push grows with the square root of their number,
     so the busy 1980s cannot squeeze the quiet years into a blur. */
  const N = 120, SPREAD = 7, PUSH = 0.75, HOLE = 9;
  const bell = Array.from({ length: N }, (_, i) => { const deg = Math.min(i, N - i) * (360 / N); return Math.exp(-(deg * deg) / (2 * SPREAD * SPREAD)); });
  const SIN = [], COS = []; for (let i = 0; i < N; i++) { const a = ((i * 360) / N / 180 - 1) * Math.PI; SIN.push(Math.sin(a)); COS.push(-Math.cos(a)); }
  const slot = (lon) => Math.round(((lon + 180) / 360) * N) % N;
  function grow(units, born, now) {
    const by = {}; units.forEach((u) => { if (u[2] >= born && u[2] <= now) (by[u[2]] = by[u[2]] || []).push(slot(u[4])); });
    const r = new Array(N).fill(HOLE), rings = [r.slice()];
    for (let y = born; y <= now; y++) { const at = by[y] || []; for (let i = 0; i < N; i++) { let v = 0; for (const k of at) v += bell[(i - k + N) % N]; r[i] += 1 + PUSH * Math.sqrt(v); } rings.push(r.slice()); }
    return rings; // rings[0] is birth; rings[j] closes the year born + j - 1
  }
  const REGIONS = [['North America', -88], ['Europe', 9], ['East Asia', 121]];

  // Returns layers of path data, so the page can use SVG and the share picture a canvas. until: draw up to this year.
  function log({ units, born, now, country, name, width, height, until }) {
    const W = width, H = height, small = W < 460, rings = grow(units, born, now), last = rings[rings.length - 1], hole = small ? 17 : 24, age = Math.min(100, now - born), end = until == null ? now : until, fs = small ? 10 : 11;
    const mx = small ? 6 : 30, my = fs + 20; let x0, x1, y0, y1, k = 0, core = HOLE;
    // fit it to the frame, larger for a longer life; then again if the birth year in the middle would be too small to read
    for (let go = 0; go < 4; go++) {
      const more = go ? hole / k - core : 0; if (go && more < 0.05) break; if (go) { core += more; rings.forEach((r) => { for (let i = 0; i < N; i++) r[i] += more; }); }
      x0 = x1 = y0 = y1 = 0; for (let i = 0; i < N; i++) { const x = last[i] * SIN[i], y = last[i] * COS[i]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      k = Math.min((W - 2 * mx) / (x1 - x0), (H - 2 * my) / (y1 - y0)) * (0.74 + 0.26 * (age / 100));
    }
    const cx = W / 2 - ((x0 + x1) / 2) * k, cy = H / 2 - ((y0 + y1) / 2) * k;
    const path = (r) => {
      const X = (i) => cx + r[i % N] * SIN[i % N] * k, Y = (i) => cy + r[i % N] * COS[i % N] * k, mid = (i) => f1((X(i) + X(i + 1)) / 2) + ',' + f1((Y(i) + Y(i + 1)) / 2);
      let d = 'M' + mid(N - 1); for (let i = 0; i < N; i += 2) d += 'C' + f1(X(i)) + ',' + f1(Y(i)) + ' ' + f1(X(i + 1)) + ',' + f1(Y(i + 1)) + ' ' + mid(i + 1); return d + 'Z';
    };
    const layers = [], add = (key, d, w) => { if (d) layers.push({ k: key, d, w }); }, fine = (a, lo, hi) => Math.round(Math.max(lo, Math.min(hi, k * a)) * 100) / 100; let thin = '', ten = ''; // w: thinner lines where the rings are close
    for (let y = born; y < end; y++) { if (y % 10 === 0) ten += path(rings[y - born + 1]); else thin += path(rings[y - born + 1]); }
    add('ring', thin, fine(0.32, 0.3, 0.8)); add('ten', ten, fine(0.6, 0.8, 1.3)); add('pith', path(rings[0])); add('bark', path(rings[end - born + 1]));

    // a dot for every start, on the ring of its year; the visitor's own country larger, with open dots for the ones that stopped
    const spot = (u, y) => { const q = ((u[4] + 180) / 360) * N, i = Math.floor(q) % N, a = (u[4] / 180) * Math.PI, g = rings[y - born + 1], r = (g[i] + (g[(i + 1) % N] - g[i]) * (q - Math.floor(q))) * k; return [cx + r * Math.sin(a), cy - r * Math.cos(a)]; };
    let dot = '', mydot = '', myoff = ''; const pt = (p) => 'M' + f1(p[0]) + ',' + f1(p[1]) + 'h0', o = small ? 2.4 : 3;
    units.forEach((u) => {
      const m = u[1] === country;
      if (u[2] >= born && u[2] <= end) { if (m) mydot += pt(spot(u, u[2])); else dot += pt(spot(u, u[2])); }
      if (m && u[3] >= born && u[3] && u[3] <= end) { const p = spot(u, u[3]); myoff += 'M' + f1(p[0] - o) + ',' + f1(p[1]) + 'a' + o + ',' + o + ' 0 1 0 ' + 2 * o + ',0a' + o + ',' + o + ' 0 1 0 ' + -2 * o + ',0'; }
    });
    add('dot', dot); add('halo', mydot); add('mydot', mydot); add('myoff', myoff);

    // the decades go down the Pacific, where the rings are even
    const marks = [], need = fs + 6, far = last[0] * k; let decades = [];
    for (const st of [10, 20, 40]) {
      const l = []; for (let y = Math.ceil(born / st) * st; y <= now; y += st) { const r = rings[y - born + 1][0] * k; if (r - core * k > need && far - r > fs) l.push([y, r]); }
      decades = l; if (l.every((q, i) => !i || q[1] - l[i - 1][1] > need)) break;
    }
    decades.forEach(([y, r]) => { if (y <= end) marks.push({ t: String(y), x: f1(cx), y: f1(cy + r + fs * 0.35), c: 'year' }); });
    // place names just outside the bark: above it, or below it on the Asian side
    const boxes = [], place = (text, lon, cls) => {
      const a = (lon / 180) * Math.PI, i = slot(lon), up = Math.cos(a) > -0.25, w = text.length * fs * 0.72, x = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, cx + last[i] * k * Math.sin(a) + Math.sin(a) * w * 0.3));
      let y = cy + last[i] * COS[i] * k; for (let j = 0; j < N; j++) { const X = cx + last[j] * SIN[j] * k, Y = cy + last[j] * COS[j] * k; if (Math.abs(X - x) <= w / 2 + 5 && (up ? Y < cy + 20 : Y > cy)) y = up ? Math.min(y, Y) : Math.max(y, Y); }
      y = Math.max(fs, Math.min(H - 3, up ? y - 9 : y + fs + 8)); const box = [x - w / 2 - 6, y - fs - 4, x + w / 2 + 6, y + 4];
      if (cls !== 'me' && boxes.some((b) => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1])) return;
      boxes.push(box); marks.push({ t: text.toUpperCase(), x: f1(x), y: f1(y), c: cls });
    };
    const mine = units.filter((u) => u[1] === country), lonOf = mine.reduce((q, u) => q + u[4], 0) / mine.length;
    if (end === now && mine.length) place(name, lonOf, 'me');
    if (end === now) REGIONS.forEach(([t, lon]) => { if (!mine.length || Math.abs(lon - lonOf) > 24) place(t, lon, 'place'); });
    return { W, H, cx, cy, k, fs, rings, layers, marks, born, now, hole: core * k, ringPath: (y) => path(rings[y - born + 1]), name };
  }
  // which year is under a point
  function yearAt(g, x, y) {
    const dx = x - g.cx, dy = y - g.cy, i = slot((Math.atan2(dx, -dy) * 180) / Math.PI), r = Math.hypot(dx, dy) / g.k; if (r > g.rings[g.rings.length - 1][i] + 14 / g.k) return null;
    for (let j = 1; j < g.rings.length; j++) if (r <= g.rings[j][i]) return g.born + j - 1; return g.now;
  }
  const bornSize = (g) => f1(Math.min(34, g.hole * 0.68));
  const svg = (g, label) => '<svg viewBox="0 0 ' + g.W + ' ' + g.H + '" role="img" aria-label="' + xml(label) + '">' + g.layers.map((l) => '<path class="y-' + l.k + '"' + (l.w ? ' style="stroke-width:' + l.w + '"' : '') + ' d="' + l.d + '"/>').join('') + '<path class="y-pick" d=""/>' +
    '<g aria-hidden="true" font-size="' + g.fs + '">' + g.marks.map((m) => '<text class="y-' + m.c + '" x="' + m.x + '" y="' + m.y + '">' + xml(m.t) + '</text>').join('') + '<text class="y-born" x="' + f1(g.cx) + '" y="' + f1(g.cy + bornSize(g) * 0.33) + '" font-size="' + bornSize(g) + '">' + g.born + '</text></g></svg>';

  /* ---------- two small drawings to scale, each with a person 1.7 m tall ---------- */
  const PERSON = { body: 'M-3,15.5C-5,17.5 -9,18 -11,20C-13,22 -13.6,28 -14.6,36C-15.2,41 -15.4,45 -13.4,48.6L-10.6,50.5L-10.2,56L-9.8,56C-9.6,70 -8.6,84 -8.2,95C-9.6,97 -10.6,98.6 -10.4,100H-2L-2.2,95L-0.3,64H0.3L2.2,95L2,100H10.4C10.6,98.6 9.6,97 8.2,95C8.6,84 9.6,70 9.8,56L10.2,56L10.6,50.5L13.4,48.6C15.4,45 15.2,41 14.6,36C13.6,28 13,22 11,20C9,18 5,17.5 3,15.5ZM0,0.6C-3.4,0.6 -5.3,3.4 -5.2,7C-5.1,11 -3,14.4 0,14.4C3,14.4 5.1,11 5.2,7C5.3,3.4 3.4,0.6 0,0.6Z',
    lines: 'M-10.2,56H10.2M-3,15.5L0,23L3,15.5M0,23V56M-9.4,28C-10,35 -10.6,40 -9.6,44.6L-6.4,48.4M9.4,28C10,35 10.6,40 9.6,44.6L6.4,48.4M-8.2,95H-2.2M2.2,95H8.2M-5.2,6.8C-3.6,3.6 2.6,3 5.2,6.8M4,24V27H7.4V24' };
  const person = (x, base, h) => '<g class="p-you' + (h < 40 ? ' p-you--far' : '') + '" transform="translate(' + f1(x) + ',' + f1(base - h) + ')scale(' + (h / 100).toFixed(4) + ')"><path d="' + PERSON.body + '"/>' + (h < 40 ? '' : '<path class="p-fold" d="' + PERSON.lines + '"/>') + '</g>';
  const measure = (x, a, b, t, left) => '<path class="p-dim" d="M' + f1(x) + ',' + f1(a) + 'V' + f1(b) + 'M' + f1(x - 5) + ',' + f1(a) + 'h10M' + f1(x - 5) + ',' + f1(b) + 'h10"/><text class="p-t" x="' + f1(x + (left ? -10 : 10)) + '" y="' + f1((a + b) / 2 + 4) + '" text-anchor="' + (left ? 'end' : 'start') + '">' + xml(t) + '</text>';
  const small = (inner, label) => '<svg viewBox="0 0 420 298" role="img" aria-label="' + xml(label) + '">' + inner + '<path class="p-ground" d="M0,270H420"/></svg>';
  function cubeArt(side) {
    if (!(side > 0)) return small(person(210, 270, 60), 'A person, for scale');
    const big = Math.max(side * 1.36, 2.4), s = 226 / big, a = side * s, x = 150, y = 270 - a, dx = a * 0.42, dy = a * 0.3, gap = Math.max(5, a / 22); let hatch = '';
    for (let t = gap; t < a; t += gap) hatch += 'M' + f1(x + a + (dx * t) / a) + ',' + f1(y - (dy * t) / a) + 'v' + f1(a);
    return small('<path class="p-hatch" d="' + hatch + '"/><path class="p-face" d="M' + x + ',' + f1(y) + 'h' + f1(a) + 'v' + f1(a) + 'h' + f1(-a) + 'z"/><path class="p-edge" d="M' + x + ',' + f1(y) + 'l' + f1(dx) + ',' + f1(-dy) + 'h' + f1(a) + 'l' + f1(-dx) + ',' + f1(dy) + 'M' + f1(x + a + dx) + ',' + f1(y - dy) + 'v' + f1(a) + 'l' + f1(-dx) + ',' + f1(dy) + '"/>' +
      measure(126, y, 270, metres(side), true) + person(x + a * 0.2, 270, 1.7 * s) + '<text class="p-t p-t--you" x="' + f1(x + a * 0.2 + 0.5 * s + 6) + '" y="' + f1(265 - (s > 60 ? 0.8 * s : 0)) + '">you</text>', 'A cube of uranium ' + metres(side) + ' wide beside a person 1.7 metres tall');
  }
  function stackArt(H) {
    const tall = H.stackM, s = 236 / Math.max(tall, 1.75), a = tall * s, w = 15, x = 236, count = Math.max(1, Math.round(H.pellets)), each = a / count, by = each >= 2.6 ? 1 : each >= 0.26 ? 10 : 100; let lines = '';
    for (let i = by; i < count; i += by) lines += 'M' + x + ',' + f1(270 - i * each) + 'h' + w;
    return small('<path class="p-rod" d="M' + x + ',' + f1(270 - Math.max(1.5, a)) + 'h' + w + 'V270h-' + w + 'z"/><path class="p-cut" d="' + lines + '"/>' + (tall >= 0.12 ? measure(x + w + 22, 270 - a, 270, metres(tall)) : '<text class="p-t" x="' + (x + w + 14) + '" y="264">' + xml(metres(tall)) + '</text>') + person(150, 270, 1.7 * s) + '<text class="p-t p-t--you" x="' + f1(150 - 0.3 * s - 8) + '" y="' + f1(Math.min(264, 270 - 0.85 * s)) + '" text-anchor="end">you, 1.7 m</text>' + (by > 1 && count > by ? '<text class="p-t" x="' + (x + w / 2) + '" y="290" text-anchor="middle">one block, ' + by + ' pellets</text>' : ''), 'A stack of fuel pellets ' + metres(tall) + ' tall beside a person 1.7 metres tall');
  }

  root.YouCore = { life, inYear, mined, cube, home, say, ring, fromSlide, toSlide, log, yearAt, svg, cubeArt, stackArt, bornSize, names, inC, n };
})(typeof window !== 'undefined' ? window : globalThis);
