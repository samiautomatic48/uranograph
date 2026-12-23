/* The page side of "Keep the lights on" (/play/fuel/). The rules are in fuel-game-core.js, the world in data/game.json.
   Pointing at a mine draws it on the chart; approving it can be taken back until the year is closed. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), F = window.FuelGame, box = $('game'); if (!F || !box) return;
  const LB = 2599.8, RULES = F.RULES, calm = matchMedia('(prefers-reduced-motion: reduce)'), num = (n) => n.toLocaleString('en-US');
  const mlb = (t) => ((t * LB) / 1e6).toLocaleString('en-US', { maximumFractionDigits: Math.abs(t) * LB < 1e7 ? 1 : 0 }), many = (n, one, more) => n + ' ' + (n === 1 ? one : more || one + 's');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const short = (s) => s.replace(/ \(.*\)/, ''), again = (e, cls) => { e.classList.remove(cls, 'is-new', 'is-yes', 'is-no'); void e.offsetWidth; e.classList.add(cls); };
  const keep = { get(s, k) { try { return JSON.parse(window[s].getItem('u.fuel.' + k)); } catch (e) { return null; } }, set(s, k, v) { try { if (v == null) window[s].removeItem('u.fuel.' + k); else window[s].setItem('u.fuel.' + k, JSON.stringify(v)); } catch (e) { /* private window */ } } };

  fetch('../../data/game.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((D) => {
    const LAST = D.years[D.years.length - 1], stamp = D.start + '.' + D.projects.length;
    let G, seed, beat = 0, moves = [], slots = [], cards = new Map(), look = null, sel = null, touch = false; // look: the mine being pointed at. sel: the card a finger has chosen
    const mine = (id) => G.built.find((b) => b.id === id && b.since === G.i), save = () => keep.set('sessionStorage', 'run', { seed, stamp, moves, beat });
    // a double click must not approve a mine and take it back, or close two years; and a click meant for the last screen must not land on the next
    let done = { k: '', t: 0 }, still = 0; const twice = (k) => { const t = performance.now(); if (done.k === k && t - done.t < 300) return true; done = { k, t }; return false; }, settle = () => { still = performance.now() + 400; };
    box.addEventListener('click', (e) => { if (performance.now() < still) { e.preventDefault(); e.stopPropagation(); } }, true);
    box.addEventListener('keydown', (e) => { if (e.repeat && e.key === 'Enter') e.preventDefault(); });
    const tooLate = (p) => G.i + p.lead >= D.years.length;
    const lateShare = (a) => a.filter((d) => d > 0).length / a.length, odds = 10 - Math.round(D.neverShare * 10);
    const chance = (p) => (!p.ready ? odds + ' in 10 built' : lateShare(p.kind === 'Restart' ? D.restarts : D.delays) > 0.5 ? 'Often late' : 'Mostly on time');

    /* ---------- the store: one drum is one month of what reactors need ---------- */
    const rack = $('g-rack'), drums = Array.from({ length: RULES.full }, () => { const d = el('i'); d.append(el('b')); rack.append(d); return d; }), extra = el('span'); rack.append(extra);
    const pips = Array.from({ length: RULES.bank }, () => { const p = el('i'); $('g-pips').append(p); return p; }), pipRow = (n) => { const s = el('span', 'fg__pips'); for (let i = 0; i < n; i++) s.append(el('i', 'is-on')); return s; };
    const full = (m) => Math.floor(m + 0.001); // whole months, as shown everywhere
    let had = 0; const inStore = () => $('g-stock').textContent + ' in store. ';
    function store() {
      const m = G.cover(), n = full(m), up = m >= had; had = m;
      drums.forEach((d, i) => { d.style.setProperty('--f', Math.max(0, Math.min(1, m - i)).toFixed(2)); d.style.setProperty('--d', (up ? i : drums.length - i) * 14 + 'ms'); });
      $('g-stock').textContent = many(n, 'month'); $('g-store').dataset.low = m < 3 ? '1' : '0'; extra.textContent = n > RULES.full ? '+' + (n - RULES.full) : '';
      const k = look && !mine(look) && !tooLate(G.project(look)) && G.costOf(look) <= G.go ? G.costOf(look) : 0; pips.forEach((p, i) => { p.className = i < G.go - k ? 'is-on' : i < G.go ? 'is-spend' : ''; }); $('g-go').textContent = G.go; $('g-gow').textContent = G.go === 1 ? 'go-ahead' : 'go-aheads';
    }

    /* ---------- the chart: a column a year, and the blue mark it has to reach ---------- */
    const plot = $('g-chart'), PARTS = ['base', 'mine', 'add', 'draw', 'short'], ticks = [100, 200, 300].map((v) => { const t = el('span', 'fg__tick', v); if (v === 100) t.append(el('br'), 'Mlb'); plot.append(t); return [t, (v * 1e6) / LB]; }), row = el('div', 'fg__cols'); plot.append(row);
    const cols = D.years.map((y) => { const c = el('div', 'fg__col'), s = el('div', 'fg__stack'), need = el('i', 'fg__need'), part = {}; PARTS.forEach((k) => { s.append((part[k] = el('i', 'is-' + k))); }); c.append(s, need, el('span', 'fg__y', String(y).slice(2))); row.append(c); return { c, part, need }; });
    let top = 0;
    const isDark = (q) => q.short >= D.perReactor / 2, firstDark = (o) => o.find((q) => !q.past && isDark(q));
    function headline(brief) {
      if (G.over) { const d = G.history.find((h) => h.dark); return d ? 'The lights went out in ' + d.year + '.' : 'The lights stayed on to ' + LAST + '.'; }
      const o = G.forecast(), a = firstDark(o), end = o[o.length - 1].months, glut = (m) => full(m) > RULES.full;
      if (look && !mine(look)) {
        const p = G.project(look), who = brief ? '.' : ' with ' + short(p.name) + '.', c = brief ? '' : ',', q = G.forecast(look), b = firstDark(q), left = full(q[q.length - 1].months), sum = (l) => l.reduce((t, x) => t + (x.past ? 0 : x.short), 0);
        if (tooLate(p)) return 'Opens after ' + LAST + '. Too late to help.';
        if (a && !b) return 'Lit to ' + LAST + who; if (a && b.y !== a.y) return 'Dark from ' + b.y + ', not ' + a.y + c + who;
        const less = a ? 1 - sum(q) / sum(o) : 0; if (a) return less > 0 ? Math.max(1, Math.round(less * 100)) + '% less dark' + who : 'Opens too late to help.'; return many(left, 'month') + ' left in ' + LAST + (glut(left) ? ', too much' + c : '') + who;
      }
      if (a) return a.y === G.year ? 'Reactors go dark this year.' : 'On today’s plans, reactors go dark in ' + a.y + '.';
      return glut(end) ? 'Lit to ' + LAST + ', but ' + many(full(end), 'month') + ' left over is too much.' : 'If all goes to plan, the lights stay on to ' + LAST + '.';
    }
    function chart() {
      const o = G.forecast(look && !mine(look) ? look : null), peak = Math.max(...o.map((q) => Math.max(q.need, q.base + q.mine + q.add))) * 1.05, pc = (v) => ((v / top) * 100).toFixed(2) + '%'; if (peak > top || peak < top * 0.85) top = peak;
      ticks.forEach(([t, v]) => { t.style.bottom = pc(v); t.hidden = v > top * 0.97; });
      o.forEach((q, i) => { const { c, part, need } = cols[i]; PARTS.forEach((k) => { part[k].style.height = pc(q[k]); }); need.style.bottom = pc(q.need); c.classList.toggle('is-past', q.past); c.classList.toggle('is-now', i === G.i && !G.over); });
      const ask = $('g-ask'); ask.textContent = headline(); if (ask.scrollWidth > ask.clientWidth + 1) ask.textContent = headline(true); ask.dataset.bad = (G.over ? o.some(isDark) : firstDark(o)) ? '1' : '0';
    }

    /* ---------- every reactor is a light: on the map, or as a band where there is no room for one ---------- */
    const cv = $('g-map'), cx = cv.getContext('2d'), land = new Path2D(D.map.land), order = D.lights.map((l, i) => i); let W = 0, H = 0, base = null, lamps = D.lights.map(() => ({ v: 0, from: 0, to: 0, at: 0 })), began = 0, frame = 0;
    const ink = (k) => getComputedStyle(box).getPropertyValue(k).trim();
    function size() {
      const r = cv.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); if (!r.width || !r.height) return; W = r.width; H = r.height; cv.width = Math.round(W * k); cv.height = Math.round(H * k); cx.setTransform(k, 0, 0, k, 0, 0);
      base = H / W > 0.25 ? W / D.map.w : 0; place(); paint(); names();
    }
    let spots = [];
    function place() {
      if (base) { spots = D.lights.map((l) => [l[0] * base, l[1] * base]); return; }
      const n = D.lights.length, rows = Math.max(3, Math.round(Math.sqrt((n * H) / W))), per = Math.ceil(n / rows), at = []; D.lights.map((l, i) => i).sort((p, q) => D.lights[p][2] - D.lights[q][2] || p - q).forEach((k, i) => { at[k] = [((Math.floor(i / rows) + 0.5) * W) / per, (((i % rows) + 0.5) * H) / rows]; }); spots = at; // reactors still to open wait at the end of the band
    }
    // which lights are on after a year: those running that year, less the share that had no fuel
    function lights(quick) {
      const h = G.history[G.history.length - 1], i = Math.min(G.i, D.years.length - 1), run = order.filter((k) => D.lights[k][2] <= i && i <= D.lights[k][3]), off = h && h.dark ? Math.max(1, Math.round((h.short / h.need) * run.length)) : 0, on = new Set(run.slice(off)), here = new Set(run);
      lamps.forEach((l, k) => { l.from = l.v; l.to = on.has(k) ? 1 : here.has(k) ? 0.001 : 0; l.at = 60 + ((k * 7919) % 97) * 4; });
      const c = $('g-lit'); c.textContent = h && h.dark ? many(h.dark, 'reactor') + ' dark' : 'All reactors lit'; c.dataset.bad = off ? '1' : '0';
      began = performance.now() - (quick || calm.matches ? 5000 : 0); cancelAnimationFrame(frame); (function step() { paint(); if (performance.now() - began < 700) frame = requestAnimationFrame(step); })();
    }
    function paint() {
      if (!W) return; const now = performance.now() - began, C = { lit: ink('--glow-demand'), dead: ink('--dark'), land: ink('--plate-land'), mine: ink('--glow-supply'), ink: ink('--plate-ink'), dim: ink('--plate-ink-3') }, r = base ? Math.max(1.05, W / 520) : Math.min(1.7, W / 210);
      cx.clearRect(0, 0, W, H); if (base) { cx.save(); cx.scale(base, base); cx.strokeStyle = C.land; cx.lineWidth = 0.8 / base; cx.globalAlpha = 0.8; cx.stroke(land); cx.restore(); }
      lamps.forEach((l, k) => { const t = Math.max(0, Math.min(1, (now - l.at) / 110)); l.v = l.from + (l.to - l.from) * t; });
      const dot = (test, color, rad, alpha) => { cx.fillStyle = color; cx.globalAlpha = alpha; cx.beginPath(); lamps.forEach((l, k) => { if (!test(l)) return; const [x, y] = spots[k]; cx.moveTo(x + rad, y); cx.arc(x, y, rad, 0, 7); }); cx.fill(); };
      if (base) dot((l) => l.v > 0.5, C.lit, r * 2.6, 0.16); dot((l) => l.v > 0.5, C.lit, r, 1); dot((l) => l.v > 0.002 && l.v <= 0.5, C.dead, r * 1.6, 1); dot((l) => l.v > 0 && l.v <= 0.002, C.dead, r * 0.75, 0.6); // a red flash, then an ember
      if (base) {
        const ring = (at, rad, color, fill, w) => { cx.beginPath(); cx.arc(at[0] * base, at[1] * base, rad, 0, 7); cx.lineWidth = w || 1.6; if (fill) { cx.fillStyle = color; cx.fill(); } else { cx.strokeStyle = color; cx.stroke(); } }, R = Math.max(2.6, W / 190); cx.globalAlpha = 1;
        G.built.forEach((b) => { const at = G.project(b.id).at; if (b.lost) { const x = at[0] * base, y = at[1] * base; cx.strokeStyle = C.dim; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(x - R, y - R); cx.lineTo(x + R, y + R); cx.moveTo(x + R, y - R); cx.lineTo(x - R, y + R); cx.stroke(); } else ring(at, R, C.mine, b.open); });
        if (look) { const p = G.project(look), x = p.at[0] * base, y = p.at[1] * base, left = x > W * 0.72; ring(p.at, R * 2.6, C.mine); ring(p.at, R * 0.9, C.mine, true); cx.font = '500 11px "Martian Mono", ui-monospace, monospace'; cx.textAlign = left ? 'right' : 'left'; cx.lineWidth = 4; cx.strokeStyle = ink('--plate'); cx.lineJoin = 'round'; const tx = x + (left ? -1 : 1) * (R * 2.6 + 6); cx.strokeText(p.country, tx, y + 4); cx.fillStyle = C.ink; cx.fillText(p.country, tx, y + 4); }
      }
      cx.globalAlpha = 1;
    }
    new ResizeObserver(size).observe(cv);

    /* ---------- the mines on offer ---------- */
    const deck = $('g-cards'), kept = $('g-kept');
    function card(id) {
      const p = G.project(id), k = G.costOf(id), b = el('button', 'fgc'), h = el('span', 'fgc__h'), n = el('span', 'fgc__n'), d = el('span', 'fgc__d'), go = el('span', 'fgc__go'); b.type = 'button'; b.dataset.id = id; if (!p.ready) b.dataset.maybe = '1';
      h.append(el('b', '', short(p.name)), pipRow(k)); const size = el('span'); size.append(el('b', '', '+' + mlb(p.t)), ' Mlb', el('span', 'fgc__long', ' a year')); n.append(size, el('span', 'fgc__y', many(p.lead, 'year'))); d.append(el('span', '', p.kind), el('span', '', chance(p)));
      b.append(h, el('span', 'fgc__c', p.country), n, d, go);
      b.onpointerdown = (e) => { touch = e.pointerType !== 'mouse'; }; b.onpointercancel = () => { touch = false; }; b.onpointerenter = (e) => { if (e.pointerType === 'mouse') point(id); }; b.onpointerleave = (e) => { if (e.pointerType === 'mouse') point(sel); };
      b.onfocus = () => { if (b.matches(':focus-visible') && !touch) { point(id); say($('g-ask').textContent); } }; b.onblur = () => { if (look === id && !touch) point(sel); };
      b.onclick = () => { const f = touch; touch = false; choose(id, f); }; return b;
    }
    function choose(id, finger) {
      if (G.over || !slots.includes(id)) return; const p = G.project(id), k = G.costOf(id), name = short(p.name);
      if (mine(id)) { if (twice(id)) return; undo(id); const c = cards.get(id); if (!finger && (c.matches(':hover') || c.matches(':focus-visible'))) point(id); return; }
      if (tooLate(p)) { again(cards.get(id), 'is-no'); sel = finger ? id : null; point(id); say($('g-ask').textContent); return; }
      if (finger && sel !== id) { sel = id; point(id); say($('g-ask').textContent + ' Tap again to approve.'); align(); return; }
      if (k > G.go) { again(cards.get(id), 'is-no'); say('Needs ' + k + ', you have ' + G.go + '. Go-aheads you do not use carry over, up to ' + RULES.bank + '.'); sel = finger ? id : null; point(id); return; }
      if (twice(id)) return; G.approve(id); moves.push(id); sel = null; look = null; draw(); again(cards.get(id), 'is-yes'); say(name + ' approved. ' + $('g-ask').textContent + ' ' + many(G.go, 'go-ahead') + ' left.');
    }
    function undo(id) { if (!G.undo(id)) return; moves.push('-' + id); sel = null; look = null; draw(); say(short(G.project(id).name) + ' taken back. ' + many(G.go, 'go-ahead') + '.'); }
    function point(id) { if (look === id && !sel) return; look = id; store(); chart(); states(); paint(); }
    // the cards stay in their places; only the ones that left are replaced
    function deal() {
      const fresh = G.hand.filter((id) => !slots.includes(id)); slots = slots.map((id) => (G.hand.includes(id) ? id : fresh.shift())).concat(fresh).filter(Boolean); let n = 0;
      const old = [...deck.children]; slots.forEach((id, i) => { if (old[i] && old[i].dataset.id === id) return; const c = card(id); cards.set(id, c); c.classList.add('is-new'); c.style.setProperty('--i', n++); if (old[i]) old[i].replaceWith(c); else deck.append(c); }); old.slice(slots.length).forEach((c) => c.remove());
    }
    function states() {
      slots.forEach((id) => {
        const c = cards.get(id), p = G.project(id), k = G.costOf(id), on = !!mine(id), late = !on && tooLate(p), poor = !on && (late || k > G.go); c.setAttribute('aria-pressed', on); c.classList.toggle('is-poor', poor); c.classList.toggle('is-late', late); c.classList.toggle('is-sel', sel === id);
        c.querySelector('.fgc__go').textContent = on ? '✓\u2002Approved' : late ? 'Opens ' + (G.year + p.lead) + ', too late' : poor ? 'Needs ' + k + ', you have ' + G.go : sel === id && p.ready ? 'Tap again to approve' : (sel === id ? 'Tap again, ' : 'Approve, ') + chance(p).toLowerCase(); c.querySelector('.fgc__go').dataset.alt = on ? 'Take back' : '';
        c.setAttribute('aria-label', p.name + ', ' + p.country + '. ' + p.kind + ', ' + (p.ready ? 'gets built, ' + chance(p).toLowerCase() : odds + ' in 10 like it get built') + '. ' + mlb(p.t) + ' million pounds a year. Its owner says ' + many(p.lead, 'year') + ', so ' + (G.year + p.lead) + '. Costs ' + many(k, 'go-ahead') + (late ? '. Too late to help' : poor ? ', you have ' + G.go : '') + '.');
      });
    }
    // a long name is set in a narrower cut of the same type, so two mines never look alike
    function names() { slots.forEach((id) => { const b = cards.get(id).querySelector('.fgc__h b'); b.classList.remove('is-long'); if (b.scrollWidth > b.clientWidth) b.classList.add('is-long'); }); }
    if (document.fonts) document.fonts.ready.then(() => { if (G) names(); });
    function draw() {
      store(); chart(); states(); paint(); names(); $('g-year').textContent = G.over ? LAST : G.year;
      const out = G.built.filter((b) => b.since === G.i && !slots.includes(b.id)); kept.textContent = ''; kept.hidden = !out.length || G.over; out.forEach((b) => { const x = el('button', 'btn'); x.append(el('span', '', '✓ ' + short(b.name)), el('i', '', '✕')); x.type = 'button'; x.setAttribute('aria-label', 'Take back ' + b.name); x.onclick = () => { if (twice('kept')) return; undo(b.id); $('g-next').focus({ preventScroll: true }); }; kept.append(x); });
      const s = $('g-stretch'), w = $('g-swap'), two = (b, t, u) => { b.textContent = ''; b.append(el('span', '', t), ' ', el('small', '', u)); };
      two(s, 'Save fuel', G.stretched ? 'On this year' : G.stretch ? Math.round(RULES.stretchCut * 100) + '% less, ' + G.stretch + ' left' : 'None left'); s.setAttribute('aria-pressed', G.stretched); s.disabled = G.over || (!G.stretched && !G.stretch); s.title = 'Reactors get by on ' + Math.round(RULES.stretchCut * 100) + '% less uranium this year.';
      const rest = G.deck.some((id) => !tooLate(G.project(id))); two(w, 'Other mines', !rest ? 'Too late' : G.swapped ? 'Next year' : 'Once a year'); w.disabled = G.over || G.swapped || !rest; w.classList.toggle('is-tip', !w.disabled && slots.every((id) => mine(id) || tooLate(G.project(id)))); w.title = 'Put these back and look at others.'; $('g-next').textContent = 'Close ' + (G.over ? LAST : G.year); if (!G.over) save();
    }

    /* ---------- news ---------- */
    let told = 0; const say = (t) => { const v = $('g-live'); clearTimeout(told); told = setTimeout(() => { v.textContent = v.textContent === t ? t + '\u00a0' : t; }, 60); };
    const narrow = () => box.clientWidth < 520, some = (l) => { const room = narrow() ? 22 : 34; let t = '', n = 0; for (const x of l) { if (n && (t + ', ' + x).length > room) break; t += (n ? ', ' : '') + x; n++; } return t + (n < l.length ? ' and ' + (l.length - n) + ' more' : ''); };
    const force = (e, y) => { const to = Math.min(LAST, y + e.years - 1); return (e.side === 'need' ? 'Need ' : '') + (e.t < 0 ? '−' : '+') + mlb(Math.abs(e.t)) + ' Mlb ' + (e.years > 13 ? 'for good.' : to === y ? 'in ' + y + '.' : (narrow() ? 'to ' : 'through ') + to + '.'); };
    // d: whole months the store gained. Each line: kind, text as shown, the same in full, and the same in two words for when there is no room
    function lines(r, d) {
      const l = [], of = (t) => r.news.filter((n) => n.type === t), nm = (n) => short(n.name), late = (n) => (n.late > 0 ? many(n.late, 'year') + ' late' : 'on time'), put = (kind, text, more) => l.push({ kind, text, full: text, ...more });
      if (r.dark) put('dark', many(r.dark, 'reactor') + ' went dark.'); of('shock').forEach((n) => put(n.kind, n.text + ' ' + force(n.ref, r.year), { ref: n.ref, cut: n.text.length })); of('flood').forEach((n) => put('bad', nm(n) + ' floods. Two more years.', { ref: n.ref, cut: nm(n).length + 8 }));
      const group = (t, kind, one, lead, each, brief) => { const x = of(t), n = x.length; if (n === 1) put(kind, nm(x[0]) + one(x[0]), { brief: brief(1) }); else if (n) put(kind, n + lead + some(x.map(nm)) + '.', { full: n + lead + x.map(each).join(', ') + '.', brief: brief(n) }); };
      group('open', 'good', (n) => ' opens ' + late(n) + '.', ' open: ', (n) => nm(n) + ' ' + late(n), (n) => n + (n === 1 ? ' opens' : ' open')); group('lost', 'bad', () => ' is never built.', ' never built: ', nm, (n) => n + ' never built'); group('slip', 'bad', () => ' slips a year.', ' slip a year: ', nm, (n) => n + (n === 1 ? ' slips' : ' slip'));
      if (!l.length) put('ok', 'A quiet year.' + (d > 0 ? ' ' + many(d, 'more month') + ' in store.' : d < 0 ? ' ' + many(-d, 'month') + ' less in store.' : '')); return l;
    }
    function news(year, all) {
      const host = $('g-news'), ul = el('ul'), tag = el('p', 'label', year), list = all.slice(); host.textContent = ''; host.scrollTop = 0; host.append(tag, ul);
      const room = Math.max(3, Math.floor((host.clientHeight - parseFloat(getComputedStyle(host).paddingTop) + 2) / parseFloat(getComputedStyle(tag).lineHeight))); while (list.length > room && list[list.length - 2].brief) { const b = list.pop(), a = list.pop(), brief = a.brief + ', ' + b.brief; list.push({ kind: 'bad', text: brief + '.', full: a.full + ' ' + b.full, brief }); }
      list.forEach((n, i) => { const li = el('li'); li.dataset.kind = n.kind; li.style.setProperty('--i', i); if (n.full !== n.text) li.title = n.full; if (n.ref) { const b = el('button', '', n.text.slice(0, n.cut)); b.type = 'button'; b.append(el('span', 'vh', ' It happened in ' + n.ref.when.slice(0, 4) + '. Read about it.')); b.onclick = () => fact(n.ref); li.append(b, el('span', '', n.text.slice(n.cut))); } else li.append(el('span', '', n.text)); ul.append(li); });
    }
    function fact(e) { const m = e.when.length > 4 ? new Date(e.when.slice(0, 7) + '-15').toLocaleString('en-US', { month: 'long', year: 'numeric' }) : e.when; $('g-when').textContent = 'It happened, ' + m; $('g-what').textContent = e.what; $('g-src').href = e.url; $('g-fact').showModal(); }
    $('g-shut').onclick = () => $('g-fact').close(); $('g-fact').onclick = (e) => { if (e.target === $('g-fact')) $('g-fact').close(); };

    /* ---------- a year ---------- */
    // on a phone, bring the whole turn onto the screen once the player starts
    const align = () => { const r = box.getBoundingClientRect(); if (innerWidth < 900 && r.top > 70 && r.bottom > innerHeight + 4) box.scrollIntoView({ block: 'start', behavior: calm.matches ? 'instant' : 'smooth' }); };
    $('g-stretch').onclick = () => { if (twice('save')) return; if (G.stretched) { G.unstretch(); moves.push('/spend'); } else if (G.useStretch()) moves.push('/save'); draw(); say((G.stretched ? 'Saving fuel this year. ' : 'Not saving. ') + $('g-ask').textContent); };
    $('g-swap').onclick = () => { if (!G.swap()) return; moves.push('/swap'); sel = look = null; deal(); draw(); say(G.hand.length + ' other mines on offer.'); if ($('g-swap').disabled && slots[0]) $('g-next').focus({ preventScroll: true }); };
    $('g-next').onclick = () => {
      if (G.over || twice('next')) return; const i = G.i, was = full(G.cover()), r = G.next(), d = full(G.cover()) - was; moves.push('/next'); sel = look = null; touch = false; align();
      deal(); draw(); lights(); again(cols[i].c, 'is-pour'); if (r.dark) again(box, 'is-out'); else box.classList.remove('is-out');
      const l = lines(r, d); news(r.year, l); say(r.year + '. ' + l.map((n) => n.full).join(' ') + ' ' + inStore() + (G.over ? '' : 'Now ' + G.year + ', ' + many(G.go, 'go-ahead') + '. ' + $('g-ask').textContent));
      if (G.over) setTimeout(() => end(r.final), calm.matches ? 0 : 950);
    };
    deck.onkeydown = (e) => { const all = [...deck.children], i = all.indexOf(document.activeElement); if (i < 0) return; const per = all.filter((c) => c.offsetTop === all[0].offsetTop).length, to = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + per, ArrowUp: i - per }[e.key]; if (to != null) { e.preventDefault(); if (all[to]) all[to].focus(); } };
    document.addEventListener('pointerdown', (e) => { if (sel && !e.target.closest('.fgc')) { sel = null; point(null); } });

    /* ---------- the end ---------- */
    const title = (s, lost) => (!lost ? 'Every light stayed on.' : s >= 90 ? 'Nearly all lit.' : s >= 70 ? 'A few flickers.' : s >= 40 ? 'A dim decade.' : 'Lights out.'), SQ = { '🟩': ['ok', 'covered'], '🟧': ['low', 'under 3 months in store'], '🟦': ['much', 'far too much'], '⬛': ['dark', 'reactors dark'] };
    const text = (f) => 'Keep the lights on: ' + f.score + '/100\n' + f.squares + '\nCan you beat it?\nhttps://uranograph.com/play/fuel/?world=' + seed + '&beat=' + f.score;
    function end(f) {
      if (!G.over) return; const h = $('g-end'), best = keep.get('localStorage', 'best') || 0, sq = [...f.squares].map((c) => SQ[c]); if (f.score > best) keep.set('localStorage', 'best', f.score); keep.set('sessionStorage', 'run', null); h.textContent = '';
      const out = G.history.filter((x) => x.dark), m = G.history[G.history.length - 1].months, spare = m > RULES.full, why = f.lost ? (out.length > 1 ? 'Up to ' + num(Math.max(...out.map((x) => x.dark))) + ' reactors dark, over ' + out.length + ' years.' : many(f.lost, 'reactor') + ' dark in ' + out[0].year + '.') + (spare ? ' And ' + many(full(m), 'month') + ' of uranium unsold.' : '') : spare ? 'But ' + many(full(m), 'month') + ' of uranium sits unsold.' : many(full(m), 'month') + ' left in store.';
      const s = el('p', 'fg__score'); s.id = 'g-score'; s.append(el('b', '', f.score), ' ', el('span', '', '/ 100')); const say2 = el('h2', '', title(f.score, f.lost)); say2.id = 'g-title'; h.append(s, say2, el('p', 'fg__why', why + ' ' + (beat && f.score > beat ? 'You beat ' + beat + '.' : beat && f.score === beat ? 'Level with ' + beat + '.' : beat ? beat + ' still stands.' : f.score > best && best ? 'Your best yet.' : best > f.score ? 'Your best is ' + best + '.' : '')));
      const ol = el('ol', 'fg__sq'); sq.forEach(([k, t], i) => { const li = el('li'); li.dataset.s = k; li.style.setProperty('--i', i); li.append(el('span', 'vh', D.years[i] + ' ' + t)); ol.append(li); }); const key = el('p', 'fg__sk'); key.setAttribute('aria-hidden', 'true'); Object.values(SQ).filter(([k]) => sq.some((q) => q[0] === k)).forEach(([k, t]) => { const x = el('span', '', t); x.dataset.s = k; key.append(x); }); h.append(ol, key);
      const a = el('p', 'fg__acts'), sh = el('button', 'btn fg__share', 'Share'), ag = el('button', 'btn fg__next', 'Play again'); sh.type = ag.type = 'button'; const ok = (t) => { sh.textContent = t; say(t); setTimeout(() => { sh.textContent = 'Share'; }, 1800); };
      sh.onclick = () => { if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ text: text(f) }).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(text(f)).then(() => ok('Copied'), () => ok('Could not copy')); else ok('Could not copy'); };
      const go = (w, b) => { settle(); begin(w, b); if (innerWidth < 900) box.scrollIntoView({ block: 'start', behavior: 'instant' }); const c = deck.firstChild; if (c) c.focus({ preventScroll: true }); }; ag.onclick = () => { history.replaceState(null, '', location.pathname); go(fresh(), 0); }; a.append(sh, ag); h.append(a);
      if (window.Crowd) window.Crowd.show(a, 'fuel', f.score);
      const fate = [['On time', (b) => b.open && b.opens - b.since - b.says <= 0], ['Late', (b) => b.open && b.opens - b.since - b.says > 0], ['Never built', (b) => b.lost], ['Not open yet', (b) => !b.open && !b.lost]], dl = el('dl', 'fg__fate');
      fate.forEach(([t, test]) => { const l = G.built.filter(test); if (!l.length) return; const w = el('div'); const dd = el('dd'); l.forEach((b, i) => { const p = G.project(b.id), x = el(p.page ? 'a' : 'span', '', short(b.name)); if (p.page) x.href = '../../' + p.page; dd.append(i ? ', ' : '', x, t === 'Late' ? '\u00a0' + many(b.opens - b.since - b.says, 'year').replace(' ', '\u00a0') : ''); }); w.append(el('dt', '', t + ' ' + l.length), dd); dl.append(w); }); if (G.built.length) h.append(el('h3', 'label', 'What became of your mines'), dl);
      const more = el('p', 'fg__more'), same = el('button', '', 'This world again'), nx = el('a', '', 'Next: Where on Earth?'); same.type = 'button'; same.onclick = () => go(seed, Math.max(beat, f.score)); nx.href = '../'; more.append(nx, same); h.append(more);
      settle(); h.hidden = false; box.dataset.state = 'end'; box.classList.remove('is-out'); size(); h.focus({ preventScroll: true }); const r = box.getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight / 3) box.scrollIntoView({ block: 'start', behavior: 'instant' });
    }

    const fresh = () => Math.floor(Math.random() * 99999) + 1;
    // run: the moves of a game that was cut short (the page was closed or reloaded), played through again
    function begin(s, b, run) {
      seed = s; beat = b || 0; moves = run || []; G = F.create(D, seed); look = sel = null; top = had = 0; let r = null, d = 0, offer = G.hand.slice();
      for (const m of moves) { if (m === '/next') { d = -full(G.cover()); r = G.next(); d += full(G.cover()); } else if (m === '/swap') G.swap(); else if (m === '/save') G.useStretch(); else if (m === '/spend') G.unstretch(); else if (!(m[0] === '-' ? G.undo(m.slice(1)) : G.approve(m))) throw new Error('not the same game'); if (m === '/next' || m === '/swap') offer = G.hand.slice(); }
      const mix = (k) => Math.imul((k + 1) ^ seed, 0x9e3779b1) >>> 0; order.sort((p, q) => mix(p) - mix(q)); // which lights go first
      slots = []; cards.clear(); deck.textContent = ''; offer.forEach((id, i) => { const c = card(id); c.classList.add('is-new'); c.style.setProperty('--i', i); cards.set(id, c); slots.push(id); deck.append(c); });
      $('g-end').hidden = true; box.dataset.state = 'play'; size(); draw(); lights(true);
      if (r) news(r.year, lines(r, d)); else news('Goal', [{ kind: 'dark', text: 'Red means reactors with no uranium.' }, { kind: 'good', text: 'Approve mines years ahead. Some never open.' }, beat ? { kind: 'ok', text: 'Score to beat in this world: ' + beat + '.' } : { kind: 'ok', text: 'Unspent go-aheads carry over, up to ' + RULES.bank + '.' }].map((n) => ({ ...n, full: n.text })));
      if (G.over) end(G.score());
    }
    const q = new URLSearchParams(location.search), w = parseInt(q.get('world'), 10), b = parseInt(q.get('beat'), 10), world = w > 0 && w < 1e6 ? w : 0, was = keep.get('sessionStorage', 'run'), goal = b > 0 && b <= 100 ? b : 0;
    try { if (!was || was.stamp !== stamp || !was.moves.length || (world && world !== was.seed)) throw new Error('new'); begin(was.seed, goal || was.beat, was.moves); } catch (e) { begin(world || fresh(), world ? goal : 0); }
    window.__game = { get G() { return G; }, begin, text }; // for the site's own tests
  }).catch((e) => { $('g-ask').textContent = 'The game could not load. Try again in a minute.'; throw e; });
})();
