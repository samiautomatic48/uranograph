/* The daily puzzle at /play/: find today's mine or power station on the globe in five tries.
   The order of places is fixed in data/puzzle.json, so everyone gets the same one each day and a data update never
   changes a past or future day. Streaks live in this browser only. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), R = 6371, TRIES = 5, HIT = 150; // a guess within 150 km finds it
  const store = { get(k) { try { return JSON.parse(localStorage.getItem('u.puzzle.' + k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('u.puzzle.' + k, JSON.stringify(v)); } catch (e) { /* private window */ } } };
  const dist = (a, b) => d3.geoDistance(a, b) * R, km = (v) => (v < 10 ? 'under 10' : Math.round(v < 1000 ? v : Math.round(v / 10) * 10).toLocaleString('en-US')) + ' km';
  const bearing = (a, b) => { const r = Math.PI / 180, y = Math.sin((b[0] - a[0]) * r) * Math.cos(b[1] * r), x = Math.cos(a[1] * r) * Math.sin(b[1] * r) - Math.sin(a[1] * r) * Math.cos(b[1] * r) * Math.cos((b[0] - a[0]) * r); return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360; };
  const POINT = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  const block = (d) => (d <= HIT ? '🟩' : d <= 750 ? '🟨' : d <= 2500 ? '🟧' : d <= 6000 ? '🟥' : '⬛');

  Promise.all([fetch('../data/puzzle.json').then((r) => r.json()), fetch('../data/borders.json').then((r) => r.json())]).then(([D, borders]) => {
    const today = () => { const n = new Date(), e = D.epoch.split('-'); return Math.round((Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) - Date.UTC(+e[0], e[1] - 1, +e[2])) / 864e5) + 1; };
    let day = Math.max(1, today()), mode = 'daily', place, guesses, pin, done, won;

    const globe = window.PocketGlobe($('pg'), borders, {
      lon: 25, lat: 20,
      onPick(lon, lat) { if (done) return; pin = [lon, lat]; $('go').disabled = false; $('go').textContent = 'Guess here'; globe.kick(); },
      draw(ctx, g) {
        const dot = (p, color, r, ring) => { if (!g.seen(p[0], p[1])) return; const q = g.at(p[0], p[1]); ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 7); ctx.fillStyle = color; ctx.fill(); if (ring) { ctx.lineWidth = 2; ctx.strokeStyle = ring; ctx.stroke(); } };
        (guesses || []).forEach((x, i) => { dot(x.p, x.d <= HIT ? '#46B894' : '#E8ECE2', 4.5, '#0B0E0A'); if (g.seen(x.p[0], x.p[1])) { const q = g.at(x.p[0], x.p[1]); ctx.fillStyle = '#BCC3B4'; ctx.font = '600 11px Archivo, sans-serif'; ctx.fillText(String(i + 1), q[0] + 8, q[1] + 4); } });
        if (done && place) {
          const best = guesses.reduce((a, b) => (b.d < a.d ? b : a)); g.path({ type: 'LineString', coordinates: [best.p, place.at] }); ctx.setLineDash([4, 4]); ctx.strokeStyle = '#BCC3B4'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.setLineDash([]);
          dot(place.at, place.kind === 'mine' ? '#FFC21A' : '#5F9DFF', 8, '#E8ECE2');
        } else if (pin && g.seen(pin[0], pin[1])) {
          const q = g.at(pin[0], pin[1]); ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0], q[1] - 20); ctx.strokeStyle = '#FFC21A'; ctx.lineWidth = 2; ctx.stroke(); ctx.beginPath(); ctx.arc(q[0], q[1] - 24, 6, 0, 7); ctx.fillStyle = '#FFC21A'; ctx.fill();
        }
      },
    });
    const pg = $('pg'), lands = topojson.feature(borders, borders.objects.countries).features;
    const under = (p) => { const f = lands.find((x) => d3.geoContains(x, p)); return f ? f.properties.name : 'the sea'; }; // for screen readers: what the pin is on
    let keys = false; document.addEventListener('keydown', () => { keys = true; }, true); document.addEventListener('pointerdown', () => { keys = false; }, true); // a finger or mouse gets no focus ring
    const refocus = (e) => e.focus({ preventScroll: true, focusVisible: keys }), goText = () => (pin ? 'Guess here' : keys && document.activeElement === pg ? 'Use the arrow keys' : 'Tap the globe');
    ['focus', 'blur'].forEach((n) => pg.addEventListener(n, () => { $('go').textContent = goText(); }));
    $('zin').onclick = () => globe.zoomBy(1.6); $('zout').onclick = () => globe.zoomBy(1 / 1.6);

    function li(host, cls, a, b) { const x = document.createElement('li'); if (cls) x.className = cls; const s = document.createElement('span'); s.textContent = a; x.append(s); if (b) { const t = document.createElement('b'); t.textContent = b; x.append(t); } host.append(x); return x; }
    function start(p, m) {
      mode = m; place = p; guesses = []; pin = null; done = won = false;
      $('p-no').textContent = m === 'daily' ? 'No. ' + day : 'Practice';
      const saved = m === 'daily' ? store.get('day') : null;
      if (saved && saved.day === day) { guesses = saved.guesses.map((g) => ({ p: g, d: dist(g, place.at) })); if (guesses.some((g) => g.d <= HIT) || guesses.length >= TRIES) finish(true); }
      render(); globe.turnTo(25, 20, 1);
    }
    function render() {
      const clues = $('clues'); clues.textContent = '';
      place.clues.slice(0, done ? place.clues.length : 1 + guesses.length).forEach((c, i) => li(clues, i === guesses.length && i && !done ? 'is-new' : '', c));
      const g = $('tries'); g.textContent = '';
      guesses.forEach((x) => li(g, x.d <= HIT ? 'is-hit' : '', x.d <= HIT ? 'Found it' : 'Go ' + POINT[Math.round(bearing(x.p, place.at) / 45) % 8], km(x.d)));
      $('left').textContent = done ? '' : TRIES - guesses.length + (TRIES - guesses.length === 1 ? ' try left' : ' tries left');
      const b = $('go'); b.hidden = done; b.disabled = !pin; b.textContent = goText();
      globe.kick();
    }
    function guess() {
      if (!pin || done) return;
      const x = { p: pin, d: dist(pin, place.at) }; guesses.push(x); pin = null;
      if (mode === 'daily') store.set('day', { day, guesses: guesses.map((g) => g.p.map((v) => +v.toFixed(3))) });
      if (x.d <= HIT || guesses.length >= TRIES) finish(false);
      render();
      // the button has gone, so the focus moves on: to the answer when it is over, else back to the globe
      if (done) show(); else refocus(pg);
      const left = TRIES - guesses.length, far = x.d <= HIT ? '' : km(x.d) + ' away. ';
      $('say').textContent = done ? far + $('r-head').textContent + ' ' + $('r-name').textContent + '.' : far + 'Go ' + POINT[Math.round(bearing(x.p, place.at) / 45) % 8] + '. ' + place.clues[guesses.length] + ' ' + left + (left === 1 ? ' try left.' : ' tries left.');
    }
    function show() {
      const box = $('result'); refocus(box);
      const r = box.getBoundingClientRect(), by = Math.min(r.bottom + 12 - innerHeight, r.top - 72); if (by > 0) scrollBy(0, by); // bring all of it into view
    }
    function finish(again) {
      done = true; const best = Math.min(...guesses.map((g) => g.d)); won = best <= HIT;
      if (mode === 'daily' && !again) {
        const s = store.get('stats') || { played: 0, won: 0, streak: 0, best: 0, last: 0 };
        s.played++; if (won) { s.won++; s.streak = s.last === day - 1 ? s.streak + 1 : 1; s.last = day; s.best = Math.max(s.best, s.streak); } else s.streak = 0;
        store.set('stats', s);
      }
      const s = store.get('stats') || { played: 0, won: 0, streak: 0, best: 0 };
      $('r-head').textContent = won ? (guesses.length === 1 ? 'First try.' : 'Found in ' + guesses.length + '.') : 'It was here.';
      const l = document.createElement('a'), ofLand = /^countries\//.test(place.page || ''); if (place.page) l.href = '../' + place.page; l.textContent = ofLand ? place.country : place.name; // the link is on what its page is about
      $('r-name').replaceChildren(...(ofLand ? [place.name + ', ', l] : [l, ', ' + place.country])); $('r-fact').textContent = place.fact;
      $('r-stats').textContent = mode === 'daily' ? s.played + ' played · ' + s.won + ' found · streak ' + s.streak + ' · best ' + s.best : '';
      if (window.Crowd) window.Crowd.show($('r-stats'), mode === 'daily' && 'puzzle', won ? guesses.length : TRIES + 1, window.Crowd.dayOf(D.epoch, day));
      $('result').hidden = false;
      setTimeout(() => globe.turnTo(place.at[0], Math.max(-60, Math.min(60, place.at[1])), 2.2), again ? 0 : 500);
    }
    const text = () => 'Uranograph ' + (mode === 'daily' ? 'daily No. ' + day : 'practice') + '\n' + guesses.map((g) => block(g.d)).join('') + ' ' + (won ? guesses.length : 'X') + '/' + TRIES + (won ? '' : ' · closest ' + km(Math.min(...guesses.map((g) => g.d)))) + '\nhttps://uranograph.com/play/';
    $('go').onclick = guess;
    $('share').onclick = () => {
      const b = $('share'), ok = (t) => { b.textContent = $('say').textContent = t; setTimeout(() => { b.textContent = 'Share'; }, 1600); };
      if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ text: text() }).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(text()).then(() => ok('Copied'), () => ok('Could not copy'));
    };
    $('again').onclick = () => { $('result').hidden = true; let n; do { n = Math.floor(Math.random() * D.places.length); } while (D.places[n] === place); start(D.places[n], 'practice'); refocus(pg); $('say').textContent = 'New place. ' + place.clues[0]; };
    // keyboard: arrows move the pin, enter guesses, + and - zoom
    pg.addEventListener('keydown', (e) => {
      const step = (e.shiftKey ? 10 : 1) / Math.sqrt(globe.state.zoom), mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
      if (mv && !done) { e.preventDefault(); const p = pin || [globe.state.lon, globe.state.lat]; pin = [((p[0] + mv[0] + 540) % 360) - 180, Math.max(-85, Math.min(85, p[1] + mv[1]))]; $('go').disabled = false; $('go').textContent = goText(); globe.turnTo(pin[0], pin[1]); $('say').textContent = 'Pin on ' + under(pin) + ', ' + Math.abs(pin[1]).toFixed(0) + '° ' + (pin[1] >= 0 ? 'north' : 'south') + ', ' + Math.abs(pin[0]).toFixed(0) + '° ' + (pin[0] >= 0 ? 'east' : 'west'); }
      else if (e.key === 'Enter') { e.preventDefault(); guess(); } else if (e.key === '+' || e.key === '=') globe.zoomBy(1.4); else if (e.key === '-') globe.zoomBy(1 / 1.4);
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && mode === 'daily' && today() !== day) { day = today(); $('result').hidden = true; start(D.places[(day - 1) % D.places.length], 'daily'); } });
    start(D.places[(day - 1) % D.places.length], 'daily');
    window.__puzzle = { get place() { return place; }, set(lon, lat) { pin = [lon, lat]; render(); }, guess, text }; // for the site's own tests
  }).catch(() => { $('clues').textContent = 'The puzzle could not load. Try again in a minute.'; $('pg').parentNode.hidden = $('go').hidden = true; });
})();
