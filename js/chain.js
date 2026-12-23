/* The fast mode of Split (/play/split/): what the player sees and touches. The rules are in chain-core.js; the globe, the
   sound and what is kept are in split.js, which hands them over as `A`. Hold an atom to aim, let go to split it. */
window.SplitChain = function (A) {
  'use strict';
  const K = window.ChainCore, S = window.SplitCore, { g, C, $, save, clamp, mix, out, calm } = A, TAU = Math.PI * 2, PALE = '#DCE9FF', DARK = '#2B2208';
  const RULES = { rods: 'Rods swallow neutrons.', soak: 'Grey blocks swallow one neutron each.', walls: 'These walls bounce neutrons back.', still: 'Graphite: the atoms only turn.', rise: 'Boiling water: the atoms rise.', heavy: 'Heavy water: neutrons fly further.', fast: 'Fast: neutrons go straight through.', breathe: 'Wait until they crowd together.', bundles: 'Atoms move in bundles.' };
  const HOW = matchMedia('(hover: hover) and (pointer: fine)').matches ? ' Point to aim, click to split.' : ' Hold to aim, let go to split.';
  // each way of moving, and each unusual kind of reactor, has a look of its own
  const TINT = { drift: '#141912', swirl: '#0F1A1A', breathe: '#1A1520', lanes: '#1B180E', bundles: '#131720', rings: '#0E1724' }, KINDS = { boiling: ['#0E1B18', 14], heavy: ['#11142A', 14], graphite: ['#1B1B19', 4], fast: ['#221511', 9] };
  // ph: aim, run, save (short, and a spare neutron can still be used), lost, won, done (today's three shots), left. `day` holds today's core while it is played, else null.
  let R = null, p = null, sim = null, ph = '', goal = 0, seed = 0, day = null, began = 0, ended = 0, hand = null, aim = -1, near = [], nearAt = 0, cursor = -1, keys = false, shake = 0, reached = 0, slow = 1, slowFor = 0, bits = [], seen = 0, quick = false, holdOff = null;
  const box = { x: 0, y: 0, s: 1 };
  const fit = () => { if (!p) return; const a = A.area(); box.s = Math.max(0.5, Math.min((a.w - 24) / p.W, (a.h - 14) / p.H, 9)); box.x = a.x + (a.w - p.W * box.s) / 2; box.y = a.y + (a.h - p.H * box.s) / 2; };
  const X = (x) => box.x + x * box.s, Y = (y) => box.y + y * box.s, plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const timed = () => !!day || (R && R.place >= 4), rescue = () => (keys || calm.matches ? 9000 : 2800);

  /* ---------- starting a core ---------- */
  const eased = (r) => { const m = Math.floor((save.miss[r.id] || 0) / 3); return Math.max(3, Math.ceil(r.goal * 0.7), r.goal - m); }; // three misses take one off the target
  function open(r) { day = null; R = r; p = K.plan(r.id, r.mw, r.type, r.place); goal = eased(r); set(Math.random().toString(36).slice(2)); }
  function openDay(d) { day = d; R = d.r; p = d.p; goal = 0; set('day' + d.no + '-' + d.shots.length); }
  function set(s) {
    seed = s; sim = K.start(p, seed); K.jump(sim, day ? Math.min(day.t || 0, K.WAIT - 3) : 0); ph = 'aim'; began = A.clock(); aim = -1; near = []; hand = null; cursor = -1; reached = 0; slow = 1; slowFor = 0; bits = []; seen = 0; shake = 0;
    $('name').textContent = day ? 'Today’s core' : R.name; $('sub').textContent = day ? R.name + ', ' + R.country : R.country + ' · ' + A.num(R.mw) + ' MW'; A.go('fast'); fit(); foot(); tell();
    A.canvas.setAttribute('aria-label', (day ? 'Today’s core' : R.name) + ', ' + p.n + ' atoms. Arrow keys choose one, Enter splits it.'); A.say((day ? 'Shot ' + (day.shots.length + 1) + ' of 3. ' : R.name + '. Split ' + goal + ' of ') + p.n + ' atoms.');
  }
  function tell() {
    if (ph !== 'aim') return; const what = [p.rods && 'rods', p.soak && 'soak', p.walls && 'walls', p.move, p.kind].find((k) => k && RULES[k] && !(save.seen['c-' + k] >= 2)), lead = day ? 'Split as many as you can.' : 'Split ' + goal + ' of ' + p.n + '.';
    $('msg').textContent = !save.seen.fast || (quick && !(save.seen.held >= 3)) ? lead + HOW : (save.miss[R.id] || 0) >= 3 && !day && goal < R.goal && save.miss[R.id] % 3 === 0 ? 'Target lowered. ' + lead : what ? lead + ' ' + RULES[what] : lead;
  }
  function foot() {
    const shown = day ? (ph === 'run' ? day.shots.slice(0, -1) : day.shots) : [];
    $('streak').textContent = day ? Math.min(3, day.shots.length + (ph === 'aim' ? 1 : 0)) : save.streak; $('best').textContent = day ? 'of 3 shots' + (shown.length ? ' · ' + shown.join(' + ') : '') : 'in a row' + (save.best ? ' · best ' + save.best : '');
    const n = day ? 0 : save.spare; $('spare').hidden = !n; $('spare').innerHTML = '<span>' + (n === 1 ? 'Spare' : 'Spares') + '</span>' + '<i></i>'.repeat(n); $('spare').setAttribute('aria-label', plural(n, 'spare neutron'));
  }

  /* ---------- splitting ---------- */
  const canFire = () => ph === 'aim' || ph === 'save';
  function fire(i) {
    if (!canFire() || i < 0 || !K.fire(sim, i)) return; aim = -1; near = []; const first = ph === 'aim'; ph = 'run'; A.buzz(14); A.note(0, 0, 0.3, 0.14, 'triangle');
    if (!first) { save.spare--; A.keep(); foot(); $('msg').textContent = 'Spare neutron used.'; return; }
    save.seen.fast = 1; [p.rods && 'rods', p.soak && 'soak', p.walls && 'walls', p.move, p.kind].forEach((k) => { if (k && RULES[k]) save.seen['c-' + k] = (save.seen['c-' + k] || 0) + 1; });
    if (day) { day.shots.push(K.outcome(sim)); day.t = 0; A.keepDay(); } else A.keep(); // the shot counts from the moment it is fired
  }
  function onSplit(a, now) { // one more atom: a note, a kick, two halves flying apart
    seen++; A.note(3 + Math.min(17, seen), 0, 0.32, 0.075); if (seen < 40) A.buzz(5); shake = Math.min(1, shake + 0.09); const u = a.turn + a.spin * sim.t; bits.push({ x: a.px, y: a.py, u, at: now });
    if (!day && seen === goal) { reached = now; shake = 1; [5, 7, 9, 12].forEach((k, j) => A.note(k, 0.03 + j * 0.045, 0.9, 0.08)); A.buzz([20, 30, 40]); }
  }
  function finish(now) {
    ended = now; slow = 1; const short = goal - sim.count;
    if (day) { foot(); A.say(sim.count + ' of ' + p.n + ' split.'); $('msg').textContent = sim.count + ' of ' + p.n + '.' + (day.shots.length < 3 ? ' Tap for shot ' + (day.shots.length + 1) + '.' : ''); ph = day.shots.length < 3 ? 'lost' : 'done'; foot(); return; }
    if (short <= 0) { const w = win(); ph = 'won'; A.won(R, w.marks, sim.count === p.n ? 'All ' + p.n + ' split' : sim.count + ' split, ' + goal + ' needed', w.extra ? 'Spare neutron earned' : save.streak > 1 ? save.streak + ' in a row' : ''); return; }
    if (save.spare > 0) { ph = 'save'; sim.over = false; hand = null; aim = cursor = -1; const m = short + ' short. Split one more atom?'; $('msg').textContent = m; A.say(m); A.note(6, 0, 0.2, 0.06); A.note(6, 0.16, 0.2, 0.06); return; }
    lose(now);
  }
  function win() { const marks = sim.count === p.n ? 3 : sim.count >= (R.goal + p.n) / 2 ? 2 : 1, extra = (save.streak + 1) % 3 === 0 && save.spare < 3; save.streak++; save.best = Math.max(save.best, save.streak); if (extra) save.spare++; delete save.miss[R.id]; return { marks, extra }; }
  function miss() { const had = save.streak; save.miss[R.id] = (save.miss[R.id] || 0) + 1; save.streak = 0; A.keep(); return had; }
  function lose(now) {
    ph = 'lost'; ended = now; const short = goal - sim.count, had = miss(); foot(); A.note(1, 0, 0.35, 0.07, 'triangle'); A.note(0, 0.12, 0.5, 0.07, 'triangle');
    const m = (short === 1 ? 'One short!' : sim.count + ' of ' + goal + '.') + (had > 2 ? ' That ends ' + had + ' in a row.' : ''); $('msg').textContent = m + ' Tap to try again.'; A.say(m + ' Press Enter to try again.');
  }
  // going back to the globe: a chain still running counts for what it will come to
  function leave() { rest(); if (!day && (ph === 'run' || ph === 'save')) { if (ph === 'run') while (!sim.over) K.tick(sim); if (sim.count >= goal) A.record(R, win().marks); else miss(); } ph = 'left'; drop(); }
  function rest() { if (day && ph === 'aim') { day.t = sim.t; A.keepDay(); } } // today's clock does not start again
  function next() { if (ph !== 'lost' || A.clock() - ended < 350) return false; if (day) set('day' + day.no + '-' + day.shots.length); else { goal = eased(R); set(Math.random().toString(36).slice(2)); } return true; }

  /* ---------- the clock ---------- */
  function step(dt, now) {
    if (!sim) return; if (ph === 'done' && now - ended > 1100) { ph = 'left'; A.dayDone(); return; } shake *= Math.exp(-dt / 160); bits = bits.filter((b) => now - b.at < 900);
    if (ph === 'aim') {
      K.jump(sim, sim.t + dt / 1000); if (hand) pick(hand.x, hand.y); else if (keys && cursor >= 0) aim = cursor;
      if (aim >= 0 && now - nearAt > 60) { near = K.preview(sim, aim); nearAt = now; } if (aim < 0) near = [];
      if (timed() && sim.t >= K.WAIT) { const l = sim.atoms.filter((a) => !a.soak); const own = aim >= 0; hand = null; fire(own ? aim : l[(Math.random() * l.length) | 0].i); $('msg').textContent = own ? 'Time.' : 'Time. One split by itself.'; }
    } else if (ph === 'save') { // the moment is held
      if (hand) pick(hand.x, hand.y); else if (keys && cursor >= 0) aim = cursor; else aim = -1; near = aim >= 0 ? K.preview(sim, aim) : [];
      if (now - ended > rescue()) { if (aim >= 0 && hand && !hand.hover) { const i = aim; hand = null; fire(i); } else lose(now); }
    } else if (ph === 'run') {
      // one short with neutrons still flying: hold the moment
      const tense = !day && !calm.matches && sim.count === goal - 1 && sim.neutrons.length > 0 && slowFor < 1300; if (tense) slowFor += dt; slow += ((tense ? 0.3 : 1) - slow) * (1 - Math.exp(-dt / 70));
      K.run(sim, (dt / 1000) * slow); while (seen < sim.marks.length) onSplit(sim.marks[seen], now); if (sim.over) finish(now);
    }
  }

  /* ---------- drawing ---------- */
  const shell = (d) => { const r = (KINDS[p.kind] || [0, 13])[1] * box.s, x = box.x - d, y = box.y - d, w = p.W * box.s + 2 * d, h = p.H * box.s + 2 * d; g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r + d); else g.rect(x, y, w, h); return 2 * (w + h) - (8 - TAU) * (r + d); };
  const line = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  function atom(a, x, y, s, t, color, fill) { // the same atom as in the puzzle: a ring with an arm for each neutron
    const r = K.R * s; g.strokeStyle = color; g.fillStyle = color; g.lineWidth = Math.max(1.5, r * 0.26); g.lineCap = 'round';
    for (const d of K.facing(a, t)) { const ux = Math.cos(d), uy = Math.sin(d); line(x + ux * r * 0.9, y + uy * r * 0.9, x + ux * r * 1.34, y + uy * r * 1.34); g.beginPath(); g.arc(x + ux * r * 1.4, y + uy * r * 1.4, r * 0.2, 0, TAU); g.fill(); }
    g.beginPath(); g.arc(x, y, r * 0.92, 0, TAU); g.fillStyle = fill; g.fill(); g.lineWidth = Math.max(1.4, r * 0.15); g.stroke(); g.lineWidth = Math.max(1.5, r * 0.26); for (const d of K.facing(a, t)) line(x, y, x + Math.cos(d) * r * 0.9, y + Math.sin(d) * r * 0.9);
  }
  function pattern(t, a) { // faint marks on the floor of the vessel: they follow how the atoms move
    const s = box.s, cx = X(p.W / 2), cy = Y(p.H / 2), rx = (p.W / 2 - 6.6) * s, ry = (p.H / 2 - 6.6) * s, dots = (list, r) => { g.beginPath(); for (const [x, y] of list) { g.moveTo(X(x) + r, Y(y)); g.arc(X(x), Y(y), r, 0, TAU); } }; g.globalAlpha = a * 0.07; g.strokeStyle = g.fillStyle = '#FFFFFF'; g.lineWidth = Math.max(1, 0.3 * s);
    if (p.move === 'lanes') { const n = 1 + Math.max(...sim.atoms.map((b) => b.lane)); for (let i = 0; i < n; i += 2) g.fillRect(box.x, Y(6.6 + (i * (p.H - 13.2)) / n), p.W * s, ((p.H - 13.2) / n) * s); }
    else if (p.move === 'rings') for (const k of [0.24, 0.5, 0.74, 0.98]) { g.lineWidth = 1.6 * s; g.beginPath(); g.ellipse(cx, cy, rx * k, ry * k, 0, 0, TAU); g.stroke(); }
    else if (p.move === 'swirl') for (let k = 0; k < 5; k++) { g.lineWidth = 1.2 * s; g.beginPath(); for (let i = 0; i <= 24; i++) { const q = i / 24, u = (k * TAU) / 5 + t * 0.3 - q * 2.6; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(u) * rx * q * 1.3, cy + Math.sin(u) * ry * q * 1.3); } g.stroke(); }
    else if (p.move === 'breathe') { const k = 0.8 + 0.2 * Math.cos(1.25 * t); for (const m of [1, 0.66, 0.33]) { g.lineWidth = 1.2 * s; g.beginPath(); g.ellipse(cx, cy, rx * 1.12 * k * m, ry * 1.12 * k * m, 0, 0, TAU); g.stroke(); } }
    else if (p.move === 'bundles') for (const b of sim.atoms) { if (b.r) continue; const q = { ...b }; K.where(sim, q, t); g.beginPath(); g.arc(X(q.px), Y(q.py), 13.6 * s, 0, TAU); g.fill(); }
    else if (p.move === 'still') { g.beginPath(); for (let x = p.W / 2 % 13; x < p.W; x += 13) { g.moveTo(X(x), Y(0)); g.lineTo(X(x), Y(p.H)); } for (let y = p.H / 2 % 13; y < p.H; y += 13) { g.moveTo(X(0), Y(y)); g.lineTo(X(p.W), Y(y)); } g.stroke(); }
    else if (p.move === 'rise') { for (let i = 0; i < 22; i++) { const r = 0.8 + (i % 4) * 0.8, x = (i * 37.7) % p.W, y = p.H + 5 - ((i * 53.3 + t * (9 + (i % 5) * 3)) % (p.H + 10)); g.beginPath(); g.arc(X(x), Y(y), r * s, 0, TAU); g.fill(); } }
    else { const l = []; for (let y = 8; y < p.H; y += 11) for (let x = 6 + (((y - 8) / 11) % 2) * 5.5; x < p.W; x += 11) l.push([x, y]); dots(l, 0.7 * s); g.fill(); }
    g.globalAlpha = a;
  }
  const block = (x, y, r, color) => { g.beginPath(); for (let i = 0; i < 6; i++) { const u = (i * TAU) / 6 + TAU / 12; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(u) * r, y + Math.sin(u) * r); } g.closePath(); g.fillStyle = color; g.fill(); };
  function draw(a, k, now) { // a: how solid; k: where to shrink it to, on its way to the globe
    if (!sim || a <= 0) return; const s = box.s, t = sim.t + (ph === 'run' ? sim.acc : 0), over = ph !== 'aim' && ph !== 'run' && ph !== 'save', hot = reached ? out((now - reached) / 500) : 0; g.save(); g.globalAlpha = a;
    if (k) { g.translate(k.x, k.y); g.scale(k.s, k.s); g.translate(-(box.x + (p.W * s) / 2), -(box.y + (p.H * s) / 2)); } else if (shake > 0.02 && !calm.matches) g.translate(Math.sin(now / 17) * shake * 3.2, Math.cos(now / 13) * shake * 3.2);
    shell(0); g.fillStyle = (KINDS[p.kind] || [TINT[p.move]])[0] || C.bg2; g.fill(); g.save(); g.clip(); pattern(t, a); g.restore(); shell(0); if (hot) { g.globalAlpha = a * (0.1 + 0.16 * hot); g.fillStyle = C.blue; g.fill(); g.globalAlpha = a; }
    // how many are still needed, behind everything; once there, and all through today's core, how many have split
    const show = day || sim.count >= goal ? sim.count : goal - sim.count, size = Math.min(p.W * s * (show > 9 ? 0.62 : 0.8), p.H * s * 0.5), beat = ph === 'run' && bits.length ? Math.max(0, 1 - (now - bits[bits.length - 1].at) / 160) : 0; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 ' + Math.round(size * (1 + 0.05 * beat)) + 'px ' + A.font;
    g.fillStyle = hot || (day && ph !== 'aim') ? C.blue : ph === 'save' ? C.amber : over ? C.ink3 : ph === 'run' ? '#3D62A3' : '#434C3D'; g.globalAlpha = a * (hot ? 0.75 : ph === 'save' ? 0.45 : 1); g.fillText(show, box.x + (p.W * s) / 2, box.y + (p.H * s) / 2); g.globalAlpha = a;
    g.save(); shell(0); g.clip();
    for (const r of sim.rods) { const e = K.rodEnd(sim, r, t) * s, w = 4.2 * s; g.fillStyle = '#6E7767'; g.fillRect(X(r.x) - w / 2, box.y, w, e); g.fillStyle = C.ink; g.fillRect(X(r.x) - w / 2, box.y + e - 1.2 * s, w, 1.2 * s); }
    if (ph !== 'aim') { g.lineWidth = Math.max(1, 0.32 * s); g.strokeStyle = C.blue; for (const b of sim.atoms) if (b.split && b.by !== b.i && b.by >= 0) { const f = sim.atoms[b.by]; if (f.split) { g.globalAlpha = a * (0.16 + 0.5 * Math.max(0, 1 - (t - b.split) / 0.8)); line(X(f.px), Y(f.py), X(b.px), Y(b.py)); } } g.globalAlpha = a; }
    // aiming: where this atom's neutrons will go, and which atoms they will reach
    if (aim >= 0 && canFire()) { const b = sim.atoms[aim]; K.where(sim, b, t); g.strokeStyle = C.ink; g.lineWidth = Math.max(1.5, 0.4 * s); g.setLineDash([0.4 * s, 2 * s]); g.lineCap = 'round'; for (const d of K.facing(b, t)) line(X(b.px + Math.cos(d) * 5), Y(b.py + Math.sin(d) * 5), X(b.px + Math.cos(d) * p.far), Y(b.py + Math.sin(d) * p.far)); g.setLineDash([]); }
    for (const b of sim.atoms) {
      if (b.split) { if (!b.soak) { const e = Math.max(0, 1 - (t - b.split) / 0.9); A.glow(X(b.px), Y(b.py), (3.5 + 9 * e) * s, a * (0.3 + 0.6 * e)); g.globalAlpha = a * (0.55 + 0.45 * e); g.fillStyle = e > 0.6 ? PALE : C.blue; g.beginPath(); g.arc(X(b.px), Y(b.py), (0.95 + 1.6 * e) * s, 0, TAU); g.fill(); g.globalAlpha = a; } continue; }
      K.where(sim, b, t); const x = X(b.px), y = Y(b.py); if (b.soak) { block(x, y, 3.3 * s, '#5B6353'); block(x, y, 2.2 * s, '#474E40'); continue; }
      const aimed = near.includes(b.i) && aim >= 0; if (b.hit) A.glow(x, y, 9 * s, a * 0.8); g.globalAlpha = a * (over ? 0.45 : 1); atom(b, x, y, s * (b.hit ? 1.15 : 1), t, b.hit ? PALE : b.i === aim ? C.ink : aimed ? PALE : C.amber, b.hit ? C.blue : aimed ? C.blue : DARK); g.globalAlpha = a;
      if (b.i === aim && canFire()) { g.strokeStyle = C.ink; g.lineWidth = Math.max(1.5, 0.45 * s); g.beginPath(); g.arc(x, y, 6.3 * s, 0, TAU); g.stroke(); }
    }
    for (const b of bits) { const f = (now - b.at) / 900, e = out(f); g.globalAlpha = a * (1 - f); g.fillStyle = PALE; for (const w of [1, -1]) { const u = b.u + (w > 0 ? 0 : Math.PI) + 1.2; g.beginPath(); g.arc(X(b.x + Math.cos(u) * 5.5 * e), Y(b.y + Math.sin(u) * 5.5 * e), 1.1 * s * (1 - f * 0.6), 0, TAU); g.fill(); } g.strokeStyle = C.blue; g.lineWidth = Math.max(1, 0.5 * s * (1 - f)); g.beginPath(); g.arc(X(b.x), Y(b.y), (3 + 9 * e) * s, 0, TAU); g.stroke(); }
    g.lineCap = 'round'; for (const b of sim.neutrons) { const gone = p.far - b.left, tail = Math.min(8, gone), f = clamp(b.left / 8, 0, 1); g.globalAlpha = a * f * 0.45; g.strokeStyle = C.ink; g.lineWidth = 0.7 * s; line(X(b.x - b.ux * tail), Y(b.y - b.uy * tail), X(b.x), Y(b.y)); g.globalAlpha = a * Math.max(0.25, f); g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(X(b.x), Y(b.y), 0.95 * s, 0, TAU); g.fill(); }
    g.restore(); g.globalAlpha = a;
    // the wall, which is also the clock
    g.strokeStyle = hot ? C.blue : C.rule; g.lineWidth = 2; shell(0); g.stroke(); if (p.walls) { shell(4); g.strokeStyle = C.ink2; g.lineWidth = 1.5; g.stroke(); }
    if ((ph === 'aim' && timed()) || ph === 'save') { const held = ph === 'save', left = clamp(held ? 1 - (now - ended) / rescue() : 1 - sim.t / K.WAIT, 0, 1), len = shell(0); g.strokeStyle = held || left < 0.34 ? C.amber : C.ink2; g.lineWidth = held || left < 0.34 ? 4 : 3; g.setLineDash([len * left, len]); g.stroke(); g.setLineDash([]); }
    g.restore();
  }

  /* ---------- hands ---------- */
  function pick(x, y) { let best = -1, d = Math.max(46, 11 * box.s); for (const b of sim.atoms) { if (b.soak || b.hit) continue; const k = Math.hypot(X(b.px) - x, Y(b.py) - y); if (k < d) { d = k; best = b.i; } } if (best !== aim) { aim = best; nearAt = 0; } }
  function down(x, y, id, mouse) { keys = false; if (ph === 'lost') { if (next()) holdOff = id; return; } if (canFire()) { hand = { x, y, id, at: performance.now(), mouse }; pick(x, y); } }
  function moved(x, y, id, mouse) { if (holdOff === id) return; if (hand && hand.id === id) { hand.x = x; hand.y = y; } else if (mouse && !hand && canFire()) { keys = false; hand = { x, y, id, hover: true }; } if (hand && hand.hover) { hand.x = x; hand.y = y; } }
  function up(x, y, id) { if (holdOff === id) { holdOff = null; return; } if (!hand || hand.id !== id) return; if (!canFire()) { hand = null; return; } pick(x, y); quick = !hand.mouse && performance.now() - hand.at < 220; if (!quick) save.seen.held = (save.seen.held || 0) + 1; hand = null; const i = aim; aim = -1; if (i >= 0) fire(i); }
  function drop() { hand = null; aim = -1; near = []; }
  function key(e, way) {
    if (way && canFire()) { keys = true; hand = null; const l = sim.atoms.filter((b) => !b.soak && !b.hit), c = sim.atoms[cursor]; if (!c || c.hit) { cursor = l.slice().sort((a, b) => Math.hypot(a.px - p.W / 2, a.py - p.H / 2) - Math.hypot(b.px - p.W / 2, b.py - p.H / 2))[0].i; } else { let best = -1, d = 1e9; for (const b of l) { const dx = b.px - c.px, dy = b.py - c.py, f = dx * way[0] + dy * way[1], s = Math.abs(dx * way[1]) + Math.abs(dy * way[0]); if (b !== c && f > 1 && f + s * 2 < d) { d = f + s * 2; best = b.i; } } if (best >= 0) cursor = best; } aim = cursor; near = K.preview(sim, aim); A.say('Reaches ' + plural(near.length, 'atom')); return true; }
    if (e.key === 'Enter' || e.key === ' ') { if (e.repeat) return true; if (ph === 'lost') { next(); keys = true; } else if (canFire()) { if (cursor < 0) return key(e, [1, 0]); fire(cursor); cursor = -1; } return true; }
    return false;
  }
  return { open, openDay, step, draw, fit, down, moved, up, drop, key, leave, rest, ignore: (id) => { holdOff = id; }, centre: () => ({ x: box.x + (p.W * box.s) / 2, y: box.y + (p.H * box.s) / 2 }), state: () => ({ ph, goal, count: sim ? sim.count : 0, n: p ? p.n : 0, aim, near, sim, box, day, t: sim ? sim.t : 0 }) };
};
