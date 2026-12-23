/* "Follow a pound" (site/pound/): joins the page's eight still drawings into one that moves as you scroll.
   Every drawing, dot position and number is read from the page itself, which scripts/build-pound.mjs writes.
   `t` is the place in the trip: 0 is the first step, 1.5 is halfway through the second. Nothing here runs when the
   visitor asks for reduced motion, and it steps aside while the page prints; both get the still drawings. */
(function () {
  'use strict';
  const sec = document.getElementById('trip');
  if (!sec || !sec.dataset.trip || !window.ResizeObserver || !CSS.supports('height', '1svh')) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let stop = null, printing = false, was = 0, fresh = true; // fresh: the page has just opened, so a step in the address still has to be found
  const set = () => { const go = !calm.matches && !printing; if (go && !stop) stop = start(); else if (!go && stop) { stop(); stop = null; } };
  if (calm.addEventListener) calm.addEventListener('change', set);
  addEventListener('beforeprint', () => { was = scrollY; printing = true; set(); });
  addEventListener('afterprint', () => { printing = false; set(); scrollTo({ top: was, behavior: 'instant' }); });
  set(); fresh = false;

  function start() {
    const K = JSON.parse(sec.dataset.trip), steps = [...sec.querySelectorAll('.trip__step')], LAST = steps.length;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
    const span = (t, a, b) => clamp((t - a) / (b - a), 0, 1); // how far t is from a to b
    const io = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2), out = (k) => 1 - Math.pow(1 - k, 3), inn = (k) => k * k;
    const nf = (v) => Math.round(v).toLocaleString('en-US');

    /* ---------- read the drawings ---------- */
    const P = {}, R = {};
    sec.querySelectorAll('.trip__art [data-dots]').forEach((p) => {
      const k = p.dataset.dots; if (k === 'x') return;
      R[k] = parseFloat(p.getAttribute('stroke-width')) / 2;
      P[k] = p.getAttribute('d').split('M').slice(1).map((s) => s.replace('h.01', '').split(' ').map(Number));
    });
    const U = K.u, FU = K.fuel, SP = K.split, PEL = K.pel, ROD = K.rod;
    const noise = Array.from({ length: P.rock.length + 1000 }, (_, i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); });
    P.u3 = P.u3.concat(P.t3); // the first 44 are fuel, the rest are tails

    /* ---------- the stage ---------- */
    const NS = 'http://www.w3.org/2000/svg', el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
    const stage = el('div', 'trip__stage'), ruler = el('nav', 'trip__ruler'), view = el('div', 'trip__view'), hud = el('div', 'trip__hud');
    ruler.setAttribute('aria-label', 'Steps'); view.setAttribute('aria-hidden', 'true'); hud.setAttribute('aria-hidden', 'true');
    ruler.innerHTML = steps.map((s, i) => { const n = s.querySelector('h2').lastChild.textContent.trim(); return '<a href="#' + s.id + '" aria-label="' + (i + 1) + ', ' + n + '">' + (i + 1) + '<b>' + n + '</b></a>'; }).join('') + '<i></i>'; // text comes from this page
    hud.innerHTML = [K.rock[0][0], 'Uranium left, g', 'Electricity, kWh'].map((l) => '<div><span>' + l + '</span><b></b></div>').join('');
    const cv = document.createElement('canvas'), ctx = cv.getContext('2d'), svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 400 400');
    const art = {}, part = {};
    sec.querySelectorAll('.trip__art [data-art]').forEach((g) => { const c = g.cloneNode(true); svg.appendChild(c); art[c.dataset.art] = c; });
    svg.querySelectorAll('.live').forEach((n) => n.classList.remove('live'));
    svg.querySelectorAll('[data-dots]').forEach((n) => n.remove());
    svg.querySelectorAll('[data-p]').forEach((n) => { part[n.dataset.p] = n; });
    svg.querySelectorAll('path').forEach((n) => { if (!n.hasAttribute('data-dash') && n.dataset.p !== 'pulse') n.setAttribute('pathLength', '1'); });
    const key = sec.querySelector('.trip__key').cloneNode(true), [, keyO, keyT, keyB] = key.children, pels = [...svg.querySelectorAll('[data-pel]')], rings = [...svg.querySelectorAll('.pr')], moons = [...svg.querySelectorAll('.pm')], count = svg.querySelector('[data-n]');
    view.append(cv, svg, key); stage.append(ruler, view, hud);
    sec.insertBefore(stage, sec.querySelector('.trip__steps')); sec.classList.add('trip--live');
    const probe = el('i'); probe.style.cssText = 'position:absolute;visibility:hidden;width:0;height:100svh'; // the screen's height with the browser's bars showing
    stage.appendChild(probe);
    const ids = steps.map((s) => s.id); steps.forEach((s) => s.removeAttribute('id')); // or the browser would jump to a step's box, which is not where its drawing is
    const cells = [...hud.querySelectorAll('b')], rockIs = hud.querySelector('span'), links = [...ruler.querySelectorAll('a')], bar = ruler.querySelector('i');

    /* ---------- size, colour, scroll position ---------- */
    let W = 0, H = 0, k = 1, ox = 0, oy = 0, dpr = 1, tops = [], heights = [], pin = 0, ink = {};
    const colours = () => { const c = getComputedStyle(sec), v = (n) => c.getPropertyValue(n).trim(); ink = { grey: v('--plate-ink-3'), pale: v('--plate-ink-2'), amber: v('--glow-supply'), tails: v('--supply-3'), blue: v('--glow-demand') }; };
    function measure() {
      const mast = document.querySelector('.mast'); sec.style.setProperty('--top', (mast ? Math.round(mast.getBoundingClientRect().height) : 0) + 'px');
      const tall = probe.offsetHeight, wide = innerWidth >= 900 || (innerWidth >= 600 && tall < 560); sec.classList.toggle('trip--wide', wide); sec.classList.toggle('trip--short', tall < 600);
      const b = view.getBoundingClientRect(), top = wide ? 0 : 22; W = b.width; H = b.height; k = Math.max(0.1, Math.min(W - 14, H - top) / 400); ox = (W - 400 * k) / 2; oy = top + (H - top - 400 * k) / 2; // `top` leaves room for the key
      if (wide && tall < 600) ox = Math.max(ox, W - 400 * k - 8);
      svg.setAttribute('width', 400 * k); svg.setAttribute('height', 400 * k); svg.style.transform = 'translate(' + ox + 'px,' + oy + 'px)';
      dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const s = sec.getBoundingClientRect().top; tops = steps.map((n) => n.getBoundingClientRect().top - s); heights = steps.map((n) => n.offsetHeight);
      pin = parseFloat(getComputedStyle(steps[0].querySelector('.trip__text')).top) || 0; // where a step's words come to rest
      svg.style.setProperty('--z', k.toFixed(4)); colours(); kick();
    }
    const place = () => { // where the page is scrolled to, as t
      const y = pin - sec.getBoundingClientRect().top;
      if (y < tops[0]) return clamp((y - tops[0]) / (innerHeight * 0.7), -1, 0);
      for (let i = steps.length - 1; i >= 0; i--) if (y >= tops[i]) return Math.min(i + (y - tops[i]) / heights[i], LAST);
      return 0;
    };

    /* ---------- the drawings, moved ---------- */
    const show = (g, o) => { if (g.__o === o) return; g.__o = o; g.style.display = o > 0 ? '' : 'none'; g.style.opacity = o < 1 ? o.toFixed(3) : ''; };
    const drawn = (g, d) => { // 0 to 1: the lines draw themselves in
      d = Math.round(d * 500) / 500; if (g.__d === d) return; g.__d = d;
      if (d >= 1) { g.classList.remove('is-drawing'); g.style.removeProperty('--d'); } else { g.classList.add('is-drawing'); g.style.setProperty('--d', d); }
    };
    const put = (g, x, y, s, r) => { g.setAttribute('transform', 'translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ')' + (r ? ' rotate(' + r.toFixed(2) + ')' : '') + (s !== 1 ? ' scale(' + s.toFixed(4) + ')' : '')); };
    const zoomed = (g, x, y, s, base) => { put(g, x, y, s); g.style.setProperty('--z', (k * s * (base || 1)).toFixed(4)); };

    // when each drawing comes and goes: [starts drawing, finished, starts to leave, gone]
    const LIFE = { rock: [-0.7, 0, 0.66, 0.9], pound: [0.7, 1.0, 1.62, 1.82], gas: [1.68, 2.0, 2.66, 2.86], sorted: [2.7, 3.02, 3.68, 3.86], pellets: [4, 4, 5.62, 6.04], split: [4.86, 5.08, 5.62, 6.04], light: [5.74, 6.04, 6.7, 6.84], storage: [6.86, 7.12, 99, 100] };

    // 1. the camera pulls back from the rich rock until the poor one fits
    const C0 = [198, 179], PB = [362, 324.5], Z0 = 1 / K.q, S0 = [200, 186], FX = [0, 1].map((i) => (PB[i] * Z0 - S0[i]) / (Z0 - 1));
    const zoomAt = (t) => Math.exp(Math.log(Z0) * (1 - io(span(t, 0.14, 0.58))));
    // 2. the beam tips as the pound lands
    const ARR1 = [0.7, 1.26], arrive = (j, n) => ARR1[0] + (j / n) * 0.3;
    const tilt = (t) => { const w = span(t, 0.98, 1.24), s = span(t, 1.2, 1.56); return -9 * (1 - io(w)) + Math.sin(s * Math.PI * 3.2) * 2.6 * (1 - s) * (1 - s) * (w >= 1 ? 1 : w); };
    const ends = (t) => { const a = (tilt(t) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return { l: [118 * (1 - c), -118 * s], r: [118 * (c - 1), 118 * s] }; };
    // 6 to 7. the reactor shrinks into the dome of the power station
    const cam = (t) => { const m = io(span(t, 5.62, 6.02)), s = Math.exp(Math.log(0.1) * m); return { s, x: mix(0, 107 - 200 * 0.1, (1 - s) / 0.9), y: mix(0, 318 - 200 * 0.1, (1 - s) / 0.9) }; };
    const spoonAt = (t) => io(span(t, 7.2, 7.34)) * 58 - io(span(t, 7.44, 7.56)) * 58, SPN = [218, 112];
    const turn = (p, deg) => { const a = (deg * Math.PI) / 180, x = p[0] - SPN[0], y = p[1] - SPN[1]; return [SPN[0] + x * Math.cos(a) - y * Math.sin(a), SPN[1] + x * Math.sin(a) + y * Math.cos(a)]; };
    const pelAt = (i, t) => { // a pellet's place and size: first in the rows, then in the rod
      const m = io(span(t, 4.6 + (6 - i) * 0.024, 4.8 + (6 - i) * 0.024)); return { x: mix(PEL[i][0], ROD.x, m), y: mix(PEL[i][1], ROD.y0 + i * ROD.step, m) - Math.sin(Math.PI * m) * 34, s: mix(1, ROD.k, m) };
    };
    const pressed = (i, t) => span(t, 4.04 + i * 0.05, 4.18 + i * 0.05);

    function lines(t, now) {
      for (const n in LIFE) {
        const [a, b, c, d] = LIFE[n], g = art[n], on = t >= a && t < d;
        show(g, on ? (c < d && t > c ? 1 - span(t, c, d) : 1) : 0); if (on) drawn(g, a < b ? span(t, a, b) : 1);
      }
      if (art.rock.__o > 0) {
        const z = zoomAt(t), m = span(t, 0.36, 0.56), s = z * K.q;
        zoomed(part.rich, FX[0] + (PB[0] - FX[0]) * z - C0[0] * s, FX[1] + (PB[1] - FX[1]) * z - C0[1] * s, s);
        zoomed(part.big, FX[0] * (1 - z), FX[1] * (1 - z), z); show(part.big, t > 0.14 ? 1 : 0);
        show(part.richT, 1 - span(t, 0.14, 0.24)); show(part.bigT, m);
      }
      if (art.pound.__o > 0) { const e = ends(t); part.beam.setAttribute('transform', 'rotate(' + tilt(t).toFixed(2) + ' 200 84)'); put(part.panL, e.l[0], e.l[1], 1); put(part.panR, e.r[0], e.r[1], 1); }
      if (art.pellets.__o > 0) {
        const c = cam(t); show(part.cm, 1 - span(t, 4.62, 4.72));
        pels.forEach((g, i) => { const p = pelAt(i, t), d = pressed(i, t); show(g, d > 0 ? 1 : 0); drawn(g, d); zoomed(g, c.x + p.x * c.s, c.y + p.y * c.s, p.s * c.s); });
        drawn(part.cm, span(t, 4.3, 4.5));
      }
      if (art.split.__o > 0) {
        const c = cam(t); zoomed(art.split, c.x, c.y, c.s);
        const near = 1 - span(t, 5.6, 5.7); show(part.lens, near * span(t, 5.06, 5.14)); show(part.coal, near); drawn(part.coal, span(t, 5.22, 5.5));
        [part.ray0, part.ray1].forEach((g, i) => { const u = span(t, 5.16 + i * 0.2, 5.24 + i * 0.2); show(g, u > 0 ? near : 0); drawn(g, u); });
        rings.forEach((r) => { const u = span(t, 5.14 + r.dataset.i * 0.2, 5.36 + r.dataset.i * 0.2), f = +r.dataset.r / 76, wave = u >= 1 ? ((now / 2600 + f) % 1) : clamp(u * 1.6 - f * 0.6, 0, 1); r.setAttribute('r', (4 + wave * 80).toFixed(1)); r.setAttribute('opacity', u > 0 && wave > 0 ? (1 - wave).toFixed(2) : 0); });
      }
      if (art.light.__o > 0) {
        const f = span(t, 6.06, 6.64), n = Math.round(f * K.months); moons.forEach((m, i) => m.classList.toggle('on', i < n)); if (count.textContent !== String(n)) count.textContent = n;
        show(part.lit, t > 6.05 ? 1 : 0); show(part.pulse, t > 6.0 ? 1 : 0); part.pulse.style.strokeDasharray = '2 9'; part.pulse.style.strokeDashoffset = (-now / 28) % 11;
      }
      if (art.storage.__o > 0) {
        const g = span(t, 7.42, 7.54); part.spoon.setAttribute('transform', 'translate(0 ' + (-g * 30).toFixed(1) + ') rotate(' + spoonAt(t).toFixed(2) + ' ' + SPN + ')'); show(part.spoon, 1 - g); show(part.spoonT, 1 - span(t, 7.16, 7.22));
        const d = io(span(t, 7.45, 7.61)), e = 1 - d; put(part.lid, e * e * K.lid[0] + 2 * e * d * 356 + d * d * 262, e * e * K.lid[1] + 2 * e * d * 70 + d * d * 210, 1, K.lid[2] * e);
      }
    }

    /* ---------- the dots ---------- */
    let batch = {};
    const dot = (c, x, y, r) => { if (r > 0.15) (batch[c] || (batch[c] = [])).push(x, y, r); };
    const paint = () => { for (const c of ['grey', 'pale', 'tails', 'amber', 'blue']) { const b = batch[c]; if (!b) continue; ctx.fillStyle = ink[c]; ctx.beginPath(); for (let i = 0; i < b.length; i += 3) { const r = b[i + 2]; if (r * k < 0.7) ctx.rect(b[i] - r, b[i + 1] - r, r * 2, r * 2); else { ctx.moveTo(b[i] + r, b[i + 1]); ctx.arc(b[i], b[i + 1], r, 0, 6.2832); } } ctx.fill(); } };
    const lerp = (p, q, m, lift) => [mix(p[0], q[0], m), mix(p[1], q[1], m) - Math.sin(Math.PI * m) * (lift || 0)];
    const drift = (p, j, now, a) => [p[0] + Math.sin(now / 1300 + j * 1.7) * a, p[1] + Math.cos(now / 1700 + j * 2.3) * a];
    const road = (pts, m) => { let L = 0; const s = []; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); s.push(d); L += d; } let v = m * L; for (let i = 0; i < s.length; i++) { if (v <= s[i] || i === s.length - 1) return lerp(pts[i], pts[i + 1], s[i] ? Math.min(1, v / s[i]) : 1); v -= s[i]; } };

    const rich = (p, t) => { const z = zoomAt(t), s = z * K.q; return [FX[0] + (PB[0] - FX[0]) * z + (p[0] - C0[0]) * s, FX[1] + (PB[1] - FX[1]) * z + (p[1] - C0[1]) * s, s]; };
    function uranium(j, t, now) {
      const rn = noise[j], fuel = j < FU;
      if (t < 0.6) { // in the rock
        const a = rich(P.u0[j], t), m = io(span(t, 0.24 + rn * 0.12, 0.46 + rn * 0.12)), q = P.u0b[j], q2 = [FX[0] + (q[0] - FX[0]) * mix(zoomAt(t), 1, m), FX[1] + (q[1] - FX[1]) * mix(zoomAt(t), 1, m)], s = lerp(a, q2, m);
        return dot('amber', s[0], s[1], mix(R.u0 * Math.max(a[2], 0.5), R.u0b, m) * span(t, -0.6 + rn * 0.3, -0.3 + rn * 0.3));
      }
      if (t < 1.64) { // out of the rock and onto the pan
        const t0 = arrive(U - j, U) + rn * 0.05, m = span(t, t0, t0 + 0.2), e = ends(t).r, q = [P.u1[j][0] + e[0], P.u1[j][1] + e[1]], top = [318 + (rn - 0.5) * 26 + e[0], 70 + rn * 20];
        const s = m < 0.55 ? lerp(P.u0b[j], top, io(m / 0.55)) : lerp(top, q, inn((m - 0.55) / 0.45)); return dot('amber', s[0], s[1], mix(R.u0b, R.u1, m));
      }
      if (t < 2.62) { // into the cylinder, then loose as a gas
        const m = io(span(t, 1.64 + rn * 0.16, 1.88 + rn * 0.16)), g = io(span(t, 2.06 + rn * 0.16, 2.3 + rn * 0.16)), a = lerp(P.u1[j], P.u2a[j], m, 60), s = drift(lerp(a, P.u2[j], g), j, now, 4 * g); return dot('amber', s[0], s[1], mix(R.u1, R.u2, m));
      }
      if (t < 3.64) { // round the rotor, then out by one pipe or the other
        const m = io(span(t, 2.64 + rn * 0.14, 2.88 + rn * 0.14)), p = P.u3a[j], w = now / 420 + t * 26 + j * 2.4, spin = [200 + Math.sin(w) * 20 * (0.35 + 0.65 * Math.sqrt(noise[j + 500])), p[1] + Math.sin(now / 900 + j) * 3];
        const t0 = 3.06 + rn * 0.3, x = span(t, t0, t0 + 0.24), q = P.u3[j]; let s = lerp(drift(P.u2[j], j, now, 4), spin, m);
        if (x > 0) s = fuel ? road([[spin[0], spin[1]], [205, 91], [311.5, 91], [311.5, 240], q], out(x)) : road([[spin[0], spin[1]], [195, 145], [84.5, 145], [84.5, 190], q], out(x));
        return dot(fuel || x < 0.35 ? 'amber' : 'tails', s[0], s[1], mix(mix(R.u2, R.u3a, m), R.u3, x));
      }
      if (!fuel) { // the tails stay where they are and the view moves on
        const m = io(span(t, 3.68, 3.98)); if (m < 1) dot('tails', P.u3[j][0] - m * 200, P.u3[j][1], R.u3); return;
      }
      const pi = j === FU - 1 ? -1 : PEL.findIndex((c) => Math.abs(c[0] - P.u4[j][0]) < 40 && Math.abs(c[1] - P.u4[j][1]) < 50);
      inFuel(j, pi, t, now, P.u3[j], P.u4[j], j >= SP ? 'amber' : t > 5.14 + j * 0.2 ? 'blue' : 'amber', j < SP ? P.s7[j] : P.u7[j - SP], j < SP ? P.s7b[j] : P.u7b[j - SP], R.u4, j < SP ? j : -1);
    }
    // the fifty grams of fuel, uranium and oxygen alike, from the flask to the cask
    function inFuel(j, pi, t, now, from, home, colour, spoon, cask, r4, hit) {
      const rn = noise[j + 40], r5 = r4 * ROD.k;
      if (t < 5.62) {
        const g = io(span(t, 3.68 + rn * 0.1, 3.94 + rn * 0.1)), loose = drift([home[0] + (rn - 0.5) * 90, home[1] + (noise[j + 90] - 0.5) * 110], j, now, 5), m = pi < 0 ? io(span(t, 4.38, 4.5)) : io(span(t, 3.98 + pi * 0.05, 4.14 + pi * 0.05));
        let s = lerp(lerp(from, loose, g, 20), home, m), r = mix(from === home ? 0 : R.u3, r4, g);
        if (t > 4.62) { if (pi < 0) { const x = io(span(t, 4.86, 5.04)); s = lerp(home, [ROD.x, 332], x, 60); r = mix(r4, r5, x); } else { const p = pelAt(pi, t); s = [p.x + (home[0] - PEL[pi][0]) * p.s, p.y + (home[1] - PEL[pi][1]) * p.s]; r = r4 * p.s; } }
        if (hit >= 0 && t > 5.14 + hit * 0.2) { const x = out(span(t, 5.14 + hit * 0.2, 5.26 + hit * 0.2)); dot('blue', s[0] - x * 4, s[1] - x * 1.5, r * 0.8); dot('blue', s[0] + x * 4, s[1] + x * 1.5, r * 0.8); return; }
        return dot(colour, s[0], s[1], r);
      }
      const c = cam(t), p5 = pi < 0 ? [ROD.x, 332] : [ROD.x + (home[0] - PEL[pi][0]) * ROD.k, ROD.y0 + pi * ROD.step + (home[1] - PEL[pi][1]) * ROD.k], at = [c.x + p5[0] * c.s, c.y + p5[1] * c.s];
      if (t < 6.7) return dot(colour, at[0], at[1], r5 * Math.max(c.s, 0.3));
      const t0 = 6.7 + rn * 0.16, m = io(span(t, t0, t0 + 0.24)), a = spoonAt(t), t1 = 7.25 + rn * 0.1, f = span(t, t1, t1 + 0.13), inSpoon = turn(spoon, t < t1 ? a : spoonAt(t1));
      const s = f > 0 ? lerp(inSpoon, cask, f, 0) : lerp(at, inSpoon, m, 90); if (f > 0) { s[0] = mix(inSpoon[0], cask[0], out(f)); s[1] = mix(inSpoon[1], cask[1], inn(f)); }
      dot(colour, s[0], s[1], mix(r5 * 0.3, r4 === R.u4 ? R.u7 : R.o7, m));
    }
    // the magnifier over the rod: two grams, splitting one after the other
    function lens(t) {
      if (t < 5.06 || t > 5.68) return; const near = span(t, 5.06, 5.14) * (1 - span(t, 5.6, 5.68));
      K.lens.at.forEach((p, i) => { const x = K.lens.x + p[0], y = K.lens.y + p[1], u = out(span(t, 5.14 + i * 0.2, 5.26 + i * 0.2)); if (u <= 0) dot('amber', x, y, 8.5 * near); else { dot('blue', x - 7 * u, y - 3 * u, 6.3 * near); dot('blue', x + 7 * u, y + 3 * u, 6.3 * near); } });
    }
    function dots(t, now) {
      ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy); ctx.clearRect(-ox / k - 1, -oy / k - 1, W / k + 2, H / k + 2); batch = {};
      if (t < 0.56) { const f = 1 - span(t, 0.36, 0.5); P.rock.forEach((p, i) => { const q = rich(p, t), n = noise[i]; dot('grey', q[0], q[1], R.rock * Math.max(q[2], 0.16) * f * span(t, -0.75 + n * 0.45, -0.55 + n * 0.45)); }); }
      if (t > 0.6 && t < 1.95) P.o1.forEach((p, i) => { // oxygen: arrives with the uranium, leaves before the gas
        const n = noise[i + 700], t0 = arrive(n * 60, 60) + 0.04, m = span(t, t0, t0 + 0.2), e = ends(t).r, top = [318 + (n - 0.5) * 26 + e[0], 80], q = [p[0] + e[0], p[1] + e[1]], x = span(t, 1.62 + n * 0.12, 1.8 + n * 0.12);
        const s = m < 0.55 ? lerp(P.u0b[(i * 5) % U], top, io(m / 0.55)) : lerp(top, q, inn((m - 0.55) / 0.45)); dot('pale', s[0] + (n - 0.5) * 60 * x, s[1] - x * 130, R.o1 * Math.min(1, m * 6) * (1 - x));
      });
      if (t > 1.7 && t < 2.92) P.f2.forEach((p, i) => { // fluorine: comes in through the valve, leaves before the pellets
        const n = noise[i + 300], m = io(span(t, 1.74 + n * 0.12, 1.94 + n * 0.12)), g = io(span(t, 2.06 + n * 0.16, 2.3 + n * 0.16)), x = span(t, 2.64 + n * 0.08, 2.8 + n * 0.08), s = drift(lerp(lerp([395, 206], P.f2a[i], m), p, g), i + 900, now, 5 * g); dot('pale', s[0], s[1] - x * 30, R.f2 * Math.min(1, m * 4) * (1 - x));
      });
      for (let j = U - 1; j >= 0; j--) uranium(j, t, now);
      if (t > 3.9) P.o4.forEach((p, i) => { const pi = PEL.findIndex((c) => Math.abs(c[0] - p[0]) < 40 && Math.abs(c[1] - p[1]) < 50); inFuel(i + 200, pi, t, now, p, p, 'pale', P.o7[i], P.o7b[i], R.o4 * span(t, 3.95, 4.1), -1); });
      lens(t); paint();
    }

    /* ---------- the running numbers ---------- */
    let at = -1;
    function numbers(t) {
      const rock = K.rock[t < 0.36 ? 0 : 1]; if (rockIs.textContent !== rock[0]) rockIs.textContent = rock[0]; // one mine's rock, then the other's
      let gone = 0; if (t >= 3.64) gone = U - FU; else if (t > 3.06) for (let j = FU; j < U; j++) if (t > 3.06 + noise[j] * 0.3 + 0.1) gone++;
      const splits = (t > 5.14) + (t > 5.34), kwh = K.kwh * span(t, 6.06, 6.64);
      [rock[1], nf(U - gone - splits), nf(Math.round(kwh / 10) * 10)].forEach((v, i) => { if (cells[i].textContent !== v) cells[i].textContent = v; });
      bar.style.transform = 'scaleX(' + clamp((t + 0.5) / LAST, 0, 1).toFixed(4) + ')'; key.style.opacity = t > 5.62 && t < 6.84 ? 0 : 1; keyT.hidden = !(t > 3.1 && t < 3.96); keyO.hidden = !keyT.hidden; keyB.hidden = !(t > 5.14); // name only the colours on show
      const i = clamp(Math.floor(t + 0.08), 0, LAST - 1); if (i !== at) { links.forEach((a, n) => { if (n === i) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); }); at = i; }
    }

    /* ---------- run only while there is something to move ---------- */
    let cur = null, raf = 0, last = 0, seen = true, dead = false;
    const alive = (t) => (t > 2.04 && t < 3.66) || (t > 3.9 && t < 4.5) || (t > 5.3 && t < 6.05) || (t > 6 && t < 6.86);
    function frame(now) {
      raf = 0; if (dead || !W) return;
      const goal = place(), dt = Math.min(64, now - last || 16); last = now;
      cur = cur == null ? goal : cur + (goal - cur) * (1 - Math.exp(-dt / 85)); if (Math.abs(goal - cur) < 0.0006) cur = goal;
      lines(cur, now); dots(cur, now); numbers(cur);
      if (seen && !document.hidden && (cur !== goal || alive(cur))) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    const LAND = [0.04, 0.5, 0.5, 0.6, 0.52, 0.55, 0.66, 0.14], spot = (i) => scrollY + sec.getBoundingClientRect().top + tops[i] + heights[i] * LAND[i] - pin; // where a jump link lands: the drawing has made its point
    const jump = (e) => {
      const a = e.target.closest('a[href^="#"]'), i = a ? links.indexOf(a) : -1; if (i < 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault();
      history.replaceState(null, '', a.hash); scrollTo({ top: spot(i), behavior: 'smooth' });
    };
    // a step named in the address: go to where its number would take you, and stay there while the page finishes loading
    const named = () => links.findIndex((a) => location.hash && a.hash === location.hash), HANDS = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    let want = fresh && !(nav && /reload|back/.test(nav.type)) ? named() : -1; // on a reload the browser returns to where you were
    const land = () => { if (want >= 0 && !dead) scrollTo({ top: spot(want), behavior: 'instant' }); }, letGo = () => { want = -1; HANDS.forEach((n) => removeEventListener(n, letGo)); };
    const goTo = () => { want = named(); land(); want = -1; };
    if (want >= 0) {
      HANDS.forEach((n) => addEventListener(n, letGo, { passive: true }));
      const loaded = new Promise((r) => { if (document.readyState === 'complete') r(); else addEventListener('load', () => r(), { once: true }); });
      loaded.then(() => { requestAnimationFrame(land); return document.fonts && document.fonts.ready; }).then(() => requestAnimationFrame(() => requestAnimationFrame(() => { land(); letGo(); })));
    }
    const watch = new IntersectionObserver((l) => { seen = l[l.length - 1].isIntersecting; if (seen) kick(); }), size = new ResizeObserver(measure), theme = new MutationObserver(() => { colours(); kick(); }), dark = matchMedia('(prefers-color-scheme: dark)'), recolour = () => { colours(); kick(); };
    watch.observe(stage); size.observe(view); size.observe(sec); theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); if (dark.addEventListener) dark.addEventListener('change', recolour);
    addEventListener('scroll', kick, { passive: true }); document.addEventListener('visibilitychange', kick); ruler.addEventListener('click', jump); addEventListener('hashchange', goTo);
    measure(); land();

    return () => { dead = true; cancelAnimationFrame(raf); watch.disconnect(); size.disconnect(); theme.disconnect(); if (dark.removeEventListener) dark.removeEventListener('change', recolour); removeEventListener('scroll', kick); document.removeEventListener('visibilitychange', kick); removeEventListener('hashchange', goTo); letGo(); steps.forEach((s, i) => { s.id = ids[i]; }); stage.remove(); sec.classList.remove('trip--live', 'trip--wide', 'trip--short'); };
  }
})();
