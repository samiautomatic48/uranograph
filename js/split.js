/* The page side of Split (/play/split/): the globe, the sound, what is kept, and the calm puzzle, whose rules are in
   split-core.js. The fast mode is in chain.js. One canvas holds it all: the core being played, and the globe with every
   reactor you have lit. A core that lights shrinks into its own place on the globe. Everything is kept in this browser only. */
(function () {
  'use strict';
  const S = window.SplitCore, root = document.getElementById('sp'), about = document.getElementById('about'); if (!S || !root || !window.SplitChain) return;
  const LINK = 'https://uranograph.com/play/split/', TAU = Math.PI * 2, SIXTH = Math.PI / 3, RAD = Math.PI / 180, ROW = Math.sqrt(3) / 2;
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
  const out = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3), both = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const num = (v) => v.toLocaleString('en-US');

  /* ---------- what is kept ---------- */
  // done: marks of every lit reactor; solved: marks in the puzzle; mid: puzzles left half solved; miss: tries since the last win
  const save = { done: {}, solved: {}, sound: false, seen: {}, mid: {}, last: null, streak: 0, best: 0, spare: 0, miss: {}, day: null };
  const thing = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  function stored() { // only what makes sense: a damaged record must not stop the game
    let s = {}; try { s = thing(JSON.parse(localStorage.getItem('u.split') || '{}')); } catch (e) { /* a private window, or nothing yet */ }
    const marks = (o) => { const m = {}; for (const [k, v] of Object.entries(thing(o))) if (v >= 1 && v <= 3) m[k] = Math.floor(v); return m; }, whole = (v, top) => (Number.isInteger(v) && v > 0 ? Math.min(v, top) : 0);
    const done = marks(s.done), solved = s.solved ? marks(s.solved) : { ...done }, mid = {}, miss = {}, d = thing(s.day); // before the fast mode, everything lit was a puzzle solved
    for (const [k, v] of Object.entries(thing(s.miss))) if (whole(v, 99)) miss[k] = whole(v, 99);
    const day = Number.isInteger(d.no) && Array.isArray(d.shots) && d.shots.length <= 3 && d.shots.every((v) => Number.isInteger(v) && v >= 0) ? { no: d.no, shots: d.shots, run: whole(d.run, 9999), t: d.t > 0 && d.t < 60 ? d.t : 0 } : null;
    for (const [k, v] of Object.entries(thing(s.mid))) if (v && Array.isArray(v.turn) && v.turn.every(Number.isInteger) && v.moves > 0) mid[k] = v;
    return { done, solved, mid, miss, day, seen: thing(s.seen), sound: s.sound === true, last: typeof s.last === 'string' ? s.last : null, streak: whole(s.streak, 9999), best: whole(s.best, 9999), spare: whole(s.spare, 3) };
  }
  Object.assign(save, stored());
  const merge = () => { const s = stored(); for (const f of ['done', 'solved']) for (const [k, v] of Object.entries(s[f])) save[f][k] = Math.max(save[f][k] || 0, v); save.best = Math.max(save.best, s.best); if (fresher(s.day, save.day)) save.day = s.day; }; // played in another tab
  const dayNo = () => { const n = new Date(); return Math.max(1, Math.round((Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) - Date.UTC(2026, 11, 23)) / 864e5) + 1); }; // No. 1 was 23 December 2026
  const fresher = (a, b) => { if (!a || a.no > dayNo()) return false; return !b || b.no > dayNo() || a.no > b.no || (a.no === b.no && a.shots.length > b.shots.length); }; // a day still to come is a clock that was wrong
  const keep = () => { merge(); try { localStorage.setItem('u.split', JSON.stringify(save)); } catch (e) { /* play on without it */ } };

  /* ---------- the parts of the page ---------- */
  const ICON = {
    sound: '<path d="M3 8v4h3l4 3V5L6 8z" fill="currentColor"/><path class="on" d="M13 7.5a3.500 3.500 0 0 1 0 5M15 5a7 7 0 0 1 0 10"/><path class="off" d="m13 8 4 4m0-4-4 4"/>',
    help: '<path d="M7.500 7.800a2.600 2.600 0 1 1 3.700 2.300c-.8.4-1.200.9-1.200 1.900"/><circle cx="10" cy="14.800" r="1" fill="currentColor" stroke="none"/>',
    back: '<path d="M12.500 4.500 7 10l5.500 5.500"/>', undo: '<path d="M7 5 3.500 8.500 7 12M4 8.500h8a4 4 0 0 1 0 8H8"/>', hint: '<path d="M10 3a5 5 0 0 1 2.800 9.100V14H7.200v-1.900A5 5 0 0 1 10 3zM7.700 16.800h4.600"/>', again: '<path d="M15.500 10a5.500 5.500 0 1 1-1.700-4M14.500 2.800v3.500H11"/>',
  };
  const icon = (k) => '<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + ICON[k] + '</svg>';
  const box = el('div', 'sp__ui');
  box.innerHTML = `
    <canvas class="sp__c" id="sp-c" tabindex="0" role="application" aria-label="The game"></canvas>
    <header class="sp__top">
      <a class="sp__brand on-world" href="${root.dataset.root || '../../'}">Uranograph</a>
      <button class="sp__i on-core on-fast on-won on-day" type="button" id="sp-back" aria-label="Back to the globe">${icon('back')}</button>
      <p class="sp__name on-core on-fast"><b id="sp-name"></b><span id="sp-sub"></span></p>
      <button class="sp__i sp__snd" type="button" id="sp-snd" aria-label="Sound" aria-pressed="false">${icon('sound')}</button>
      <button class="sp__i" type="button" id="sp-help" aria-label="How to play">${icon('help')}</button>
    </header>
    <p class="sp__msg on-core on-fast" id="sp-msg"></p>
    <div class="sp__space" id="sp-space"></div>
    <div class="sp__foot on-world">
      <button class="sp__count" type="button" id="sp-list"><b id="sp-lit">0</b><span id="sp-of"></span><svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m8 5 5 5-5 5"/></svg></button><div class="sp__bar" aria-hidden="true"><i id="sp-bar"></i></div>
      <button class="sp__go" type="button" id="sp-play" disabled><b>Play</b><span id="sp-next"></span></button>
      <div class="sp__row"><button class="btn" type="button" id="sp-today" disabled>Today’s core</button><button class="btn" type="button" id="sp-puz" disabled>Puzzle</button><button class="btn" type="button" id="sp-get" hidden>Install</button></div>
    </div>
    <div class="sp__foot sp__foot--fast on-fast"><p class="sp__turns"><b id="sp-streak">0</b><span id="sp-best"></span></p><p class="sp__spare" id="sp-spare" role="img" hidden></p></div>
    <div class="sp__foot on-day">
      <p class="sp__won"><b id="sp-dsum"></b><span id="sp-dshots"></span><span id="sp-dnext"></span></p>
      <button class="sp__go" type="button" id="sp-dshare"><b>Share</b></button><div class="sp__row"><button class="btn" type="button" id="sp-donward">Play on</button></div>
    </div>
    <div class="sp__foot sp__foot--core on-core">
      <p class="sp__turns"><b id="sp-moves">0</b><span id="sp-par"></span></p>
      <button class="sp__i" type="button" id="sp-undo" aria-label="Undo">${icon('undo')}</button><button class="sp__i" type="button" id="sp-again" aria-label="Start over">${icon('again')}</button><button class="sp__i" type="button" id="sp-hint" aria-label="Hint">${icon('hint')}</button>
    </div>
    <div class="sp__foot on-won">
      <p class="sp__marks" id="sp-marks" role="img"></p><p class="sp__score" id="sp-score"></p>
      <p class="sp__won"><b id="sp-who"></b><span id="sp-what"></span><span id="sp-more"></span></p>
      <button class="sp__go" type="button" id="sp-on"><b>Next</b><span id="sp-then"></span></button>
    </div>
    <p class="vh" id="sp-say" role="status" aria-live="polite"></p>`;
  root.append(box); root.dataset.on = '1';
  const $ = (id) => document.getElementById('sp-' + id), cv = $('c'), g = cv.getContext('2d');
  let told = ''; const say = (t) => { told = t === told ? t + '\u00a0' : t; $('say').textContent = told; }; // the same words twice must still be read out

  /* ---------- colours, and a soft light drawn once ---------- */
  const css = getComputedStyle(root), col = (n, d) => css.getPropertyValue(n).trim() || d;
  const C = { bg: col('--plate', '#0B0E0A'), bg2: col('--plate-2', '#141912'), ink: col('--plate-ink', '#E8ECE2'), ink2: col('--plate-ink-2', '#A9B1A1'), ink3: col('--plate-ink-3', '#7C8476'), rule: col('--plate-rule', '#2A3026'), land: col('--plate-land', '#56614E'), blue: col('--glow-demand', '#5F9DFF'), amber: col('--glow-supply', '#FFC21A') };
  const soft = (color) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = x.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, color); r.addColorStop(0.25, color + '88'); r.addColorStop(1, color + '00'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); return c; };
  const GLOW = soft(C.blue), glow = (x, y, r, a) => { if (a <= 0.01) return; g.globalAlpha = a; g.drawImage(GLOW, x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };

  /* ---------- sound: made on the spot, off until asked for ---------- */
  let ac = null; const SCALE = [0, 2, 4, 7, 9];
  function note(step, when, len, vol, shape) {
    if (!save.sound) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { return; }
    const t = ac.currentTime + (when || 0), o = ac.createOscillator(), v = ac.createGain(), k = SCALE[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5);
    o.type = shape || 'sine'; o.frequency.value = 220 * Math.pow(2, k / 12); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol || 0.12, t + 0.008); v.gain.exponentialRampToValueAtTime(0.0001, t + (len || 0.25)); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + (len || 0.25) + 0.05);
  }
  const FONT = col('--f-display', 'monospace'); if (document.fonts && document.fonts.load) document.fonts.load('900 80px ' + FONT, '0123456789').catch(() => {});
  const buzz = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* not allowed */ } };
  const showSound = () => $('snd').setAttribute('aria-pressed', String(!!save.sound));
  $('snd').addEventListener('click', () => { save.sound = !save.sound; keep(); showSound(); note(5, 0, 0.3); note(7, 0.09, 0.4); }); showSound();

  /* ---------- the world ---------- */
  let all = [], byId = new Map(), order = [], lands = [], land = null, next = null, W = 0, H = 0, dpr = 1, screen = '', area = { x: 0, y: 0, w: 0, h: 0 }, clock = 0, last = 0, busyUntil = 0, touchedAt = 0;
  const view = { lon: 20, lat: 25, zoom: 1, toLon: 20, toLat: 25, toZoom: 1, spin: true };
  const isLit = (r) => !!save.done[r.id], // one that has closed since stays in the record, but no longer counts
    litCount = () => all.reduce((n, r) => n + (isLit(r) ? 1 : 0), 0);
  const nextOf = () => order.find((r) => !isLit(r)) || null, puzzleOf = () => (save.last && save.mid[save.last] && byId.get(save.last)) || order.find((r) => !save.solved[r.id]) || order[0];
  function globeAt() { // the globe stands in the free part of the screen
    const r = Math.min(area.w * 0.46, area.h * 0.47, 330); return { x: area.x + area.w / 2, y: area.y + area.h / 2, r: r * view.zoom };
  }
  function place(lon, lat, q) { const l = (lon - view.lon) * RAD, p = lat * RAD, p0 = view.lat * RAD, c = Math.cos(p); return [q.x + q.r * c * Math.sin(l), q.y - q.r * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * c * Math.cos(l)), Math.sin(p0) * Math.sin(p) + Math.cos(p0) * c * Math.cos(l)]; }
  function drawGlobe(a, now) {
    if (a <= 0 || !land) return; const q = globeAt(); g.save(); g.globalAlpha = a;
    const lit = new Path2D(), dim = new Path2D(); g.beginPath(); g.arc(q.x, q.y, q.r, 0, TAU); g.fillStyle = C.bg2; g.globalAlpha = a * 0.55; g.fill(); g.globalAlpha = a; g.strokeStyle = C.rule; g.lineWidth = 1; g.stroke();
    const p0 = view.lat * RAD, s0 = Math.sin(p0), c0 = Math.cos(p0), l0 = view.lon * RAD, ds = clamp(q.r / 80, 1.6, 3.6); g.beginPath();
    for (let i = 0; i < land.length; i += 3) { const d = land[i] - l0, c = land[i + 2], s = land[i + 1], z = s0 * s + c0 * c * Math.cos(d); if (z < 0.02) continue; const x = q.x + q.r * c * Math.sin(d), y = q.y - q.r * (c0 * s - s0 * c * Math.cos(d)), k = ds * (0.55 + 0.45 * z); g.rect(x - k / 2, y - k / 2, k, k); }
    g.fillStyle = C.land; g.fill();
    const dot = clamp(q.r / 95, 1.7, 4), glows = [];
    for (const r of all) { const [x, y, z] = place(r.x, r.y, q); if (z < 0.03 || (won && won.r === r && !won.landed && !won.was)) continue; r.sx = x; r.sy = y; r.sz = z; const p = isLit(r) ? lit : dim; p.moveTo(x + dot, y); p.arc(x, y, dot * (isLit(r) ? 1 : 0.72), 0, TAU); if (isLit(r)) glows.push([x, y, z]); }
    g.fillStyle = C.amber; g.globalAlpha = a * 0.8; g.fill(dim); glows.forEach(([x, y, z]) => glow(x, y, dot * 6, a * 0.5 * z)); g.globalAlpha = a; g.fillStyle = '#DCE9FF'; g.fill(lit);
    const mark = screen === 'world' && next; if (mark && next.sz > 0.03) { const [x, y, z] = place(next.x, next.y, q); if (z > 0.03) { const t = calm.matches ? 0.5 : (now / 1600) % 1; g.strokeStyle = C.ink; g.lineWidth = 1.5; g.globalAlpha = a; g.beginPath(); g.arc(x, y, dot + 4, 0, TAU); g.stroke(); g.globalAlpha = a * (1 - t); g.beginPath(); g.arc(x, y, dot + 4 + 16 * t, 0, TAU); g.stroke(); } }
    g.restore();
  }
  const face = (r, zoom, now) => { let d = ((r.lon - view.lon + 540) % 360) - 180; view.toLon = view.lon + d; view.toLat = clamp(r.lat * 0.75, -40, 42); view.toZoom = zoom || 1; view.spin = false; if (now || calm.matches) { view.lon = view.toLon; view.lat = view.toLat; view.zoom = view.toZoom; } };

  /* ---------- the core ---------- */
  let L = null, R = null, turn = [], ang = [], shine = [], litAt = [], T = null, moves = 0, lastAtom = -1, past = [], helped = false, won = null, cursor = -1, keysUsed = false, opened = 0;
  const facing = () => turn.map((t) => ((t % 6) + 6) % 6); // `turn` keeps counting past a full circle, either way, so the picture turns the short way
  const core = { x: 0, y: 0, c: 40 };
  function fitCore() { if (!L) return; core.cx = area.x + area.w / 2; core.cy = area.y + area.h / 2; const pad = 18, w = area.w - pad * 2, h = area.h - 16; core.c = Math.min(w / L.W, h / ((L.H - 1) * ROW + 1), 66); core.x = area.x + area.w / 2 - ((L.W - 1) * core.c) / 2; core.y = area.y + area.h / 2 - ((L.H - 1) * ROW * core.c) / 2; }
  const px = (x) => core.x + (x * core.c) / 2, py = (y) => core.y + y * ROW * core.c;
  const RULE = { water: 'Water stops a neutron after two cells.', boiling: 'Boiling water stops a neutron after three cells.', heavy: 'Heavy water lets neutrons fly further.', graphite: 'Graphite lets neutrons fly further.', fast: 'Fast neutrons go straight through atoms.' };
  const TYPE = { water: 'water', boiling: 'boiling water', heavy: 'heavy water', graphite: 'graphite', fast: 'fast' };

  function open(r) {
    R = r; L = S.make(r.id, r.mw, r.type); L.par = r.aim || L.par; const n = L.atoms.length, old = save.mid[r.id] && save.mid[r.id].turn.length === n ? save.mid[r.id] : null;
    turn = old ? old.turn.slice() : L.atoms.map(() => 0); moves = old ? old.moves : 0; helped = old ? !!old.helped : false; past = []; lastAtom = -1; won = null; cursor = -1; ang = turn.slice(); shine = L.atoms.map(() => 0); litAt = L.atoms.map(() => Infinity); T = null;
    $('name').textContent = r.name; $('sub').textContent = r.country + ' · ' + num(r.mw) + ' MW · ' + TYPE[L.kind];  opened = clock; go('core'); retrace(250); count(); tell();
    cv.setAttribute('aria-label', r.name + ', ' + n + ' atoms. Arrow keys choose an atom, Enter turns it.'); say(r.name + ', ' + r.country + '. ' + n + ' atoms.');
  }
  function tell() { // one line, and only the one that is needed now
    const s = save.seen, m = !s.turn ? 'Tap an atom to turn it.' : !s.first ? 'Blue atoms have split. Split the rest.' : !s[L.kind] ? RULE[L.kind] : !s.wall && L.walls.length ? 'Pale blocks swallow neutrons.' : RULE[L.kind]; $('msg').textContent = m;
  }
  function count() {
    $('moves').textContent = moves; $('par').textContent = (moves === 1 ? 'turn' : 'turns') + ', aim for ' + L.par; $('undo').disabled = !past.length; $('again').disabled = !moves; if (document.activeElement && document.activeElement.disabled) cv.focus({ preventScroll: true });
    delete save.mid[R.id]; if (moves) { save.mid[R.id] = { turn: facing(), moves, helped }; save.last = R.id; const k = Object.keys(save.mid); if (k.length > 40) delete save.mid[k[0]]; } else if (save.last === R.id) save.last = null; keep();
  }
  const WAY = ['right', 'lower right', 'lower left', 'left', 'upper left', 'upper right'], MEET = { atom: 'to an atom', block: 'to a block', edge: 'to the edge', nothing: 'to nothing' };
  const tellAtom = (i) => (T.lit.has(i) ? 'Split. ' : 'Not split. ') + S.turned(L.atoms[i], facing()[i]).map((d) => WAY[d] + ' ' + MEET[S.meets(L, i, d)]).join(', ') + '.';
  function retrace(wait) {
    const before = T ? T.lit : new Map(); T = S.trace(L, facing()); const fresh = [...T.lit].filter(([i]) => !before.has(i)), from = fresh.length ? Math.min(...fresh.map((f) => f[1])) : 0;
    litAt = L.atoms.map((a, i) => (!T.lit.has(i) ? Infinity : before.has(i) ? Math.min(litAt[i], clock) : clock + (calm.matches ? 0 : wait + (T.lit.get(i) - from) * 75)));
    if (before.size) fresh.forEach(([i, k]) => note(4 + (k % 11), (wait + (k - from) * 75) / 1000, 0.35, 0.07));
    busyUntil = clock + wait + 1500; return fresh.length;
  }
  function spin(i, by, hint) {
    if (screen !== 'core' || won || i < 0) return; touchedAt = clock;
    if (i !== lastAtom || hint) { past.push({ turn: turn.slice(), moves, helped }); moves++; } lastAtom = hint ? -1 : i;
    turn[i] += by; note(L.atoms[i].arms.length, 0, 0.09, 0.05, 'triangle'); buzz(7); save.seen.turn = 1; retrace(130); count(); tell(); say((keysUsed ? tellAtom(i) + ' ' : '') + T.lit.size + ' of ' + L.atoms.length + ' split');
    if (T.done) win();
  }
  function undo() { const p = past.pop(); if (!p || won) return; turn = p.turn.map((t, i) => turn[i] - ((((turn[i] - t) % 6) + 6) % 6)); moves = p.moves; helped = p.helped; lastAtom = -1; retrace(130); count(); say('Undone'); }
  function again() { if (won || !moves) return; past.push({ turn: turn.slice(), moves, helped }); turn = turn.map((t) => t - (((t % 6) + 6) % 6)); moves = 0; helped = false; lastAtom = -1; retrace(130); count(); say('Started over'); }
  function hint() { if (won || !L) return; const i = S.hint(L, facing()); if (i < 0) return; const by = S.fix(L, facing(), i); helped = true; cursor = i; flash = { i, at: clock }; spin(i, by, true); }
  let flash = null;

  /* ---------- solved: the chain runs, then the core shrinks into its place on the globe ---------- */
  function win() {
    const steps = Math.max(...T.lit.values()), pace = calm.matches ? 0 : clamp(1300 / (steps + 1), 55, 120), marks = S.stars(moves, L.par, helped);
    won = { r: R, at: clock + (calm.matches ? 0 : 380), pace, steps, landed: false, marks }; won.fly = won.at + pace * (steps + 1) + (calm.matches ? 900 : 520); won.end = won.fly + (calm.matches ? 1 : 1150);
    for (let k = 0; k <= steps; k++) note(5 + (k % 12), (won.at - clock + k * pace) / 1000, 0.45, 0.09); [5, 7, 9, 12].forEach((k, j) => note(k, (won.fly - clock + 700) / 1000 + j * 0.05, 1.3, 0.07)); buzz([12, 60, 12, 60, 24]);
    if (save.seen[L.kind] && L.walls.length) save.seen.wall = 1; if (save.seen.first) save.seen[L.kind] = 1; save.seen.first = 1; delete save.mid[R.id]; if (save.last === R.id) save.last = null; save.solved[R.id] = Math.max(save.solved[R.id] || 0, marks);
    light(R, marks, moves + (moves === 1 ? ' turn' : ' turns') + (moves < L.par ? ', ' + (L.par - moves) + ' under' : moves === L.par ? ', on target' : ', aim for ' + L.par), ''); upNext = puzzleOf(); $('then').textContent = upNext.name + ', ' + upNext.country; $('on').disabled = false;
  }
  let upNext = null;
  function light(r, marks, score, extra) { // a reactor lights: the record, and the words under the globe
    const first = !isLit(r); save.done[r.id] = Math.max(save.done[r.id] || 0, marks); keep(); busyUntil = won.end + 3000; won.was = !first;
    const mine = all.filter((x) => x.country === r.country), lit = mine.filter(isLit).length, n = litCount(); next = upNext = nextOf();
    $('who').textContent = r.name + ' is lit'; $('what').textContent = num(r.mw) + ' MW' + (r.year ? ' · running since ' + r.year : ''); $('more').textContent = extra && !(first && lit === mine.length) ? extra : (lit === mine.length ? r.country + ' is fully lit' + (mine.length > 1 ? ', all ' + mine.length : '') : r.country + ' ' + lit + ' of ' + mine.length);
    $('marks').innerHTML = [1, 2, 3].map((k) => '<i' + (k <= marks ? ' class="is-on"' : '') + '></i>').join(''); $('marks').setAttribute('aria-label', marks + ' of 3 marks'); $('score').textContent = score;
    $('then').textContent = next ? next.name + ', ' + next.country : 'Every reactor is lit'; $('on').disabled = !next;
    say(r.name + ' is lit. ' + score + '. ' + (first ? n + ' of ' + all.length + ' reactors.' : ''));
  }

  /* ---------- the fast mode, and today's core ---------- */
  const chain = window.SplitChain({
    g, C, $, save, clamp, mix, out, calm, num, note, buzz, say, glow, keep, font: FONT, canvas: cv, area: () => area, clock: () => clock, go: (to) => { won = null; opened = clock; go(to); },
    won(r, marks, score, extra) { won = { r, at: clock, fly: clock + (calm.matches ? 500 : 420), landed: false, marks, fast: true }; won.end = won.fly + (calm.matches ? 1 : 850); [5, 7, 9, 12].forEach((k, j) => note(k, (won.end - clock - 120) / 1000 + j * 0.05, 1.1, 0.07)); light(r, marks, score, extra); },
    record(r, marks) { save.done[r.id] = Math.max(save.done[r.id] || 0, marks); keep(); },
    keepDay() { save.day = { no: today.no, shots: today.shots.slice(), run: today.run, t: today.t }; keep(); }, dayDone: () => showDay(),
  });
  cv.chain = chain; // so that a check from outside can see the state of play
  let today = null; // the same core and the same start for everyone, new at midnight where the player is
  function dayCore() {
    const no = dayNo(), pool = all.filter((r) => r.mw >= 850).sort((a, b) => (a.id < b.id ? -1 : 1)), r = pool[Math.floor(S.dice('today' + no)() * pool.length)], old = save.day;
    today = { no, r, p: window.ChainCore.plan(r.id, r.mw, r.type, 40 + ((no * 7) % 24)), shots: old && old.no === no ? old.shots.slice() : [], t: old && old.no === no ? old.t : 0, run: old ? (old.no === no ? old.run : old.no === no - 1 && old.shots.length === 3 ? old.run + 1 : 1) : 1 }; return today;
  }
  const playDay = () => { dayCore(); if (today.shots.length < 3) chain.openDay(today); else showDay(); }, sum = (l) => l.reduce((a, b) => a + b, 0);
  function showDay() {
    if (!today) dayCore(); won = null; go('day'); face(today.r, 1.25); const h = new Date(), left = Math.max(1, Math.ceil((new Date(h.getFullYear(), h.getMonth(), h.getDate() + 1) - h) / 36e5));
    $('dsum').textContent = sum(today.shots) + ' of ' + 3 * today.p.n + ' split'; $('dshots').textContent = today.r.name + ' · ' + today.shots.join(' + ') + (today.run > 1 ? ' · day ' + today.run + ' in a row' : ''); $('dnext').textContent = dayNo() !== today.no ? 'A new core is ready' : 'Next core in ' + left + (left === 1 ? ' hour' : ' hours'); say('Today’s core: ' + sum(today.shots) + ' of ' + 3 * today.p.n + ' split.');
  }
  const dayText = () => 'Split, core ' + today.no + ': ' + today.r.name + '\n' + today.shots.map((v) => { const k = Math.round((v / today.p.n) * 6); return '🟦'.repeat(k) + '⬛'.repeat(6 - k) + ' ' + v; }).join('\n') + '\n' + sum(today.shots) + ' of ' + 3 * today.p.n;

  /* ---------- drawing the core ---------- */
  const hex = (x, y, r) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * SIXTH + Math.PI / 6; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); };
  function vessel() { const c = core.c, x0 = px(0) - c * 0.62, x1 = px(2 * (L.W - 1)) + c * 0.62, y0 = py(0) - c * 0.62, y1 = py(L.H - 1) + c * 0.62, r = Math.min((x1 - x0) / 2, (y1 - y0) / 2) * 0.82; g.beginPath(); g.roundRect ? g.roundRect(x0, y0, x1 - x0, y1 - y0, r) : g.rect(x0, y0, x1 - x0, y1 - y0); }
  function drawCore(a, k, now) {
    if (!L || a <= 0) return; const c = core.c, warm = won ? out((now - won.at) / (won.pace * (won.steps + 1) + 200)) : 0; g.save(); g.globalAlpha = a;
    if (k) { g.translate(k.x, k.y); g.scale(k.s, k.s); g.translate(-core.cx, -core.cy); }
    vessel(); g.fillStyle = C.bg2; g.fill(); if (warm > 0) { g.globalAlpha = a * 0.2 * warm; g.fillStyle = C.blue; g.fill(); g.globalAlpha = a; } g.strokeStyle = C.rule; g.lineWidth = 2; g.stroke();
    g.fillStyle = C.rule; g.beginPath(); for (const [x, y] of L.cells) { const s = clamp(c * 0.05, 1.2, 2.2); g.moveTo(px(x) + s, py(y)); g.arc(px(x), py(y), s, 0, TAU); } g.fill();
    for (const [x, y] of L.walls) { hex(px(x), py(y), c * 0.4); g.fillStyle = '#5B6353'; g.fill(); hex(px(x), py(y), c * 0.27); g.fillStyle = '#474E40'; g.fill(); }
    // the ways neutrons fly, from every atom that has split
    const move = calm.matches ? 0.5 : (now / 900) % 1; g.lineCap = 'round';
    for (const ray of T ? T.rays : []) {
      const i = ray.from, A = L.atoms[i]; if (now < litAt[i] || Math.abs(ang[i] - turn[i]) > 0.02) continue; const dir = ray.d * SIXTH, ux = Math.cos(dir), uy = Math.sin(dir), x = px(A.x), y = py(A.y), r0 = c * 0.34, reach = ray.end === 'atom' ? ray.len * c - c * 0.33 : ray.end === 'wall' ? ray.len * c - c * 0.42 : (ray.len - (ray.end === 'out' ? 0.4 : -0.15)) * c, grow = out((now - litAt[i]) / 170), r1 = mix(r0, reach, grow), good = ray.end === 'atom' || (ray.met.length && L.kind === 'fast');
      if (r1 <= r0) continue; if (good) { g.strokeStyle = C.blue; g.lineWidth = c * 0.075; g.globalAlpha = a * 0.9; g.beginPath(); g.moveTo(x + ux * r0, y + uy * r0); g.lineTo(x + ux * r1, y + uy * r1); g.stroke(); } else { const f = g.createLinearGradient(x + ux * r0, y + uy * r0, x + ux * (r1 + 1), y + uy * (r1 + 1)); f.addColorStop(0, C.blue + 'AA'); f.addColorStop(1, C.blue + (ray.end === 'wall' ? '55' : '00')); g.strokeStyle = f; g.lineWidth = c * 0.05; g.globalAlpha = a; g.beginPath(); g.moveTo(x + ux * r0, y + uy * r0); g.lineTo(x + ux * r1, y + uy * r1); g.stroke(); }
      if (grow >= 1 && !won) { const m = mix(r0, r1, (move + i * 0.37 + ray.d * 0.19) % 1), fade = good ? 1 : 1 - (m - r0) / Math.max(1, r1 - r0); g.globalAlpha = a * fade; g.fillStyle = C.ink; g.beginPath(); g.arc(x + ux * m, y + uy * m, c * 0.055, 0, TAU); g.fill(); }
      g.globalAlpha = a;
    }
    L.atoms.forEach((A, i) => { // the atoms, over the tracks
      const x = px(A.x), y = py(A.y), s = shine[i], pop = 1 + 0.18 * Math.max(0, 1 - Math.abs(now - litAt[i] - 60) / 130) + (won ? 0.3 * Math.max(0, 1 - Math.abs(now - won.at - T.lit.get(i) * won.pace) / 140) : 0), r = c * 0.3 * pop;
      glow(x, y, c * (0.95 + (won ? 0.5 * warm : 0)), a * (0.42 + 0.3 * warm) * s); g.globalAlpha = a;
      const armC = s > 0.5 ? '#DCE9FF' : C.amber; g.strokeStyle = armC; g.fillStyle = armC; g.lineWidth = c * 0.085;
      for (const d of A.arms) { const t = (d + ang[i]) * SIXTH, ux = Math.cos(t), uy = Math.sin(t); g.beginPath(); g.moveTo(x + ux * r * 0.55, y + uy * r * 0.55); g.lineTo(x + ux * c * 0.4, y + uy * c * 0.4); g.stroke(); g.beginPath(); g.arc(x + ux * c * 0.42, y + uy * c * 0.42, c * 0.075, 0, TAU); g.fill(); }
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = '#2B2208'; g.fill(); if (s > 0) { g.globalAlpha = a * s; g.fillStyle = C.blue; g.fill(); g.globalAlpha = a; } g.lineWidth = Math.max(1.5, c * 0.045); g.strokeStyle = armC; g.stroke();
      for (const d of A.arms) { const t = (d + ang[i]) * SIXTH; g.lineWidth = c * 0.085; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r); g.stroke(); }
      if (!i) { g.strokeStyle = C.ink; g.lineWidth = Math.max(1.5, c * 0.04); g.beginPath(); g.arc(x, y, r + c * 0.09, 0, TAU); g.stroke(); } // the first neutron lands here
      if (won) { const w = (now - won.at - T.lit.get(i) * won.pace) / 480; if (w > 0 && w < 1) { g.globalAlpha = a * (1 - w); g.strokeStyle = '#DCE9FF'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r + c * 1.1 * out(w), 0, TAU); g.stroke(); g.globalAlpha = a; } }
      if ((keysUsed && cursor === i) || (flash && flash.i === i && now - flash.at < 900)) { g.strokeStyle = C.amber; g.lineWidth = 2; g.beginPath(); g.arc(x, y, c * 0.56, 0, TAU); g.stroke(); }
    });
    g.restore();
  }

  /* ---------- the clock ---------- */
  function frame(t) {
    requestAnimationFrame(frame); if (document.hidden) { last = t; return; } const idle = screen !== 'fast' && t > busyUntil && t - touchedAt > 4000; if (idle && t - last < 32) return; // half speed when nothing is happening
    if (calm.matches && idle && t - last < 250) return; const dt = Math.min(60, t - last); last = t; clock = t; const ease = 1 - Math.exp(-dt / 55), slow = 1 - Math.exp(-dt / 260);
    ang = ang.map((v, i) => (Math.abs(turn[i] - v) < 0.01 || calm.matches ? turn[i] : v + (turn[i] - v) * ease)); shine = shine.map((v, i) => { const to = t >= litAt[i] ? 1 : 0; return Math.abs(to - v) < 0.02 ? to : v + (to - v) * ease; });
    if (view.spin && screen === 'world' && !calm.matches && !drag) { view.lon += dt * 0.004; view.toLon = view.lon; } else if (!drag) { view.lon += (view.toLon - view.lon) * slow; view.lat += (view.toLat - view.lat) * slow; } view.zoom += (view.toZoom - view.zoom) * slow;
    if (won && !won.turned && t > won.at) { won.turned = true; face(won.r, 1.55, true); } if (won && !won.landed && t >= won.fly + (won.end - won.fly) * 0.86) { won.landed = true; won.lit = t; } if (screen === 'fast' && !document.querySelector('.sp dialog[open]')) chain.step(dt, t); if (won && (screen === 'core' || screen === 'fast') && t >= won.fly) go('won');
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    if (screen === 'core') { const a = calm.matches ? 1 : out((t - opened) / 320), s = mix(0.94, 1, a); drawCore(a, a < 1 ? { x: core.cx, y: core.cy, s } : null, t); }
    else if (screen === 'fast') { const a = calm.matches ? 1 : out((t - opened) / 260), c = chain.centre(); chain.draw(a, a < 1 ? { x: c.x, y: c.y, s: mix(0.95, 1, a) } : null, t); }
    else if (won) {
      const f = clamp((t - won.fly) / (won.end - won.fly), 0, 1), q = globeAt(), [x, y] = place(won.r.x, won.r.y, q), e = both(f); drawGlobe(out(f * 1.6), t);
      const c = won.fast ? chain.centre() : { x: core.cx, y: core.cy }; if (f < 0.9) (won.fast ? chain.draw : drawCore)(1 - clamp((f - 0.6) / 0.3, 0, 1), { x: mix(clamp(c.x, 0, W), x, e), y: mix(clamp(c.y, 0, H), y, e), s: mix(1, 0.015, e) }, t);
      if (won.landed) { const w = (t - won.lit) / 1100; if (w < 1) { glow(x, y, 26 + 60 * out(w), 1 - w); g.strokeStyle = '#DCE9FF'; g.lineWidth = 2; g.globalAlpha = 1 - w; g.beginPath(); g.arc(x, y, 6 + 70 * out(w), 0, TAU); g.stroke(); g.globalAlpha = 1; } glow(x, y, 20, 0.7); }
    } else drawGlobe(1, t);
  }

  /* ---------- moving between the globe and a core ---------- */
  function go(to) { // a core is a step in the browser's history, so its own Back leads to the globe
    const from = screen; if (from === 'fast' && to !== 'fast' && to !== 'won') chain.leave(); screen = to; if (to !== 'world' && !(history.state && history.state.split)) history.pushState({ split: 1 }, ''); root.dataset.screen = to; root.toggleAttribute('data-quick', !!(won && won.fast)); box.querySelectorAll('[class*="on-"]').forEach((n) => { n.hidden = !n.classList.contains('on-' + to); }); measure(); busyUntil = clock + 2500;
    if (to === 'world') { won = null; const n = litCount(); $('lit').textContent = n; $('of').textContent = 'of ' + all.length + ' reactors lit'; $('bar').style.width = (100 * n) / Math.max(1, all.length) + '%'; next = nextOf(); offer(); dayCore(); $('today').disabled = $('puz').disabled = false; $('today').textContent = today.shots.length === 3 ? 'Today ' + sum(today.shots) + '/' + 3 * today.p.n : 'Today’s core'; if (next && (n || from)) face(next, 1, !from); else view.spin = true; view.toZoom = 1; }
    if (from && document.activeElement && (to === 'won' || document.activeElement.closest('[hidden]'))) (to === 'won' ? $('on') : to === 'day' ? $('dshare') : to === 'core' || to === 'fast' ? cv : $('play')).focus({ preventScroll: true });
  }
  function offer() { $('play').disabled = !next; $('play').firstChild.textContent = !next ? 'All lit' : isLit(next) ? 'Play again' : 'Play'; $('next').textContent = next ? next.name + ', ' + next.country : ''; }
  function measure() {
    const b = root.getBoundingClientRect(), s = $('space').getBoundingClientRect(); W = b.width; H = b.height; dpr = Math.min(2.5, window.devicePixelRatio || 1); const w = Math.round(W * dpr), h = Math.round(H * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    area = { x: s.left - b.left, y: s.top - b.top, w: s.width, h: s.height }; if (!won || screen === 'core') fitCore(); if (!won || screen === 'fast') chain.fit();
  }
  if (window.ResizeObserver) { const ro = new ResizeObserver(measure); ro.observe(root); ro.observe($('space')); } else addEventListener('resize', measure);

  /* ---------- hands ---------- */
  let drag = null;
  const atomAt = (x, y) => { let best = -1, d = core.c * 0.62; L.atoms.forEach((A, i) => { const k = Math.hypot(px(A.x) - x, py(A.y) - y); if (k < d) { d = k; best = i; } }); return best; };
  cv.addEventListener('pointerdown', (e) => {
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; keysUsed = false; touchedAt = clock;
    if (screen === 'fast') { try { cv.setPointerCapture(e.pointerId); } catch (err) { /* the finger has gone */ } if (e.isPrimary !== false) chain.down(x, y, e.pointerId, e.pointerType === 'mouse'); return; }
    if (screen === 'won' && won && won.fast) { onward(); if (screen === 'fast') chain.ignore(e.pointerId); return; } // tap anywhere for the next one
    if (screen === 'core') { const i = atomAt(x, y); if (i >= 0) spin(i, e.button === 2 ? -1 : 1); return; }
    drag = { x, y, lon: view.lon, lat: view.lat, far: 0, id: e.pointerId }; try { cv.setPointerCapture(e.pointerId); } catch (err) { /* the finger has gone */ }
  });
  cv.addEventListener('pointermove', (e) => { if (screen === 'fast') { const b = cv.getBoundingClientRect(); chain.moved(e.clientX - b.left, e.clientY - b.top, e.pointerId, e.pointerType === 'mouse'); return; } if (!drag || drag.id !== e.pointerId) return; const b = cv.getBoundingClientRect(), dx = e.clientX - b.left - drag.x, dy = e.clientY - b.top - drag.y, k = 57 / globeAt().r; drag.far = Math.max(drag.far, Math.hypot(dx, dy)); touchedAt = clock; if (drag.far > 6) { view.lon = view.toLon = drag.lon - dx * k; view.lat = view.toLat = clamp(drag.lat + dy * k, -80, 80); view.spin = false; } });
  const up = (e) => {
    if (screen === 'fast') { const b = cv.getBoundingClientRect(); if (e.type === 'pointercancel') chain.drop(); else chain.up(e.clientX - b.left, e.clientY - b.top, e.pointerId); return; }
    if (!drag || drag.id !== e.pointerId) return; const d = drag; drag = null; if (d.far > 6 || screen !== 'world' || e.type === 'pointercancel') return;
    let best = null, k = 26; all.forEach((r) => { if (r.sz > 0.1) { const m = Math.hypot(r.sx - d.x, r.sy - d.y) - (isLit(r) ? 0 : 4); if (m < k) { k = m; best = r; } } }); if (best) { next = best; offer(); face(best, 1.25); say(best.name + ', ' + best.country); }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', (e) => { if (screen === 'fast' && e.pointerType === 'mouse' && !e.buttons) chain.drop(); }); cv.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('keydown', (e) => {
    const on = e.target.closest ? e.target.closest('dialog, a, button') : null; if (on && (on.tagName === 'DIALOG' || on.closest('dialog') || !(/^Arrow|^Escape/.test(e.key)))) return;
    const way = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]; if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (screen === 'fast') { if (e.key === 'Escape') home(); else if (!chain.key(e, way)) return; }
    else if (screen === 'core') {
      if (way) { keysUsed = true; if (cursor < 0) cursor = 0; else { const A = L.atoms[cursor]; let best = -1, d = 1e9; L.atoms.forEach((B, i) => { const dx = (B.x - A.x) / 2, dy = (B.y - A.y) * ROW, f = dx * way[0] + dy * way[1], s = Math.abs(dx * way[1]) + Math.abs(dy * way[0]); if (i !== cursor && f > 0.2 && f + s * 2 < d) { d = f + s * 2; best = i; } }); if (best >= 0) cursor = best; } say(tellAtom(cursor)); }
      else if (e.key === 'Enter' || e.key === ' ') { keysUsed = true; if (cursor < 0) cursor = 0; spin(cursor, e.shiftKey ? -1 : 1); } else if (e.key === 'u') undo(); else if (e.key === 'h') hint(); else if (e.key === 'Escape') home(); else return;
    } else if (screen === 'world' && way) { view.spin = false; view.toLon += way[0] * 18; view.toLat = clamp(view.toLat - way[1] * 12, -80, 80); } else return;
    touchedAt = clock; e.preventDefault();
  });
  $('undo').addEventListener('click', undo); $('again').addEventListener('click', again); $('hint').addEventListener('click', hint);
  const home = () => { if (history.state && history.state.split) history.back(); else go('world'); }; addEventListener('popstate', () => { if (screen && screen !== 'world' && !(history.state && history.state.split)) go('world'); });
  $('back').addEventListener('click', home); $('donward').addEventListener('click', () => { if (next) chain.open(next); }); $('play').addEventListener('click', () => { if (next) chain.open(next); }); $('puz').addEventListener('click', () => open(puzzleOf())); $('today').addEventListener('click', playDay);
  function onward() { if (!won || !upNext || clock < won.fly + (won.fast ? 450 : 700)) return; if (won.fast) chain.open(upNext); else open(upNext); } $('on').addEventListener('click', onward); // a late tap meant for the board must not skip the win

  /* ---------- the list of every reactor, by country ---------- */
  const sheet = (title) => { const d = el('dialog', 'sp__sheet'), top = el('div', 'sp__sheettop'), shut = el('button', 'btn', 'Close'); shut.type = 'button'; shut.addEventListener('click', () => d.close()); top.append(el('h2', '', title), shut); d.append(top); d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); d.setAttribute('aria-label', title); root.append(d); return d; };
  let list = null, help = null;
  $('list').addEventListener('click', () => {
    if (list) list.remove(); list = sheet('All reactors'); if (litCount()) { const b = el('button', 'btn', 'Share'); b.type = 'button'; b.addEventListener('click', () => shareIt(b, 'I have lit ' + litCount() + ' of the world’s ' + all.length + ' nuclear reactors in Split.', LINK)); list.querySelector('.btn').before(b); } const by = new Map(); all.forEach((r) => { if (!by.has(r.country)) by.set(r.country, []); by.get(r.country).push(r); });
    [...by].sort((a, b) => a[0].localeCompare(b[0])).forEach(([c, l]) => {
      const n = l.filter(isLit).length, d = el('details', 'sp__land'), s = el('summary'); s.append(el('b', '', c), el('span', n === l.length ? 'is-all' : '', n + ' of ' + l.length)); d.append(s);
      d.addEventListener('toggle', () => { if (!d.open || d.children.length > 1) return; const u = el('ul'); l.slice().sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })).forEach((r) => { const li = el('li'), b = el('button'); b.type = 'button'; b.append(el('i', isLit(r) ? 'is-on' : ''), el('b', '', r.name), el('span', '', num(r.mw) + ' MW')); b.setAttribute('aria-label', r.name + ', ' + num(r.mw) + ' MW, ' + (isLit(r) ? 'lit' : 'not lit')); b.addEventListener('click', () => { list.close(); chain.open(r); }); li.append(b); u.append(li); }); d.append(u); });
      list.append(d);
    }); list.showModal();
  });
  $('help').addEventListener('click', () => { if (!help) { help = sheet('How to play'); if (about) { help.append(about); about.hidden = false; } } help.showModal(); });

  /* ---------- sharing, and keeping it on the phone ---------- */
  async function shareIt(b, text, link) {
    const on = b.querySelector('b') || b, was = on.textContent; try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Split', text, url: link }); else { await navigator.clipboard.writeText(text + '\n' + link); on.textContent = 'Copied'; setTimeout(() => { on.textContent = was; }, 1800); } } catch (e) { /* closed without sharing */ }
  }
  $('dshare').addEventListener('click', () => shareIt($('dshare'), dayText(), LINK + '?today'));
  let ask = null; addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; $('get').hidden = false; });
  $('get').addEventListener('click', async () => { if (!ask) return; ask.prompt(); await ask.userChoice.catch(() => 0); ask = null; $('get').hidden = true; });
  if (/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone && about) about.prepend(el('p', 'sp__keep', 'Keep it on your phone: tap Share, then Add to Home Screen.'));

  /* ---------- start ---------- */
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (screen === 'fast') chain.rest(); keep(); } });
  addEventListener('storage', (e) => { if (e.key === 'u.split' && e.newValue) { const mine = { done: save.done, solved: save.solved, best: save.best, day: save.day }; Object.assign(save, stored(), mine); merge(); showSound(); if (screen === 'world') go('world'); } });
  fetch((root.dataset.root || '../../') + 'data/split.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => {
    lands = d.lands; const seen = new Map();
    all = d.reactors.map(([id, name, c, lat, lon, type, mw, year, aim, goal], place) => { const at = lat.toFixed(1) + ',' + lon.toFixed(1), k = seen.get(at) || 0; seen.set(at, k + 1); const t = k * 2.4, s = 0.85 * Math.sqrt(k); return { id, name, country: lands[c], lat, lon, x: lon + (Math.cos(t) * s) / Math.max(0.3, Math.cos(lat * RAD)), y: lat + Math.sin(t) * s, type, mw, year, aim, goal, place }; }); // units on one site stand side by side
    order = all; byId = new Map(all.map((r) => [r.id, r])); land = new Float32Array((d.land.length / 2) * 3); for (let i = 0, j = 0; i < d.land.length; i += 2, j += 3) { const p = d.land[i + 1] * RAD; land[j] = d.land[i] * RAD; land[j + 1] = Math.sin(p); land[j + 2] = Math.cos(p); }
    go('world'); const ask = new URLSearchParams(location.search), card = byId.get(ask.get('level')), puz = byId.get(ask.get('puzzle')); if (ask.has('today')) playDay(); else if (card) chain.open(card); else if (puz) open(puz); requestAnimationFrame(frame);
  }).catch(() => { root.dataset.screen = 'lost'; $('say').textContent = 'The reactors did not load.'; const p = el('p', 'sp__lost', 'The reactors did not load. Check your connection and try again.'); root.append(p); });
})();
