/* The geometry behind /owners/: a map whose land is shared out by tonnes. Every territory is a cell of a power diagram,
   so its area is its owner's output. A smooth, area-keeping ripple is laid over the straight cell edges to make coasts
   and borders. Shared by scripts/build-owners.mjs (which works out the maps) and site/js/owners.js (which moves them). */
(function (root) {
  'use strict';
  const area = (p) => { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j].x * p[i].y - p[i].x * p[j].y; return Math.abs(s) / 2; };
  const centroid = (p) => { let s = 0, x = 0, y = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const k = p[j].x * p[i].y - p[i].x * p[j].y; s += k; x += (p[j].x + p[i].x) * k; y += (p[j].y + p[i].y) * k; } return Math.abs(s) < 1e-9 ? { x: p.reduce((a, q) => a + q.x, 0) / p.length, y: p.reduce((a, q) => a + q.y, 0) / p.length } : { x: x / (3 * s), y: y / (3 * s) }; };
  // cut a convex polygon with the half-plane nx*x + ny*y <= d; the new edge is tagged with who is on the other side.
  // point.e names the edge that starts at that point.
  function cut(p, nx, ny, d, tag) {
    const out = [], n = p.length; let all = true;
    for (let i = 0; i < n; i++) if (nx * p[i].x + ny * p[i].y > d) { all = false; break; }
    if (all) return p;
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n], da = nx * a.x + ny * a.y - d, db = nx * b.x + ny * b.y - d;
      if (da <= 0) out.push(a);
      if ((da <= 0) !== (db <= 0)) { const t = da / (da - db); out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, e: da <= 0 ? tag : a.e }); }
    }
    return out;
  }
  // power diagram of sites [{x, y, w}] inside a convex polygon
  function cells(box, s) {
    return s.map((a, i) => {
      let p = box; const near = s.map((b, j) => j).filter((j) => j !== i).sort((j, k) => ((s[j].x - a.x) ** 2 + (s[j].y - a.y) ** 2 - s[j].w) - ((s[k].x - a.x) ** 2 + (s[k].y - a.y) ** 2 - s[k].w));
      for (const j of near) { const b = s[j]; p = cut(p, 2 * (b.x - a.x), 2 * (b.y - a.y), b.x * b.x + b.y * b.y - a.x * a.x - a.y * a.y + a.w - b.w, j); if (p.length < 3) return []; }
      return p;
    });
  }
  // the outline before the ripple: a rounded rectangle-like oval
  function outline(g) {
    const out = [], n = 96, k = 2 / g.sq;
    for (let i = 0; i < n; i++) { const t = (i / n) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); out.push({ x: g.cx + g.rx * Math.sign(c) * Math.abs(c) ** k, y: g.cy + g.ry * Math.sign(s) * Math.abs(s) ** k, e: -1 }); }
    return out;
  }
  // smooth noise, and the ripple made from it: the curl of a height field, so it moves land around without adding any
  const hash = (x, y, k) => { let h = (x * 374761393 + y * 668265263 + k * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function ripple(g, p) {
    let x = p.x, y = p.y;
    for (let k = 0; k < g.waves.length; k++) {
      const u = p.x / g.waves[k][0], v = p.y / g.waves[k][0], i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, a = hash(i, j, k), b = hash(i + 1, j, k), c = hash(i, j + 1, k), m = a - b - c + hash(i + 1, j + 1, k);
      const fs = s * s * s * (s * (s * 6 - 15) + 10), ft = t * t * t * (t * (t * 6 - 15) + 10), ds = 30 * s * s * (s * (s - 2) + 1), dt = 30 * t * t * (t * (t - 2) + 1);
      x += g.waves[k][1] * dt * (c - a + m * fs); y -= g.waves[k][1] * ds * (b - a + m * ft);
    }
    return { x, y };
  }
  // the polygon with its edges walked in small steps and rippled. Steps depend only on the two ends, so neighbours agree.
  function rough(g, p, step) {
    const out = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length], n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / step));
      for (let k = 0; k < n; k++) out.push(ripple(g, { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }));
    }
    return out;
  }
  const short = (v) => String(v).replace(/^(-?)0\./, '$1.');
  const path = (pts) => { if (!pts.length) return ''; let s = '', px = 0, py = 0; for (let i = 0; i < pts.length; i++) { const x = Math.round(pts[i].x * 10), y = Math.round(pts[i].y * 10); if (!i) s = 'M' + x / 10 + ' ' + y / 10 + 'l'; else { const ax = x - px, ay = y - py; if (!ax && !ay) continue; const bx = short(ax / 10), by = short(ay / 10); s += (s.endsWith('l') || bx[0] === '-' ? '' : ' ') + bx + (by[0] === '-' ? '' : ' ') + by; } px = x; py = y; } return s + 'z'; };

  /* ---------- the map ----------
     A layout is a tree: territories (a state, or a company no state controls), their owners, their mines. Every node is
     [index, x, y, w, children], with x, y and w measured from the middle of its parent and scaled to the parent's size,
     so the tree can be laid out in any frame and any two trees can be blended. Node 0 is the land whose owners are not
     known: an island (isle: middle, two half-lengths) off a corner of the mainland, which is cut back to d to make room. */
  const place = (box, kids) => { const c = centroid(box), a = area(box), q = Math.sqrt(a); return kids.map((k) => ({ x: c.x + k[1] * q, y: c.y + k[2] * q, w: k[3] * a })); };
  const strip = (p) => p.map((q) => ({ x: q.x, y: q.y, e: -1 }));
  const isle = (g, i) => { const [nx, ny] = g.cut; return outline({ cx: 0, cy: 0, rx: i[2], ry: i[3], sq: 2.3 }).map((p) => ({ x: i[0] - ny * p.x + nx * p.y, y: i[1] + nx * p.x + ny * p.y, e: -1 })); };
  function compose(g, lay) {
    const main = strip(cut(outline(g), g.cut[0], g.cut[1], lay.d, -1)), far = lay.isle[2] > 1 ? isle(g, lay.isle) : [];
    const known = lay.tree.filter((t) => t[0] !== 0), polys = cells(main, place(main, known)), out = { main, far, land: [] };
    const split = (poly, kids) => (kids.length > 1 ? cells(strip(poly), place(poly, kids)) : [poly]).map((p, k) => ({ i: kids[k][0], kids: kids[k][4], poly: p })).filter((k) => k.poly.length > 2);
    lay.tree.forEach((t) => { const poly = t[0] === 0 ? far : polys[known.indexOf(t)]; if (poly && poly.length > 2) out.land.push({ i: t[0], poly, owners: split(poly, t[4]).map((o) => ({ i: o.i, poly: o.poly, mines: split(o.poly, o.kids) })) }); });
    return out;
  }
  // part way from one layout to another. A plot missing from one of them starts, or ends, squeezed to nothing.
  function blend(g, A, B, t) {
    const mix = (a, b) => a + (b - a) * t;
    const shut = (kids, k) => { let w = Math.min(k[3], -Math.min(...kids.map((o) => (o[1] - k[1]) ** 2 + (o[2] - k[2]) ** 2 - o[3]))) - 0.002; for (let i = 0; i < 40; i++) { const s = kids.concat([[k[0], k[1], k[2], w]]).map((o) => ({ x: o[1], y: o[2], w: o[3] })), sq = [{ x: -1.6, y: -1.6 }, { x: 1.6, y: -1.6 }, { x: 1.6, y: 1.6 }, { x: -1.6, y: 1.6 }]; if (cells(sq, s)[s.length - 1].length < 3) return w; w -= 0.01; } return w; };
    const join = (a, b) => {
      const ids = [...new Set(a.concat(b).map((k) => k[0]))];
      return ids.map((id) => { const p = a.find((k) => k[0] === id), q = b.find((k) => k[0] === id), u = p || q, pw = p ? p[3] : a.length ? shut(a, q) : q[3], qw = q ? q[3] : b.length ? shut(b, p) : p[3]; return [id, p && q ? mix(p[1], q[1]) : u[1], p && q ? mix(p[2], q[2]) : u[2], mix(pw, qw), u[4] ? join(p ? p[4] : [], q ? q[4] : []) : undefined]; });
    };
    const land = (l) => l.tree.filter((k) => k[0] !== 0), sea = (l) => l.tree.filter((k) => k[0] === 0);
    return { d: mix(A.d, B.d), isle: A.isle.map((v, i) => mix(v, B.isle[i])), tree: join(sea(A), sea(B)).concat(join(land(A), land(B))) };
  }

  // the same as a function of t: the two ends are worked out once, and each frame only mixes them
  function tween(g, A, B) {
    const a = blend(g, A, B, 0), b = blend(g, A, B, 1), num = (p, q, t) => p + (q - p) * t, mix = (p, q, t) => p.map((k, i) => [k[0], num(k[1], q[i][1], t), num(k[2], q[i][2], t), num(k[3], q[i][3], t), k[4] && mix(k[4], q[i][4], t)]);
    return (t) => ({ d: num(a.d, b.d, t), isle: a.isle.map((v, i) => num(v, b.isle[i], t)), tree: mix(a.tree, b.tree, t) });
  }

  /* ---------- lettering ---------- */
  const WIDE = /[mwMW@%—]/, THIN = /[iljtfrI.,'’:;|()\- ]/;
  const width = (s, caps) => [...s].reduce((a, c) => a + (WIDE.test(c) ? 0.88 : THIN.test(c) ? 0.32 : caps || /[A-Z0-9]/.test(c) ? 0.66 : 0.56), 0);
  // where lettering may go: every edge moved in to the deepest dent its ripple makes, and a little more
  function room(g, poly, pad) {
    let sg = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) sg += poly[j].x * poly[i].y - poly[i].x * poly[j].y; const o = sg > 0 ? 1 : -1;
    return poly.map((a, i) => { const b = poly[(i + 1) % poly.length], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = (o * (b.y - a.y)) / l, ny = (-o * (b.x - a.x)) / l, n = Math.max(2, Math.ceil(l / (g.step * 2))); let d = Infinity; for (let k = 0; k <= n; k++) { const q = ripple(g, { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }); d = Math.min(d, nx * q.x + ny * q.y); } return { nx, ny, d: d - pad }; });
  }
  // the biggest w by h block that fits there, as a scale, and where its middle goes
  function fit(edges, w, h) {
    let lo = 0, hi = 90, at = null; const all = [{ x: -500, y: -500 }, { x: 2500, y: -500 }, { x: 2500, y: 2500 }, { x: -500, y: 2500 }];
    for (let k = 0; k < 18; k++) { const s = (lo + hi) / 2; let p = all; for (const e of edges) { p = cut(p, e.nx, e.ny, e.d - (s * (Math.abs(e.nx) * w + Math.abs(e.ny) * h)) / 2, -1); if (p.length < 3) break; } if (p.length >= 3) { lo = s; at = centroid(p); } else hi = s; }
    return at ? { s: lo, x: at.x, y: at.y } : null;
  }
  // the same, for letters: try the open middle first, and settle for the safe room only if a border would cross the words
  function seat(g, poly, w, h, pad) {
    const safe = fit(room(g, poly, pad), w, h), open = fit(room({ step: 1e6, waves: [] }, poly, pad), w, h); if (!open) return safe;
    const c = ripple(g, open), pts = rough(g, poly, g.step * 1.5);
    for (let s = open.s; s > (safe ? safe.s : open.s * 0.4); s *= 0.95) { const rx = (w * s) / 2 + pad, ry = (h * s) / 2 + pad; if (!pts.some((p) => Math.abs(p.x - c.x) < rx && Math.abs(p.y - c.y) < ry)) return { s, x: c.x, y: c.y }; }
    return safe;
  }
  function wrap(name, k) {
    const w = name.replace(/-(?=[^ ])/g, '- ').split(' '); if (k > w.length) return null; if (k === 1) return [name];
    let best = null; const go = (from, left, acc) => { if (left === 1) { const l = acc.concat([w.slice(from).join(' ').replace(/- /g, '-')]), m = Math.max(...l.map((x) => width(x))); if (!best || m < best.m) best = { l, m }; return; } for (let i = from + 1; i <= w.length - left + 1; i++) go(i, left - 1, acc.concat([w.slice(from, i).join(' ').replace(/- /g, '-')])); };
    go(0, k, []); return best.l;
  }
  // name, then the state in italics, then the tonnes: as much of it as the plot has room for
  function letter(g, plot, name, under, figure) {
    let best = null; const T = g.type, pad = Math.min(T.pad, 0.06 * Math.sqrt(area(plot.poly)));
    for (const tail of [[under, figure], [figure], []]) {
      const extra = tail.filter(Boolean); if (tail.length && extra.length < tail.filter((x) => x !== null).length) continue;
      for (let k = 1; k <= 3; k++) {
        const lines = wrap(name, k); if (!lines) break;
        let f = null, r = 0.5, size = 0; const W = Math.max(...lines.map((l) => width(l)));
        for (let q = 0; q < 4; q++) { f = seat(g, plot.poly, Math.max(W, ...extra.map((l) => width(l) * r)), lines.length * 1.04 + extra.length * r * 1.32, pad); if (!f) break; size = Math.min(T.max, f.s); const need = extra.length ? Math.max(0.5, T.small / size) : r; if (Math.abs(need - r) < 0.01) break; r = need; }
        if (!f || size < T.min || r > 0.86) continue;
        const score = size * (1 + 0.25 * extra.length) - (k - 1) * 0.8; if (!best || score > best.score) best = { score, size, small: size * r, lines, extra, x: f.x, y: f.y };
      }
    }
    return best;
  }

  // the island's name goes under it when the island is too small to hold it
  const below = (g, plot, name) => { const p = rough(g, plot.poly, g.step), xs = p.map((q) => q.x), size = g.type.min; return { size, small: size, lines: [name], extra: [], x: (Math.min(...xs) + Math.max(...xs)) / 2, y: Math.max(...p.map((q) => q.y)) + g.shore[0] * 0.45 + size * 0.6 }; };

  /* ---------- drawing: the same markup from the build script and in the browser ---------- */
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const n0 = (v) => (v > 0 && v < 1 ? 'under 1' : Math.round(v).toLocaleString('en-US'));
  function shapes(g, map, step) {
    const P = (o) => path(rough(g, o.poly, step));
    return { main: P({ poly: map.main }), far: map.far.length > 2 ? P({ poly: map.far }) : '', land: map.land.map((t) => ({ i: t.i, d: P(t), owners: t.owners.map((o) => ({ i: o.i, d: t.owners.length > 1 ? P(o) : null, mines: o.mines.map((m) => ({ i: m.i, d: P(m) })) })) })) };
  }
  // land that is not mining yet: lines for a restart or a mine in development, dots for a proposal
  const hatch = (pre, k) => '<pattern id="' + pre + 'next" class="own-hatch" width="' + 6 * k + '" height="' + 6 * k + '" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V' + 6 * k + '" stroke-width="' + 1.7 * k + '"/></pattern><pattern id="' + pre + 'maybe" class="own-hatch" width="' + 7 * k + '" height="' + 7 * k + '" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="' + 2 * k + '" cy="' + 2 * k + '" r="' + 0.95 * k + '"/></pattern>';
  // old maps drew monsters where nobody had been; this one swims off the island of owners not known
  const monster = (g) => '<g class="own-beast" transform="translate(' + g.beast.slice(0, 2).join(' ') + ') scale(' + g.beast[2] + ')"><path d="M14 40C10 24 14 9 29 6c9-2 17 1 20 6l12 3c2 1 2 3 0 4l-11 1 10 3c1 2 0 3-2 3-7 1-13 0-17-3-6 3-8 9-7 17"/><path d="M29 6c-1-3-4-5-8-5 1 3 2 5 4 6M20 10c-3-1-7 0-9 2 2 1 4 2 6 2M15 18c-3 0-6 1-8 4 3 0 5 1 7 1"/><circle cx="36" cy="11" r="1.6"/><path d="M58 40c1-15 7-23 16-23s15 8 16 23M66 40c1-9 4-14 8-14s7 5 8 14M103 40c1-10 5-16 11-16s11 6 12 16M109 40c1-6 3-8 5-8s5 3 6 8M136 40c0-8 3-14 9-18 1-5 0-9-3-13 6 1 9 4 10 9 4-3 8-3 13 0-5 1-8 4-10 8-6 2-9 7-9 14"/><path d="M0 43c5-4 9-4 14 0s9 4 14 0 9-4 14 0 9 4 14 0 9-4 14 0 9 4 14 0 9-4 14 0 9 4 14 0 9-4 14 0 9 4 14 0 9-4 14 0M22 51c5-4 9-4 14 0s9 4 14 0 9-4 14 0 9 4 14 0 9-4 14 0M112 51c5-4 9-4 14 0s9 4 14 0"/></g>';
  // land of owners not known is an island; in a state's own land it is a plot where only the split between owners is missing
  const called = (D, o, t) => (o === 0 && t ? 'Split not known' : D.owners[o].name);
  function markup(D, shape, view, map, opt) {
    const g = D.maps[shape].g, pre = shape[0] + '-', s = shapes(g, map, (opt && opt.step) || g.step), id = (t) => pre + D.lands[t].id;
    const sea = g.shore.map((w, k) => '<g class="own-shore" style="opacity:' + (0.28 + (0.62 * k) / (g.shore.length - 1)).toFixed(2) + '"><use href="#' + pre + 'coast" style="stroke-width:' + w * 2 + '"/><use href="#' + pre + 'coast" class="own-shore__in" style="stroke-width:' + (w * 2 - 1.8) + '"/></g>').join('');
    const at = (o, m, t) => ' data-o="' + o + '" data-m="' + m + '"' + (t == null ? '' : ' data-t="' + t + '"');
    const tonnes = (o, t) => D.hold.reduce((a, h) => a + (h[0] === o && (o || h[4] === t) ? (D.mines[h[1]][view] * h[2]) / 100 : 0), 0);
    const names = opt && opt.quiet ? '' : map.land.flatMap((t) => t.owners.map((o) => { const under = o.i === 0 && t.i ? D.lands[t.i].name : D.owners[o.i].state || null, name = called(D, o.i, t.i), l = letter(g, o, name, under, n0(tonnes(o.i, t.i)) + ' tU') || (t.i === 0 ? below(g, o, name) : null); if (!l) return ''; const top = l.y - (l.lines.length * l.size * 1.04 + l.extra.length * l.small * 1.32) / 2; let y = top; return '<g class="own-name h-' + D.lands[t.i].tone + '" data-o="' + o.i + '">' + l.lines.map((x) => { y += l.size * 1.04; return '<text x="' + l.x.toFixed(1) + '" y="' + (y - l.size * 0.24).toFixed(1) + '" font-size="' + l.size.toFixed(1) + '">' + esc(x) + '</text>'; }).join('') + l.extra.map((x) => { y += l.small * 1.32; return '<text class="' + (x === under ? 'st' : 'tu') + '" x="' + l.x.toFixed(1) + '" y="' + (y - l.small * 0.34).toFixed(1) + '" font-size="' + (x === under ? l.small : l.small * 0.9).toFixed(1) + '">' + esc(x) + '</text>'; }).join('') + '</g>'; })).join('');
    const side = Math.sqrt((D.unit * (area(map.main) + (map.far.length > 2 ? area(map.far) : 0))) / D.total[view]);
    return '<defs>' + (view === 'plan' ? hatch(pre, g.hatch) : '') + '<path id="' + pre + 'coast" d="' + s.main + s.far + '"/>' + s.land.map((t) => '<clipPath id="' + id(t.i) + '-c"><use href="#' + id(t.i) + '"/></clipPath>').join('') + '</defs>' + sea +
      '<g class="own-land">' + s.land.map((t) => '<path id="' + id(t.i) + '" class="t-' + D.lands[t.i].tone + '" d="' + t.d + '"/>').join('') + '</g>' +
      '<g class="own-edge">' + s.land.map((t) => (t.i === 0 ? '' : '<use href="#' + id(t.i) + '" class="t-' + D.lands[t.i].tone + '" clip-path="url(#' + id(t.i) + '-c)"/>')).join('') + '</g>' +
      monster(g) + '<g class="own-under"></g><g class="own-mines">' + s.land.map((t) => t.owners.map((o) => o.mines.map((m) => '<path' + (view === 'plan' && D.mines[m.i].stage !== 'now' ? ' style="fill:url(#' + pre + D.mines[m.i].stage + ')"' : '') + at(o.i, m.i, t.i) + ' d="' + m.d + '"/>').join('')).join('')).join('') + '</g>' +
      '<g class="own-line own-line--in">' + s.land.map((t) => t.owners.map((o) => (o.d ? '<path' + at(o.i, '', t.i) + ' d="' + o.d + '"/>' : '')).join('')).join('') + '</g>' +
      '<g class="own-line">' + s.land.map((t) => (t.i === 0 ? '' : '<use href="#' + id(t.i) + '"/>')).join('') + '</g><use href="#' + pre + 'coast" class="own-coast"/>' +
      '<g class="own-pick"></g><g class="own-names">' + names + '</g>' +
      '<g class="own-scale" transform="translate(' + g.key.join(' ') + ')"><rect x="' + (-side).toFixed(1) + '" y="' + (-side).toFixed(1) + '" width="' + side.toFixed(1) + '" height="' + side.toFixed(1) + '"/><text x="' + (-side - 6).toFixed(1) + '" y="-2" text-anchor="end">' + D.unit + ' tU</text></g>';
  }
  const share = (v, D, view) => { const p = (100 * v) / D.total[view]; return p > 0 && p < 1 ? 'under 1%' : Math.round(p) + '%'; };
  const output = (D, o, view) => D.hold.reduce((a, h) => a + (h[0] === o ? (D.mines[h[1]][view] * h[2]) / 100 : 0), 0);
  const ranked = (D, view) => D.owners.map((o, i) => ({ i, o, v: output(D, i, view) })).filter((x) => x.v > 0).sort((a, b) => (a.i === 0) - (b.i === 0) || b.v - a.v);
  // the list beside the map: the owners in order, not known last
  function index(D, view, all) {
    const r = ranked(D, view), cap = r[0].v, show = all ? r : r.slice(0, 10);
    return '<ol class="own-list">' + show.map((x) => '<li><button type="button" class="own-row" data-pick="' + x.i + '"><span class="own-row__n">' + esc(x.o.name) + (x.o.state ? '<i>' + esc(x.o.state) + '</i>' : '') + '</span><span class="own-row__v">' + n0(x.v) + '<small>tU</small></span><span class="own-row__p">' + share(x.v, D, view) + '</span><b class="own-row__b t-' + (x.i === 0 ? 'u' : x.o.state ? 's0' : 'p0') + '" style="width:' + ((100 * x.v) / cap).toFixed(1) + '%"></b></button></li>').join('') + '</ol>' + (all || r.length <= 10 ? '' : '<button type="button" class="btn own-more" data-all>All ' + r.filter((x) => x.i !== 0).length + ' owners</button>');
  }
  root.OwnersGeo = { called, share, output, ranked, index, esc, area, centroid, cut, cells, outline, ripple, rough, path, place, isle, hatch, compose, tween, shapes, markup, room, fit, width, n0 };
})(typeof window !== 'undefined' ? window : globalThis);
