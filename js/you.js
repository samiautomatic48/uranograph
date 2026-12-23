/* Makes /you/ live. The counting, the sentences and the drawings are in you-core.js. The answer lives in the part of the
   address after the #, which browsers never send to a server; nothing is stored. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), Y = window.YouCore, D = JSON.parse($('you-data').textContent), log = $('y-log');
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const s = { born: +$('y-born').value, c: Math.max(0, D.countries.findIndex((c) => c.s === $('y-in').value)), people: 2, kwh: null };
  let g = null, me = null, picked = null, frame = 0, timer = 0;

  /* ---------- the address: #1986-france, then -3 for three people and -4200kwh for a figure of your own ----------
     A good year is enough: whatever else cannot be read is left as it is. */
  function fromAddress() {
    let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch (e) { /* a damaged link; read what is there */ }
    const m = h.toLowerCase().match(/^\s*(\d{4})(?!\d)(.*)$/); if (!m || +m[1] < D.from || +m[1] > D.now) return false; s.born = +m[1];
    const t = m[2].match(/^(.*?)(?:-(\d))?(?:-(\d{1,6})kwh)?[^a-z0-9]*$/), name = t[1].replace(/[^a-z]+/g, '-').replace(/^-|-$/g, ''), c = D.countries.findIndex((x) => x.s === name); if (c >= 0) s.c = c;
    s.people = t[2] ? clamp(+t[2], 1, 8) : 2; s.kwh = t[3] ? clamp(+t[3], 1, 100000) : null; return true;
  }
  const address = () => '#' + s.born + '-' + D.countries[s.c].s + (s.people !== 2 ? '-' + s.people : '') + (s.kwh != null ? '-' + s.kwh + 'kwh' : '');
  // when the visitor pauses: put the answer in the address, and say it once to a screen reader
  const keep = () => { clearTimeout(timer); timer = setTimeout(() => {
    if (location.hash !== address()) history.replaceState(null, '', address());
    $('y-live').textContent = s.born + ', ' + D.countries[s.c].n + ': ' + me.t.on + ' reactors started worldwide, ' + me.t.off + ' shut down.';
  }, 500); };

  /* ---------- drawing and words ---------- */
  const size = () => { const w = Math.round(log.clientWidth) || 343; return { width: w, height: Math.round(Math.min(w * (w < 460 ? 0.92 : 0.83), 640)) }; };
  const shape = (until) => Y.log(Object.assign({ units: D.units, born: s.born, now: D.now, country: s.c, name: D.countries[s.c].n, until }, size()));
  function draw(until) {
    g = shape(until); log.innerHTML = Y.svg(g, 'Rings of a life begun in ' + s.born + ', one for each year. They bulge where reactors started. ' + me.t.on + ' started and ' + me.t.off + ' shut down.'); if (until == null) mark();
  }
  function words() {
    me = Y.say(D, s); const t = me.t;
    document.querySelectorAll('[data-y]').forEach((e) => { const v = t[e.dataset.y]; e.textContent = v; e.hidden = !v; });
    $('y-mine').hidden = !!t.none; document.querySelectorAll('.you__there').forEach((e) => { e.hidden = !!t.none; }); $('y-cube').innerHTML = Y.cubeArt(me.side); $('y-stack').innerHTML = Y.stackArt(me.H);
  }
  // a menu as wide as the country it shows, in every browser
  function fitMenu() { const e = $('y-in'), m = document.createElement('span'), pad = parseFloat(getComputedStyle(e).paddingRight); m.className = 'you__meas'; m.textContent = D.countries[s.c].n; e.parentElement.append(m); e.style.width = Math.ceil(m.getBoundingClientRect().width + pad + 4) + 'px'; m.remove(); }
  function fields(skip) {
    const kwh = Math.round(me.kwh), set = (id, v) => { if (id !== skip) $(id).value = v; };
    set('y-born', s.born); set('y-slide', s.born); set('y-in', D.countries[s.c].s); set('y-ppl', s.people); set('y-kwh', kwh); set('y-kwh-r', Y.toSlide(kwh)); $('y-kwh-r').setAttribute('aria-valuetext', Y.n(kwh) + ' kWh'); fitMenu(); const more = $('y-more'); if (me.t.more) more.href = '../countries/' + D.countries[s.c].s + '/';
    $('y-slide').setAttribute('aria-valuetext', s.born + ', ' + (D.now - s.born) + ' years ago');
  }
  function show(skip) { cancelAnimationFrame(frame); frame = 0; picked = null; $('y-msg').textContent = ''; words(); draw(); fields(skip); read(); keep(); }

  /* ---------- one ring at a time ---------- */
  function read(y) {
    const box = $('y-read'), b = box.firstElementChild, t = box.lastElementChild; if (y == null) y = picked;
    if (y == null) { b.textContent = 'One ring, one year of your life.'; t.textContent = 'Going round it is going round the world. It bulges where reactors started. Touch a ring to read it.'; return; }
    [b.textContent, t.textContent] = Y.ring(D, s, y);
  }
  function mark() { const p = log.querySelector('.y-pick'); if (p) p.setAttribute('d', picked == null ? '' : g.ringPath(picked)); log.setAttribute('aria-valuemin', s.born); log.setAttribute('aria-valuemax', D.now); log.setAttribute('aria-valuenow', picked == null ? D.now : picked); log.setAttribute('aria-valuetext', $('y-read').textContent); }
  function pick(y) { if (y === picked) return; picked = y; read(); mark(); }
  const under = (e) => { const r = log.getBoundingClientRect(); return Y.yearAt(g, ((e.clientX - r.left) / r.width) * g.W, ((e.clientY - r.top) / r.height) * g.H); };
  log.addEventListener('pointermove', (e) => { if (!frame && (e.pointerType === 'mouse' || e.buttons)) pick(under(e)); });
  log.addEventListener('pointerdown', (e) => { if (!frame) pick(under(e)); });
  log.addEventListener('pointerleave', (e) => { if (!frame && e.pointerType === 'mouse' && document.activeElement !== log) pick(null); });
  log.tabIndex = 0; log.setAttribute('role', 'slider'); log.setAttribute('aria-label', 'Walk through the years of your life, one ring at a time');
  log.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key], at = picked == null ? (d > 0 ? s.born - 1 : D.now + 1) : picked;
    const y = d ? clamp(at + d, s.born, D.now) : e.key === 'Home' ? s.born : e.key === 'End' ? D.now : null; if (e.key === 'Escape') pick(null); if (y == null || frame) return; e.preventDefault(); pick(y);
  });
  log.addEventListener('blur', () => pick(null));

  /* ---------- watch it grow ---------- */
  function play() {
    if (calm()) return; cancelAnimationFrame(frame); picked = null; const span = Math.max(1, D.now - s.born), len = clamp(span * 90, 900, 4200), t0 = performance.now(); let shown = null;
    const run = (now) => {
      const y = Math.min(D.now, s.born + Math.floor(((now - t0) / len) * (span + 1)));
      if (y !== shown) { shown = y; draw(y); read(y); const n = (f) => D.units.reduce((k, u) => k + (f(u) ? 1 : 0), 0); const on = (u) => u[2] >= s.born && u[2] <= y, off = (u) => u[3] && u[3] >= s.born && u[3] <= y, my = (u) => u[1] === s.c; put('on', n(on)); put('off', n(off)); put('mon', n((u) => my(u) && on(u))); put('moff', n((u) => my(u) && off(u))); }
      if (y < D.now) frame = requestAnimationFrame(run); else { frame = 0; words(); draw(); setTimeout(() => { if (!frame && picked == null) read(); }, 1200); }
    };
    frame = requestAnimationFrame(run);
  }
  const put = (k, v) => document.querySelectorAll('[data-y="' + k + '"]').forEach((e) => { e.textContent = Y.n(v); });

  /* ---------- controls ---------- */
  let queued = 0; const soon = (id) => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; show(id); }); };
  $('y-slide').addEventListener('input', (e) => { s.born = +e.target.value; soon('y-slide'); });
  $('y-born').addEventListener('input', (e) => { const v = +e.target.value; if (Number.isInteger(v) && v >= D.from && v <= D.now) { s.born = v; soon('y-born'); } });
  $('y-born').addEventListener('change', (e) => { // two digits are a year too: 86 is 1986, 05 is 2005. Anything else out of range keeps the last good year and says so.
    const t = e.target.value.trim(), v = /^\d{2}$/.test(t) ? +t + (2000 + +t <= D.now ? 2000 : 1900) : +t, ok = Number.isInteger(v) && v >= D.from && v <= D.now; if (ok) s.born = v; show();
    if (!ok) $('y-msg').textContent = 'Pick a year from ' + D.from + ' to ' + D.now + '.';
  });
  $('y-in').addEventListener('change', (e) => { s.c = Math.max(0, D.countries.findIndex((c) => c.s === e.target.value)); show(); });
  $('y-kwh-r').addEventListener('input', (e) => { s.kwh = Y.fromSlide(+e.target.value); soon('y-kwh-r'); });
  $('y-ppl').addEventListener('input', (e) => { const v = +e.target.value; if (Number.isInteger(v) && v >= 1 && v <= 8) { s.people = v; s.kwh = null; soon('y-ppl'); } });
  $('y-kwh').addEventListener('input', (e) => { const v = Math.round(+e.target.value); if (v >= 1 && v <= 100000) { s.kwh = v; soon('y-kwh'); } });
  ['y-ppl', 'y-kwh'].forEach((id) => $(id).addEventListener('change', () => show()));
  addEventListener('hashchange', () => { if (location.hash !== address() && fromAddress()) { show(); play(); } });
  let wide = log.clientWidth; if (window.ResizeObserver) new ResizeObserver(() => { if (log.clientWidth !== wide && !frame) { wide = log.clientWidth; draw(); } }).observe(log);

  /* ---------- a picture to keep: the same drawing, in the page's own colors, 1080 x 1350 ---------- */
  async function picture() {
    const W = 1080, H = 1350, cv = document.createElement('canvas'), x = cv.getContext('2d'), css = getComputedStyle(document.documentElement), col = (k) => css.getPropertyValue(k).trim(), sans = '"Archivo", Helvetica, Arial, sans-serif', mono = '"Martian Mono", Menlo, monospace', disp = '"Doto", Menlo, monospace';
    if (document.fonts) await Promise.all(['640 60px ' + sans, '400 20px ' + mono, '600 20px ' + mono, '900 40px ' + disp].map((f) => document.fonts.load(f).catch(() => 0)));
    cv.width = W; cv.height = H; x.fillStyle = col('--paper'); x.fillRect(0, 0, W, H); x.textBaseline = 'alphabetic';
    const text = (t, px, py, font, c, align) => { x.font = font; x.fillStyle = col(c); x.textAlign = align || 'left'; x.fillText(t, px, py); };
    const fit = (t, wt, max, w) => { let f = max + 2; do { f -= 2; x.font = wt + ' ' + f + 'px ' + sans; } while (x.measureText(t).width > w && f > 12); return x.font; };
    text('URANOGRAPH', 64, 98, '900 40px ' + disp, '--ink'); text(String(s.born) + ' to ' + D.now, W - 64, 96, '400 22px ' + mono, '--ink-3', 'right');
    x.fillStyle = col('--ink'); x.fillRect(64, 122, W - 128, 2); const head = 'My lifetime in uranium'; text(head, 64, 204, fit(head, '640', 70, W - 128), '--ink');
    const S = 0.68, k = 1 / S, pic = Y.log({ units: D.units, born: s.born, now: D.now, country: s.c, name: D.countries[s.c].n, width: 952 * S, height: 770 * S });
    x.save(); x.translate(64, 232); x.scale(k, k); x.lineJoin = 'round';
    pic.layers.forEach((l) => { const e = log.querySelector('.y-' + l.k), st = e && getComputedStyle(e); if (!st) return; const p = new Path2D(l.d); x.globalAlpha = +st.opacity; x.lineCap = st.strokeLinecap; x.lineWidth = l.w || parseFloat(st.strokeWidth); x.strokeStyle = st.stroke; if (st.fill !== 'none') { x.fillStyle = st.fill; x.fill(p); } x.stroke(p); });
    x.globalAlpha = 1; pic.marks.forEach((m) => { x.font = (m.c === 'place' ? '400 ' : '600 ') + pic.fs + 'px ' + mono; x.textAlign = 'center'; x.lineWidth = 5; x.strokeStyle = col('--paper'); x.strokeText(m.t, m.x, m.y); x.fillStyle = col(m.c === 'me' ? '--demand' : m.c === 'year' ? '--ink' : '--ink-3'); x.fillText(m.t, m.x, m.y); });
    const bs = Y.bornSize(pic); text(String(s.born), pic.cx, pic.cy + bs * 0.33, '900 ' + bs + 'px ' + disp, '--ink', 'center'); x.restore();
    const c = D.countries[s.c], t = me.t, cells = [[t.on, 'reactors started'], [t.off, 'shut down'], t.none ? [t.kg + ' ' + t.kgU, 'of uranium for my home'] : [t.mon, 'started in' + (c.the ? ' the' : ''), c.n]], cw = (W - 128) / 3;
    x.fillStyle = col('--ink'); x.fillRect(64, 1050, W - 128, 2);
    cells.forEach(([v, l, place], i) => {
      text(v, 64 + i * cw, 1138, fit(v, '600', 88, cw - 24), i === 2 ? '--demand' : '--ink'); let one = l + (place ? ' ' + place : ''); x.font = '400 26px ' + sans;
      if (place && x.measureText(one).width > cw - 20) { text(place, 66 + i * cw, 1210, fit(place, '400', 26, cw - 20), '--ink-2'); one = l; } text(one, 66 + i * cw, 1178, fit(one, '400', 26, cw - 20), '--ink-2'); // a long country name gets a line of its own
    });
    x.fillStyle = col('--rule'); x.fillRect(64, 1236, W - 128, 1); text('One ring for every year. It bulges where reactors started.', 64, 1290, '400 24px ' + sans, '--ink-2'); text('uranograph.com/you', W - 64, 1290, '600 22px ' + mono, '--ink', 'right');
    return cv;
  }
  const flash = (b, t) => { const was = b.dataset.t || (b.dataset.t = b.textContent); b.textContent = t; setTimeout(() => { b.textContent = was; }, 1800); };
  $('y-save').addEventListener('click', async (e) => {
    const b = e.currentTarget, cv = await picture(), blob = await new Promise((r) => cv.toBlob(r, 'image/png')), name = 'uranograph-' + s.born + '.png', file = new File([blob], name, { type: 'image/png' });
    const touch = matchMedia('(pointer: coarse)').matches;
    if (touch && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (x) { /* closed by the visitor */ } return; }
    const l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 5000); flash(b, 'Saved');
  });
  $('y-copy').addEventListener('click', async (e) => {
    const b = e.currentTarget, link = location.origin + location.pathname + address(); history.replaceState(null, '', address());
    try { await navigator.clipboard.writeText(link); flash(b, 'Copied'); } catch (x) { flash(b, 'Copy it from the address bar'); }
  });
  $('y-grow').addEventListener('click', play);
  window.youPicture = picture; // for scripts/look.mjs

  /* ---------- begin: the address if it says something, else the visitor's own language settings as a first guess ---------- */
  $('y-acts').hidden = false; $('y-grow').hidden = calm();
  { const r = ((navigator.language || '').match(/-([a-z]{2})\b/i) || [])[1], c = r ? D.countries.findIndex((x) => x.i === r.toLowerCase()) : -1; if (c >= 0) s.c = c; }
  const shared = fromAddress();
  words(); draw(); fields(); read(); if (shared) play();
  if (document.fonts) document.fonts.ready.then(fitMenu);
})();
