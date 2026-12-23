/* Yellowcake (/play/yellowcake/): the screen. The rules are in yc-core.js. */
(function () {
  'use strict';
  const Y = window.YC, box = document.getElementById('yc'); if (!Y || !box) return;
  const ROOT = box.dataset.root, KEY = 'uranograph-yellowcake', $ = (q, n) => (n || box).querySelector(q), clamp = Y.clamp, TAU = Math.PI * 2;
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), INK = '#F4EFDC', AMBER = '#FFC21A', BLUE = '#5F9DFF', PLATE = '#0B0E0A';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const three = (x) => (x >= 100 ? Math.round(x).toLocaleString('en') : x >= 10 ? x.toFixed(1).replace(/\.0$/, '') : x.toFixed(2).replace(/\.?0+$/, ''));
  const wh = (e) => { const u = ['Wh', 'kWh', 'MWh', 'GWh', 'TWh']; let k = 0; e = Math.max(0, e); while (e >= 999.5 && k < 4) { e /= 1000; k++; } return (k ? three(e) : Math.round(e)) + '\u00a0' + u[k]; };
  const pct = (x) => Math.round(x * 100) + '%', runs = (n) => n + (n === 1 ? ' run' : ' runs');

  /* ---------- words ---------- */
  const UP = {
    atoms: ['Uranium', (v) => v + ' atoms'], water: ['Water', (v) => '×' + (v / 13).toFixed(1) + ' reach'], range: ['Range', (v) => '×' + (v / 27).toFixed(2) + ' distance'], shots: ['Shots', (v) => v + ' a run'], third: ['Third neutron', (v) => pct(v) + ' of atoms'],
    turbine: ['Turbine', (v) => '×' + three(v) + ' energy'], bonus: ['Chain bonus', (v) => '+' + (v * 100).toFixed(1).replace('.0', '') + '% a step'], mine: ['Mine', (v) => Math.floor(v) + ''], mill: ['Mill', (v) => Math.floor(v) + ''], enrich: ['Enrich', (v) => Math.floor(v) + ''], rods: ['Rods', (v) => Math.floor(v) + ''],
    refuel: ['Refuelling', (v) => (v ? v + ' atoms a second' : 'none')], cooling: ['Cooling', (v) => v + ' s a run'],
    surge: ['Surge', (v) => (v ? v + ' s of double energy' : 'none')], thorium: ['Thorium', (v) => (v ? (v * 100).toFixed(1).replace('.0', '') + '% of atoms' : 'none')], twin: ['Second water', (v) => (v ? '+' + pct(v) + ' under water' : 'none')]
  };
  const TWIST = { still: 'A calm core.', rise: 'Boiling water: the core drifts upwards.', breathe: 'The core swells and shrinks.', lanes: 'Atoms move in lanes.', tight: 'Packed tight. Neutrons tire sooner.', wide: 'Spread out. Neutrons fly further.', heavy: 'Heavy water: neutrons fly far, grey atoms swallow them.', gas: 'Gas cooled: neutrons fly far, your water is smaller.', fast: 'Fast neutrons, as in two of its reactors. Some grey atoms turn into fuel.' };
  const GIFT = {
    reflect: ['Reflector', 'neutrons bounce off the wall once more'], late: ['Late neutrons', '1 in 5 atoms sends one more, seconds later'], four: ['Fourth neutron', 'from 14% of atoms'], breed: ['Breeder', '10% more atoms, and grey ones turn into fuel'], shot: ['Spare shot', 'one more every run'], wide: ['Wider water', '25% more reach'], strong: ['Stronger water', 'it steers harder'],
    deal: ['Good deal', 'every upgrade costs 14% less'], grid: ['Night shift', '50% more power while you are away'], heat: ['More heat', '12% more energy'], steps: ['Longer chains', '+2% a step'], source: ['Neutron source', 'the first atom sends four more'], time: ['Extra time', '3 more seconds a run'], dense: ['Dense core', 'atoms sit closer'], rich: ['Bright atom', 'one more in every core']
  };
  const NEWS = {
    drought: ['Drought', 'The rivers run low.', ['Run on', 'Water reach −45%, energy +10%'], ['Pipe it in', '']],
    cold: ['Cold week', 'Everyone turns the heating on.', ['Full power', 'Energy +45%, runs 40% shorter'], ['Hold steady', 'Chain bonus +35%']],
    flood: ['Flood at the mine', 'Water in the shafts.', ['Wait', '38% fewer atoms'], ['Buy from stock', '']],
    outage: ['Repairs are due', 'Part of the plant needs a rest.', ['Do it now', '2 fewer shots, energy +12%'], ['Work around it', '1 more shot']],
    warheads: ['Old warheads', 'Russia’s became US reactor fuel from 1993 to 2013.', ['Burn it', 'Third neutron from 30% more atoms, energy +20%'], ['Sell it', '']],
    wind: ['A windy week', 'Power is cheap.', ['Fill the core', '35% more atoms, energy −18%'], ['Save fuel', '15% fewer atoms, energy +15%']],
    uprate: ['More from the same core', 'The engineers have an idea.', ['Try it', 'Neutrons 35% faster, energy +15%, water steers half as well'], ['Leave it', 'Nothing changes']],
    ship: ['A ship is late', 'Fresh fuel is stuck at sea.', ['Stretch it', 'Refuelling −60%, energy +10%'], ['Send a plane', '']]
  };

  const NEW = { 1: 'New upgrade: Chain bonus.', 2: 'New: your own fuel, from mine to rods.', 5: 'New upgrade: Refuelling. Fresh atoms during the run.', 8: 'New upgrade: Cooling. Runs last longer.', 11: 'New upgrade: Surge. Once a run, double energy for a moment. Time it well.', 16: 'New upgrade: Thorium. Hit it, and seconds later it is a bright atom.', 21: 'New upgrade: Second water. It mirrors your finger, and atoms under water pay more.' };
  const DARE = { chain: (n) => 'Reach a chain of ' + n, rich: (n) => 'Split ' + n + ' bright atoms in one run', late: (n) => 'Split a bright atom at step ' + n + ' or later', count: (n) => 'Split ' + n + ' atoms in one run' };

  /* ---------- the save ---------- */
  const fresh = () => Object.assign(Y.fresh(Math.random().toString(36).slice(2, 9)), { at: Date.now(), born: Date.now(), idle: 0, sound: true, tips: {}, wins: [] });
  // what the rules understand of a save, and what only the screen knows
  const read = (s) => { const o = Y.tidy(s); if (!o) return null; const f = fresh(), names = (l) => (Array.isArray(l) ? l : []).filter((k) => GIFT[k]); o.at = o.at || f.at; o.born = o.born || o.at; o.sound = s.sound !== false; o.tips = s.tips && typeof s.tips === 'object' ? s.tips : {}; o.wins = (Array.isArray(s.wins) ? s.wins : []).filter((x) => x > 0); o.perks = names(s.perks); o.told = !!s.told; if (s.note && typeof s.note.id === 'string' && (s.note.id === 'chicago' || GIFT[s.note.gift])) o.note = { id: s.note.id, gift: s.note.gift }; if (W && o.here && !Y.world().some((c) => c.id === o.here.id)) o.here = null; Y.core(o); return Object.assign(f, o); };
  let S, P, W, g, phase = 'load', shown = { e: 0 }, lost = false;
  try { S = read(JSON.parse(localStorage.getItem(KEY))) || fresh(); } catch (e) { S = fresh(); }
  const keep = () => { S.at = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { lost = true; } };
  const pack = () => btoa(unescape(encodeURIComponent(JSON.stringify(S)))), unpack = (t) => { const s = JSON.parse(decodeURIComponent(escape(atob(String(t).replace(/\s/g, ''))))); const o = read(s); if (!o) throw 0; return o; };

  /* ---------- sound ---------- */
  let ac, last = 0;
  function tone(f, len, vol, type, wait) { if (!S.sound) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + (wait || 0); o.type = type || 'sine'; o.frequency.value = f; v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol, t + 0.008); v.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + len + 0.03); } catch (e) { /* no sound here */ } }
  const SCALE = [0, 2, 4, 7, 9], note = (k) => 196 * Math.pow(2, (SCALE[k % 5] + 12 * Math.floor(k / 5)) / 12), chord = (l, vol) => l.forEach((k, i) => tone(note(k), 0.7, vol || 0.07, 'triangle', i * 0.07));
  const buzz = (n) => { try { if (S.sound && navigator.vibrate) navigator.vibrate(n); } catch (e) { /* not here */ } };

  /* ---------- the page ---------- */
  const ICON = { back: '<path d="M15 5l-7 7 7 7"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', on: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 010 6"/>', off: '<path d="M4 9v6h4l5 4V5L8 9zM16 9.5l5 5M21 9.5l-5 5"/>' }, svg = (k) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">' + ICON[k] + '</svg>';
  box.innerHTML = '<div class="yc__top"><a class="yc__i" href="../" aria-label="All games">' + svg('back') + '</a><p class="yc__money" aria-live="off"><b id="yc-e"></b><span id="yc-u"></span></p><button class="yc__i" id="yc-snd" type="button" aria-label="Sound"></button><button class="yc__i" id="yc-menu" type="button" aria-label="Menu">' + svg('menu') + '</button></div>'
    + '<button class="yc__goal" id="yc-goal" type="button"><span class="yc__goalrow"><b id="yc-land"></b><span id="yc-need"></span></span><span class="yc__bar"><i id="yc-fill"></i></span><span class="yc__chip" id="yc-chip" hidden></span></button>'
    + '<div class="yc__core"><canvas id="yc-c" tabindex="0" role="application" aria-label="The core. Arrow keys move, space splits an atom."></canvas><p class="yc__say" id="yc-say" aria-live="polite"></p></div>'
    + '<div class="yc__panel"><div class="yc__live" id="yc-live" hidden><p><b id="yc-chain">0</b><span>chain</span></p><p><b id="yc-gain">0</b><span>this run</span></p><p><b class="yc__shots" id="yc-shots"></b><span id="yc-shotw">shots</span></p><button type="button" class="yc__surge" id="yc-surge" hidden><b>Surge</b><span></span></button><p class="yc__dare" id="yc-dare" hidden></p><canvas id="yc-trace" aria-hidden="true"></canvas></div><div class="yc__shop" id="yc-shop"></div></div>'
    + '<dialog class="yc__sheet" id="yc-sheet" aria-labelledby="yc-h"></dialog>';
  box.dataset.on = ''; const cv = $('#yc-c'), cx = cv.getContext('2d'), shop = $('#yc-shop'), sheet = $('#yc-sheet');

  /* ---------- between runs: the shop ---------- */
  let sell = '';
  function tile(k, extra) {
    const c = Y.cost(S, k), l = S.lv[k] || 0, t = Y.T[k], full = c === Infinity, can = S.e >= c, wait = full || can ? '' : S.avg ? runs(Math.max(1, Math.ceil((c - S.e) / S.avg))) : '', now = UP[k][1](Y.real(S, k, l)), then = full ? '' : UP[k][1](Y.real(S, k, l + 1)), hot = can && (!Y.CHAIN.includes(k) || k === Y.slowest(S));
    const a = now.split(' '), b = then.split(' '), same = a.length === b.length && a.length > 1 && (a[0] === b[0] || a[a.length - 1] === b[b.length - 1]); // "20 atoms" to "26 atoms" reads as "20 to 26 atoms"
    const line = full ? now : same ? (a[0] === b[0] ? a[0] + ' ' + a[1] + ' → ' + b[1] : a[0] + ' → ' + then) : now + ' → ' + then;
    return '<button type="button" class="yc__up' + (hot ? ' is-can' : '') + (full ? ' is-full' : '') + (extra || '') + '" data-up="' + k + '"' + (can ? '' : ' aria-disabled="true"') + ' style="--p:' + (full ? 1 : clamp(S.e / c, 0, 1)).toFixed(3) + '"><b>' + UP[k][0] + '</b><span>' + line + '</span><em>' + (full ? 'full' : wh(c)) + (wait ? '<small>' + wait + '</small>' : '') + '</em></button>';
  }
  function stock() {
    const list = Object.keys(Y.T).filter((k) => Y.open(S, k)), fuel = list.includes('mine'), slow = Y.slowest(S);
    const html = (S.dare ? '<p class="yc__dare"><b>Dare</b><span>' + DARE[S.dare.k](S.dare.n) + '</span><em>+' + wh(Y.PAYS * S.avg) + '</em></p>' : '') + (fuel ? '<div class="yc__fuel"><p>Fuel for the core: <b>' + Y.load(S) + ' atoms</b><span>as much as the slowest step makes</span></p><div>' + Y.CHAIN.map((k) => tile(k, k === slow && Y.load(S) < Y.FULL ? ' is-slow' : '')).join('') + '</div></div>' : '')
      + '<div class="yc__ups">' + list.filter((k) => !Y.CHAIN.includes(k)).sort((a, b) => (Y.cost(S, a) === Infinity) - (Y.cost(S, b) === Infinity)).map((k) => tile(k)).join('') + '</div>';
    if (html !== sell) { const y = shop.scrollTop, f = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.up; shop.innerHTML = sell = html; shop.scrollTop = y; if (f) { const n = $('[data-up="' + f + '"]', shop); if (n) n.focus({ preventScroll: true }); } }
  }
  shop.addEventListener('click', (e) => { const b = e.target.closest('[data-up]'); if (!b || phase === 'run') return; const k = b.dataset.up; if (!Y.buy(S, k)) { b.classList.remove('is-no'); void b.offsetWidth; b.classList.add('is-no'); return; } tone(note(4 + (S.lv[k] % 8)), 0.18, 0.06, 'triangle'); tone(note(8 + (S.lv[k] % 8)), 0.25, 0.05, 'triangle', 0.06); buzz(8); keep(); if (phase === 'after') ready(); else lay(); paint(); const n = $('[data-up="' + k + '"]', shop); if (n) n.classList.add('is-new'); });

  function money() { const t = wh(shown.e).split('\u00a0'); $('#yc-e').textContent = t[0]; $('#yc-u').textContent = t[1]; }
  function goal() {
    const h = S.here, c = h && Y.world().find((x) => x.id === h.id), need = !S.start ? Y.FIRST : h ? h.need : 0, done = need ? clamp((S.got + (phase === 'run' ? g.energy : 0)) / need, 0, 1) : 0;
    $('#yc-land').textContent = !S.start ? 'Chicago, 1942' : c ? c.name : S.done ? 'The whole world' : 'Pick a country'; $('#yc-need').textContent = !S.start || (c && c.n === 1) ? wh(done * need) + ' of ' + wh(need) : c ? Math.floor(done * c.n) + ' of ' + c.n + ' reactors lit' : S.lit.length + ' of ' + Y.world().length + ' countries';
    $('#yc-fill').style.width = (done * 100).toFixed(1) + '%'; $('.yc__bar').style.setProperty('--n', c && c.n > 1 && c.n < 40 ? c.n : 1);
  }
  const say = (t) => { const n = $('#yc-say'); if (n.textContent !== t) n.textContent = t; };
  function chip() { const n = $('#yc-chip'); n.hidden = !S.mods; if (S.mods) n.textContent = S.mods.left + (S.mods.left === 1 ? ' more run: ' : ' more runs: ') + NEWS[S.mods.id][S.mods.w === 'a' ? 2 : 3][1].replace(/^[A-Z]/, (c) => c.toLowerCase()); }
  const shut = () => phase === 'run' && sheet.open; // a run waits while a sheet is open
  function paint() { stock(); goal(); chip(); $('#yc-snd').innerHTML = svg(S.sound ? 'on' : 'off'); $('#yc-snd').setAttribute('aria-pressed', S.sound); $('#yc-live').hidden = phase !== 'run'; box.dataset.phase = phase; shop.inert = phase === 'run'; if (phase !== 'run') { const none = !Object.keys(S.lv).length, tip = lost && !S.tips.lost ? 'This browser will not keep your game. The menu has a code you can copy' : !S.runs ? 'Tap an atom' : none && Object.keys(Y.T).some((k) => Y.open(S, k) && Y.cost(S, k) <= S.e) ? 'Spend your energy below' : S.runs < 4 ? 'Tap an atom, then drag to steer its neutrons' : !S.tips.rich && S.runs > 7 ? 'Shoot the bright atoms: double pay, and more the longer the chain' : ''; if (lost && S.runs > 2) S.tips.lost = 1; if (phase === 'ready') say(tip); } }

  /* ---------- the core ---------- */
  let view = { s: 1, x: 0, y: 0, w: 0, h: 0, d: 1 }, fx = [], heat = 0, seen = 0, hand = null, cur = null;
  function size() { const r = cv.getBoundingClientRect(), d = Math.min(2.5, devicePixelRatio || 1); view.w = r.width; view.h = r.height; view.d = d; cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.max(1, Math.round(r.height * d)); fit(); }
  function fit() { if (!g) return; const s = Math.max(0.3, Math.min((view.w - 16) / g.W, (view.h - 12) / g.H)); view.s = s; view.x = (view.w - g.W * s) / 2; view.y = (view.h - g.H * s) / 2; }
  function lay() { P = Y.core(S); g = Y.start(P, S.seed + ':' + S.runs); seen = 0; met = false; fx = []; bars = []; barAt = 0; fit(); }
  function ready() { phase = 'ready'; lay(); paint(); queue(); }
  // what waits for the player between runs, one thing at a time
  function queue() { if (phase !== 'ready' || sheet.open) return; if (S.note) return showLit(); if (S.done && !S.told) return showEnd(); if (S.idle > 120000) { const m = Math.min(1440, Math.round(S.idle / 60000)), e = Y.away(S, S.idle); S.idle = 0; if (e > 0) { S.e += e; keep(); paint(); return showAway(e, m); } } if (S.start && !S.here && Y.offers(S).length) return showPick(); if (S.news) return showNews(); }
  const unit = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left - view.x) / view.s, y: (e.clientY - r.top - view.y) / view.s }; };
  function fire(p) { const a = Y.shoot(g, p.x, p.y); if (!a) return false; if (phase === 'ready') { phase = 'run'; say(''); paint(); } if (a.rich) { S.tips.rich = 1; } tone(150, 0.12, 0.09, 'square'); fx.push({ k: 'shot', x: a.px, y: a.py, t: 0 }); buzz(10); return true; }
  let press = null;
  cv.addEventListener('pointerdown', (e) => { if (press && press.id !== e.pointerId) { if (phase === 'run') fire(unit(e)); return; } e.preventDefault(); delete cv.dataset.keys; cur = null; cv.focus({ preventScroll: true }); const p = unit(e); press = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), far: false, first: false }; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* old browser */ } if (phase === 'after') { if (after > 0.35) ready(); press = null; return; } if (phase === 'ready' && !sheet.open) press.first = fire(p); hand = p; });
  cv.addEventListener('pointermove', (e) => { if (press && press.id === e.pointerId) { if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 9) press.far = true; hand = unit(e); } else if (e.pointerType === 'mouse') hand = unit(e); });
  const up = (e) => { if (!press || press.id !== e.pointerId) return; const q = press; press = null; if (e.type === 'pointerup' && phase === 'run' && !q.first && !q.far && performance.now() - q.t < 400) fire(unit(e)); if (e.pointerType !== 'mouse') hand = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !press) hand = null; }); cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('keydown', (e) => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m || e.key === ' ' || e.key === 'Enter') cv.dataset.keys = ''; if (m && g) { e.preventDefault(); const st = Math.max(4, g.W / 24); hand = hand || { x: g.W / 2, y: g.H / 2 }; hand = { x: clamp(hand.x + m[0] * st, 0, g.W), y: clamp(hand.y + m[1] * st, 0, g.H) }; cur = 1; } else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (e.repeat || shut()) return; if (phase === 'after') return ready(); fire(hand || { x: g.W / 2, y: g.H / 2 }); } else if (e.key === 's' || e.key === 'S') surge(); });
  function surge() { if (phase !== 'run' || shut() || !Y.surge(g)) return; chord([2, 4, 7, 9], 0.08); buzz([10, 30, 10]); }
  $('#yc-surge').addEventListener('pointerdown', (e) => { e.preventDefault(); surge(); }); $('#yc-surge').addEventListener('click', surge);

  let after = 0, result = null, was = 0;
  function end() {
    const from = clamp(S.got, 0, 1e18); result = Y.finish(S, g); result.from = from; result.top = g.top; phase = 'after'; after = 0; if (result.lit) S.note = { id: result.lit, gift: result.gift }; Y.draw(S); keep();
    say('+' + wh(result.e) + (result.dare ? ', and ' + wh(result.dare) + ' for the dare' : '') + (result.best && S.runs > 3 ? '. Your best yet' : '') + (result.lit ? '' : g.full ? '. Out of time, still going' : '')); paint(); tone(note(result.best ? 9 : 5), 0.4, 0.06, 'triangle'); if (result.best && S.runs > 3) chord([5, 7, 9, 12]);
  }
  function draw(dt) {
    const { s, x, y, d } = view, slow = calm.matches; cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, view.w, view.h); if (!g) return;
    const live = phase === 'run', t = g.t; heat += ((live ? clamp(g.neutrons.length / 60, 0, 1) * 0.5 + clamp(g.deep / 60, 0, 1) * 0.5 : 0) - heat) * Math.min(1, dt * 3);
    const gx = x + (g.W * s) / 2, gy = y + (g.H * s) / 2; cx.beginPath(); cx.roundRect ? cx.roundRect(x, y, g.W * s, g.H * s, g.W * s * 0.16) : cx.rect(x, y, g.W * s, g.H * s); cx.fillStyle = '#10150F'; cx.fill();
    if (heat > 0.01) { const l = cx.createRadialGradient(gx, gy, 0, gx, gy, g.H * s * 0.62); l.addColorStop(0, 'rgba(95,157,255,' + (0.42 * heat).toFixed(3) + ')'); l.addColorStop(1, 'rgba(95,157,255,0.02)'); cx.fillStyle = l; cx.fill(); } cx.lineWidth = 1.25; cx.strokeStyle = P.bounce ? 'rgba(244,239,220,0.55)' : 'rgba(244,239,220,0.2)'; cx.stroke(); cx.save(); cx.clip();
    if (live && g.t < (g.wet || 0)) { cx.fillStyle = 'rgba(95,157,255,0.2)'; cx.fillRect(x, y, g.W * s, g.H * s); }
    if (hand && live && P.twin) { cx.beginPath(); cx.arc(x + (g.W - hand.x) * s, y + hand.y * s, P.reach * s, 0, TAU); cx.fillStyle = 'rgba(95,157,255,0.12)'; cx.fill(); cx.strokeStyle = 'rgba(95,157,255,0.5)'; cx.lineWidth = 1.25; cx.stroke(); }
    if (hand && live) { cx.beginPath(); cx.arc(x + hand.x * s, y + hand.y * s, P.reach * s, 0, TAU); cx.fillStyle = 'rgba(95,157,255,0.16)'; cx.fill(); cx.strokeStyle = 'rgba(95,157,255,0.75)'; cx.lineWidth = 1.5; cx.stroke(); } else if (cur && hand && phase === 'ready') { cx.beginPath(); cx.arc(x + hand.x * s, y + hand.y * s, 14, 0, TAU); cx.strokeStyle = INK; cx.lineWidth = 1.5; cx.stroke(); }
    const r = Y.R * s;
    for (const a of g.atoms) {
      const ax = x + a.px * s, ay = y + a.py * s;
      if (a.split) { const k = t - a.split; if (k < 0.5 && !a.grey) { cx.beginPath(); cx.arc(ax, ay, r * (1 + k * 2.6), 0, TAU); cx.strokeStyle = 'rgba(' + (a.rich ? '255,194,26,' : '168,203,255,') + (1 - k * 2).toFixed(2) + ')'; cx.lineWidth = 1.5; cx.stroke(); if (k < 0.14 && !slow) { cx.beginPath(); cx.arc(ax, ay, r * 1.15, 0, TAU); cx.fillStyle = 'rgba(220,233,255,' + (0.9 - k * 6).toFixed(2) + ')'; cx.fill(); } } cx.beginPath(); cx.arc(ax, ay, Math.max(0.8, r * 0.22), 0, TAU); cx.fillStyle = 'rgba(244,239,220,0.22)'; cx.fill(); continue; }
      const in0 = a.born ? clamp((t - a.born) / 0.35, 0.15, 1) : 1, q = r * in0; cx.beginPath(); cx.arc(ax, ay, q, 0, TAU);
      if (a.grey) { cx.fillStyle = '#6F786B'; cx.fill(); continue; }
      if (a.thor) { cx.fillStyle = '#10150F'; cx.fill(); cx.strokeStyle = 'rgba(244,239,220,0.7)'; cx.lineWidth = Math.max(1.4, q * 0.22); cx.stroke(); if (a.brew) { cx.beginPath(); cx.arc(ax, ay, q + 3, -TAU / 4, -TAU / 4 + (TAU * (t - a.brew)) / Y.TURN); cx.strokeStyle = AMBER; cx.lineWidth = 2; cx.stroke(); } continue; }
      if (a.rich) { const b = 0.5 + 0.5 * Math.sin(performance.now() / 260 + a.i); cx.fillStyle = INK; cx.fill(); cx.beginPath(); cx.arc(ax, ay, q + 3 + (slow ? 1 : b * 2.5), 0, TAU); cx.strokeStyle = AMBER; cx.lineWidth = 2; cx.stroke(); } else { cx.fillStyle = a.hit ? '#DCE9FF' : AMBER; cx.fill(); }
      if (r > 6) { cx.fillStyle = 'rgba(11,14,10,0.72)'; for (let k = 0; k < a.arms; k++) { const n = a.turn + a.spin * t + (k * TAU) / a.arms * (a.arms === 2 ? 0.84 : 1); cx.beginPath(); cx.arc(ax + Math.cos(n) * q * 0.52, ay + Math.sin(n) * q * 0.52, Math.max(1.1, q * 0.17), 0, TAU); cx.fill(); } }
    }
    cx.lineCap = 'round'; const tail = Math.min(12, 3.4 * s), w = clamp(s * 0.75, 1.6, 3.2); for (const held of [false, true]) { cx.beginPath(); for (const b of g.neutrons) if (!!b.held === held) { const bx = x + b.x * s, by = y + b.y * s; cx.moveTo(bx - b.ux * tail, by - b.uy * tail); cx.lineTo(bx, by); } cx.strokeStyle = held ? '#A8CBFF' : INK; cx.lineWidth = w; cx.stroke(); }
    cx.restore(); for (const f of fx) { f.t += dt; const fxx = x + f.x * s, fy = y + f.y * s; if (f.k === 'shot') { cx.beginPath(); cx.arc(fxx, fy, 8 + f.t * 90, 0, TAU); cx.strokeStyle = 'rgba(244,239,220,' + Math.max(0, 0.8 - f.t * 2.6).toFixed(2) + ')'; cx.lineWidth = 2; cx.stroke(); } else { cx.globalAlpha = clamp(1.5 - f.t * 1.4, 0, 1); cx.font = '680 ' + (f.big ? 19 : 13) + 'px Archivo, sans-serif'; cx.textAlign = 'center'; cx.lineWidth = 3; cx.strokeStyle = PLATE; const tx = clamp(fxx, 44, view.w - 44), ty = Math.max(16, fy - 12 - f.t * 26); cx.strokeText(f.say, tx, ty); cx.fillStyle = f.big ? AMBER : INK; cx.fillText(f.say, tx, ty); cx.globalAlpha = 1; } }
    fx = fx.filter((f) => f.t < (f.k === 'shot' ? 0.4 : 1.1));
  }
  function heard() { // sounds and numbers for what split since the last frame
    const now = performance.now(), l = g.log; for (; seen < l.length; seen++) { const e = l[seen]; if (e.rich) { fx.push({ k: 'n', big: true, x: e.x, y: e.y, t: 0, say: '+' + wh(e.e) }); chord([7 + (e.depth % 5), 11 + (e.depth % 5)], 0.08); buzz(18); } if (now - last > 45) { last = now; tone(note(Math.min(20, 2 + Math.floor(e.depth / 2.5))), 0.16, 0.045, 'triangle'); } }
    if (l.length > 4000) { l.splice(0, 3000); seen -= 3000; barAt = Math.max(0, barAt - 3000); }
  }
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(0.05, (now - was) / 1000 || 0); was = now; if (!g || document.hidden) return;
    const gap = S.e - shown.e; if (gap) { shown.e = Math.abs(gap) < 1 || calm.matches ? S.e : shown.e + gap * Math.min(1, dt * 7); money(); }
    if (shut()) { draw(0); return; }
    if (phase === 'run') { const sb = $('#yc-surge'), wet = g.t < (g.wet || 0); sb.hidden = !P.surge; if (P.surge) { sb.disabled = !!g.surged || !g.live; sb.lastChild.textContent = wet ? 'now' : g.surged ? 'used' : P.surge + ' s'; }
      g.hand = hand && (press || !matchMedia('(hover: none)').matches) ? hand : null; Y.run(g, dt); trace(); heard(); $('#yc-chain').textContent = g.live ? g.deep : 0; $('#yc-gain').textContent = wh(g.energy); $('#yc-shots').textContent = g.shots; $('#yc-shotw').textContent = g.shots === 1 ? 'shot' : 'shots'; $('#yc-live').style.setProperty('--left', (P.limit && g.fired ? clamp(1 - (g.t - g.began) / P.limit, 0, 1) : 1).toFixed(3)); goal(); aim(); say(g.live || g.over ? '' : 'Go on: tap another atom'); if (g.over) end(); }
    else if (phase === 'ready') { if (!calm.matches) Y.run(g, dt); } else if (phase === 'after') { after += dt; if (after > 1.7) ready(); }
    draw(dt);
  }

  // how far this run is with the dare
  let met = false; function aim() { const n = $('#yc-dare'); n.hidden = !S.dare; if (!S.dare) return; const v = Y.dareAt(S, g), ok = v >= S.dare.n; n.innerHTML = '<b>Dare</b><span>' + DARE[S.dare.k](S.dare.n) + '</span><em>' + (ok ? 'done' : v + ' / ' + S.dare.n) + '</em>'; n.classList.toggle('is-met', ok); if (ok && !met) chord([9, 11, 14], 0.08); met = ok; }
  // the power of the core through the run, in quarter seconds
  let bars = [], barAt = 0;
  function trace() {
    const k = Math.floor((g.t - (g.began || 0)) * 4); if (!g.fired) return; while (bars.length <= k) bars.push(0); for (; barAt < g.log.length; barAt++) bars[k] += g.log[barAt].e;
    const c = $('#yc-trace'), w = c.clientWidth, h = c.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (w < 10 || h < 20) return; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    const q = c.getContext('2d'), n = Math.max(40, Math.min(bars.length, 400)), bw = w / n, top = Math.max(...bars, 1); q.setTransform(d, 0, 0, d, 0, 0); q.clearRect(0, 0, w, h); q.fillStyle = BLUE; bars.forEach((b, i) => { const y = Math.max(1, (b / top) * (h - 2)); q.fillRect(i * bw, h - y, Math.max(1, bw - 1), y); });
  }

  /* ---------- the map ---------- */
  function map(c, now, picks) {
    const d = Math.min(2.5, devicePixelRatio || 1), w = c.clientWidth || 340, h = Math.round(w * 0.47), k = w / 360, q = c.getContext('2d'), px = (lon) => (lon + 180) * k, py = (lat) => (80 - lat) * k * 1.22; c.width = w * d; c.height = h * d; c.style.height = h + 'px'; q.scale(d, d);
    q.fillStyle = 'rgba(244,239,220,0.2)'; for (let i = 0; i < W.land.length; i += 2) q.fillRect(px(W.land[i]), py(W.land[i + 1]), 1.3, 1.3);
    for (const r of W.reactors) { const land = W.lands[r[2]], lit = S.lit.includes(land), hot = land === now, may = picks && picks.includes(land), a = px(r[4]), b = py(r[3]); if (lit || hot) { q.beginPath(); q.arc(a, b, hot ? 7 : 4, 0, TAU); q.fillStyle = 'rgba(95,157,255,' + (hot ? 0.4 : 0.22) + ')'; q.fill(); } q.beginPath(); q.arc(a, b, lit || hot ? 1.9 : may ? 3 : 1.3, 0, TAU); q.fillStyle = lit || hot ? '#DCE9FF' : may ? AMBER : 'rgba(255,194,26,0.42)'; q.fill(); }
  }

  /* ---------- sheets ---------- */
  function show(html, onOpen) { sheet.innerHTML = html; sheet.dataset.must = ''; sheet.dataset.kind = ''; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; if (onOpen) onOpen(); const f = $('h2', sheet); if (f) { f.tabIndex = -1; f.focus({ preventScroll: true }); } }
  const close = () => { if (sheet.open) sheet.close(); };
  sheet.addEventListener('cancel', (e) => { if (sheet.dataset.must) e.preventDefault(); });
  sheet.addEventListener('close', () => { was = performance.now(); if (sheet.dataset.kind === 'lit') { S.note = null; keep(); } sheet.dataset.kind = ''; if (phase === 'ready') { paint(); setTimeout(queue, 60); } });
  const H = (t) => '<h2 id="yc-h">' + t + '</h2>';
  function showPick() {
    const o = Y.offers(S), by = (id) => Y.world().find((c) => c.id === id); if (!o.length) return;
    show(H(S.lit.length ? 'Which country next?' : 'Which country first?') + '<canvas class="yc__map" aria-hidden="true"></canvas><div class="yc__picks">' + o.map((c, i) => { const w = by(c.id); return '<button type="button" data-pick="' + i + '"><b>' + esc(w.name) + '</b><i>' + w.n + (w.n > 1 ? ' reactors' : ' reactor') + ' · ' + wh(c.need) + '</i><span>' + TWIST[c.twist] + '</span><span class="yc__gift">Gift: <b>' + GIFT[c.gift][0] + '</b>, ' + GIFT[c.gift][1] + '</span></button>'; }).join('') + '</div>', () => { map($('canvas', sheet), null, o.map((c) => c.id)); }); sheet.dataset.must = '1';
  }
  function showLit() {
    const n = S.note, first = n.id === 'chicago', c = Y.world().find((x) => x.id === n.id), opened = (!first && NEW[S.lit.length]) || ''; chord([0, 4, 7, 9, 12, 14], 0.09); buzz([20, 40, 60]);
    show(H(first ? 'It keeps itself going' : esc(c.name) + ' is lit') + '<canvas class="yc__map" aria-hidden="true"></canvas>' + (first ? '<p>On 2 December 1942, under a stadium in Chicago, people made one do this for the first time. Now light the world.</p>' : '<p><b>' + GIFT[n.gift][0] + '</b>: ' + GIFT[n.gift][1] + '.</p>' + (opened ? '<p>' + opened + '</p>' : '')) + '<button type="button" class="yc__go" data-ok="lit">' + (first ? 'See the map' : S.done ? 'Go on' : 'Next country') + '</button>', () => map($('canvas', sheet), first ? null : n.id)); sheet.dataset.kind = 'lit';
  }
  function showNews() { const n = NEWS[S.news]; tone(note(6), 0.3, 0.06, 'triangle'); tone(note(3), 0.5, 0.06, 'triangle', 0.16); show(H(n[0]) + '<p>' + n[1] + ' It lasts ' + Y.LAST + ' runs.</p><div class="yc__picks">' + ['a', 'b'].map((k, i) => { const c = Y.price(S, k), t = c ? (c < 0 ? 'Costs ' + wh(-c) + (S.e + c < 0 ? ', more than you have' : '') : '+' + wh(c) + ', now') : n[2 + i][1]; return '<button type="button" data-news="' + k + '"' + (S.e + c < 0 ? ' disabled' : '') + '><b>' + n[2 + i][0] + '</b><span>' + t + '</span></button>'; }).join('') + '</div>'); sheet.dataset.must = '1'; }
  const days = () => { const n = Math.max(1, Math.ceil((Date.now() - S.born) / 864e5)); return n + (n === 1 ? ' day' : ' days'); };
  function showEnd() { sure = 0;
    const text = 'I lit all ' + W.reactors.length + ' reactors on Earth in ' + S.done + ' runs, over ' + days() + '.'; chord([0, 4, 7, 12, 14, 16, 19], 0.1);
    const left = Object.keys(Y.GIFT).filter((k) => k !== 'grid' && k !== 'breed' && (S.perks || []).filter((x) => x === k).length < Y.GIFT[k]), rnd = Y.dice(S.seed + 'again'), three = []; while (three.length < 3) three.push(left.splice((rnd() * left.length) | 0, 1)[0]); const best = S.wins.length ? Math.min(...S.wins) : 0;
    show(H('Every reactor on Earth is lit') + '<canvas class="yc__map" aria-hidden="true"></canvas><p class="yc__big"><b>' + S.done + '</b> runs, ' + days() + (best ? '<span>your best: ' + Math.min(best, S.done) + '</span>' : '') + '</p><p>Longest chain ' + S.deep + '. Best run ' + wh(S.best) + '.</p><button type="button" class="yc__go" data-share="' + esc(text) + '">Send your score</button><h3>Again, with a gift from the start?</h3><div class="yc__picks">' + three.map((k) => '<button type="button" data-again="' + k + '"><b>' + GIFT[k][0] + '</b><span>' + GIFT[k][1] + '</span></button>').join('') + '</div><button type="button" class="yc__quiet" data-stay>Not now, keep playing</button>', () => map($('canvas', sheet))); sheet.dataset.must = '1';
  }
  function showAway(e, mins) { show(H('While you were away') + '<p class="yc__big"><b>+' + wh(e) + '</b></p><p>From ' + (S.lit.length === 1 ? 'one country' : S.lit.length + ' countries') + ' in ' + (mins >= 1440 ? 'a full day, the most they can store' : mins >= 90 ? Math.round(mins / 60) + ' hours' : mins + ' minutes') + '.</p><button type="button" class="yc__go" data-ok>Take it</button>'); }
  function showMenu() { sure = 0;
    const gifts = Object.keys(S.gifts).filter((k) => S.gifts[k]);
    show('<div class="yc__sheettop">' + H('Yellowcake') + '<button type="button" class="yc__quiet" data-ok>Close</button></div><canvas class="yc__map" aria-hidden="true"></canvas><p>' + S.lit.length + ' of ' + Y.world().length + ' countries lit. ' + runs(S.runs) + '. Longest chain ' + S.deep + '.' + (S.lit.length ? ' While you are away, the lit countries make ' + wh(Y.perMinute(S) * 60) + ' an hour, for up to a day.' : '') + '</p>'
      + '<h3>How it works</h3><ul><li>Tap an atom to split it. Its neutrons split the atoms they hit.</li><li>Drag your finger: it is water. It slows neutrons and steers them.</li><li>Each step of a chain pays more. Bright atoms pay most, and double if you shoot them yourself.</li></ul>'
      + (gifts.length ? '<h3>Your gifts</h3><ul>' + gifts.map((k) => '<li><b>' + GIFT[k][0] + (S.gifts[k] > 1 ? ' ×' + S.gifts[k] : '') + '</b>: ' + GIFT[k][1] + '</li>').join('') + '</ul>' : '')
      + '<h3>Your game</h3><p>It is saved on this device. To move it, copy its code and paste it on the other one.</p>' + (lost ? '<p class="yc__warn">This browser does not let the game save. Copy the code before you leave.</p>' : '') + '<p class="yc__row"><button type="button" class="yc__quiet" data-copy>Copy my code</button></p><label class="yc__code"><span>Paste a code here</span><textarea id="yc-code" rows="2" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea></label><p class="yc__row"><button type="button" class="yc__quiet" data-load>Use this code</button></p><p id="yc-word" role="status"></p><p class="yc__row">' + (S.done ? '<button type="button" class="yc__quiet" data-end>Start again with a gift</button>' : '') + '<button type="button" class="yc__quiet" data-wipe>Start over</button></p>'
      + '<p class="yc__note">Reactors are real and running now: <a href="https://pris.iaea.org/" rel="noopener">IAEA PRIS</a>, <a href="https://github.com/cristianst85/GeoNuclearData" rel="noopener">GeoNuclearData</a>. The rest is a game, not a simulation. <a href="#about" data-ok>About</a></p>', () => map($('canvas', sheet)));
  }
  let sure = 0;
  // another game takes the place of this one: from a code, another tab, or the start
  function adopt(s, theirs) { S = s; shown.e = S.e; phase = 'ready'; sheet.dataset.kind = ''; if (!theirs) keep(); lay(); money(); if (sheet.open) close(); else { paint(); queue(); } }
  sheet.addEventListener('click', (e) => {
    const b = e.target.closest('button, a'); if (!b) return; const d = b.dataset, word = (t) => { const n = $('#yc-word', sheet); if (n) n.textContent = t; };
    if ('pick' in d) { Y.choose(S, +d.pick); tone(note(5), 0.3, 0.06, 'triangle'); keep(); lay(); close(); } else if ('news' in d) { Y.answer(S, d.news); keep(); lay(); close(); } else if ('ok' in d) { keep(); close(); } else if ('end' in d) showEnd();
    else if ('share' in d) { const t = d.share + ' ' + location.origin + location.pathname; (navigator.share ? navigator.share({ text: t }) : navigator.clipboard.writeText(t).then(() => { b.textContent = 'Copied'; })).catch(() => {}); }
    else if ('stay' in d) { S.told = true; keep(); close(); } else if ('again' in d) { const o = S, s = Object.assign(fresh(), { sound: o.sound, tips: o.tips, wins: o.wins.concat(o.done), perks: (o.perks || []).concat(d.again) }); s.perks.forEach((k) => { s.gifts[k] = Math.min(Y.GIFT[k], (s.gifts[k] || 0) + 1); }); adopt(s); }
    else if ('copy' in d) { const c = pack(); (navigator.clipboard ? navigator.clipboard.writeText(c) : Promise.reject()).then(() => word('Copied.'), () => { const n = $('#yc-code', sheet); n.value = c; n.focus(); n.select(); word('Your code is in the box. Copy it from there.'); }); }
    else if ('load' in d) { try { adopt(unpack($('#yc-code', sheet).value)); } catch (x) { word('That code does not work. Paste all of it.'); } }
    else if ('wipe' in d) { if (Date.now() - sure < 4000) { const o = S; adopt(Object.assign(fresh(), { sound: o.sound, wins: o.wins.concat(o.done && !o.wins.includes(o.done) ? o.done : []) })); } else { sure = Date.now(); b.textContent = 'Tap again to lose this game'; setTimeout(() => { b.textContent = 'Start over'; }, 4000); } }
  });
  $('#yc-menu').addEventListener('click', () => { if (phase === 'after') ready(); if (!sheet.open) showMenu(); }); $('#yc-goal').addEventListener('click', () => { if (phase === 'after') return; if (!sheet.open) { if (phase === 'ready' && S.start && !S.here && Y.offers(S).length) showPick(); else showMenu(); } });
  $('#yc-snd').addEventListener('click', () => { S.sound = !S.sound; keep(); $('#yc-snd').innerHTML = svg(S.sound ? 'on' : 'off'); $('#yc-snd').setAttribute('aria-pressed', S.sound); tone(note(7), 0.2, 0.06, 'triangle'); });

  /* ---------- coming and going ---------- */
  // time away is saved up, and paid the next time nothing else is open
  const back = () => { S.idle = Math.min(864e5, (S.idle || 0) + clamp(Date.now() - (S.at || Date.now()), 0, 864e5)); S.at = Date.now(); };
  // the saved game may be newer than the one on this page: another tab, or a page the Back button brought back
  function sync() { try { const s = read(JSON.parse(localStorage.getItem(KEY))); if (!s || (s.seed === S.seed && (s.runs === S.runs || (phase === 'run' && s.runs < S.runs)))) return; adopt(s, true); say('This game went on in another tab'); } catch (e) { /* keep ours */ } }
  document.addEventListener('visibilitychange', () => { if (phase === 'load') return; if (document.hidden) keep(); else { was = performance.now(); sync(); back(); keep(); queue(); } });
  addEventListener('storage', (e) => { if (e.key === KEY && e.newValue && phase !== 'load') sync(); }); addEventListener('pageshow', (e) => { if (e.persisted && phase !== 'load') sync(); });
  addEventListener('pagehide', () => { if (phase !== 'load') keep(); });
  say('Loading'); fetch(ROOT + 'data/split.json').then((r) => { if (!r.ok) throw 0; return r.json(); }).then((d) => {
    W = d; const by = d.lands.map((name) => ({ id: name, name, n: 0, mw: 0, t: {} })); for (const r of d.reactors) { const c = by[r[2]]; c.n++; c.mw += r[6]; c.t[r[5]] = (c.t[r[5]] || 0) + 1; } Y.setWorld(by.map((c) => Object.assign(c, { type: c.t.FBR ? 'FBR' : Object.entries(c.t).sort((a, b) => b[1] - a[1])[0][0] })));
    if (S.here && !Y.world().some((c) => c.id === S.here.id)) S.here = null; if (S.note && S.note.id !== 'chicago' && !Y.world().some((c) => c.id === S.note.id)) S.note = null; shown.e = S.e; money(); say(''); phase = 'ready'; new ResizeObserver(size).observe(cv); back(); keep(); lay(); size(); paint(); queue(); requestAnimationFrame(frame);
  }).catch(() => { say('The game did not load. Check your connection and reload.'); });
  cv.yc = { get S() { return S; }, get g() { return g; }, get phase() { return phase; }, get view() { return view; }, put(s) { adopt(read(s)); }, S0: fresh }; // for the tests
})();
