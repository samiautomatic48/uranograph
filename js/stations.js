/* The station index: slide across the skyline to read each station, and filter the list. The page works without it. */
(function () {
  'use strict';
  var sky = document.getElementById('sky'), say = document.getElementById('sky-say');
  if (sky && say) {
    var cols = Array.prototype.slice.call(sky.querySelectorAll('.sky__cols a')), at = -1;
    var el = function (t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
    var pick = function (i) {
      if (i < 0 || i >= cols.length || i === at) return;
      if (at >= 0) cols[at].classList.remove('is-on'); at = i; cols[i].classList.add('is-on');
      var d = cols[i].getAttribute('data-t').split('|'), go = el('a', 'btn', 'Open'); go.href = cols[i].getAttribute('href'); go.setAttribute('aria-label', 'Open ' + d[0]);
      var p = el('p'); p.appendChild(el('b', '', d[0])); p.appendChild(el('span', '', d[1] + ' · ' + d[3])); p.appendChild(el('span', '', d[2])); say.textContent = ''; say.appendChild(p); say.appendChild(go);
    };
    var find = function (e) { // nearest column of the row under the pointer
      var row = e.target.closest ? e.target.closest('.sky__cols') : null; if (!row) return -1;
      var b = row.getBoundingClientRect(), k = row.children, i = Math.max(0, Math.min(k.length - 1, Math.floor(((e.clientX - b.left) / b.width) * k.length)));
      return cols.indexOf(k[i]);
    };
    sky.addEventListener('pointermove', function (e) { var i = find(e); if (i >= 0) pick(i); });
    sky.addEventListener('pointerdown', function (e) { sky.dataset.kind = e.pointerType; var i = find(e); if (i >= 0) pick(i); });
    // a finger covers several columns, so a tap only selects; the button opens the page
    sky.addEventListener('click', function (e) { if (sky.dataset.kind !== 'mouse' && e.target.closest('a')) e.preventDefault(); });
    say.firstElementChild.textContent += window.matchMedia('(hover: hover) and (pointer: fine)').matches ? ' Point at a column for its name.' : ' Slide across for names.';
    sky.setAttribute('tabindex', '0');
    sky.setAttribute('role', 'application');
    sky.addEventListener('keydown', function (e) {
      var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (d) { e.preventDefault(); pick(Math.max(0, Math.min(cols.length - 1, at + d))); } else if (e.key === 'Enter' && at >= 0) location.href = cols[at].href;
    });
  }

  var box = document.getElementById('dir-in'), dir = document.getElementById('dir');
  if (box && dir) {
    var q = document.getElementById('dir-q'), note = document.getElementById('dir-n'), kind = 'all';
    // every word typed must start a word of the station, its country, its units or their other names
    var flat = function (s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').toLowerCase(); };
    var split = function (s) { return s.split(/[^a-z0-9]+/).filter(Boolean); };
    var tight = function (s) { return split(flat(s).replace(/[’‘'`.]/g, '')); };
    var words = function (s) { return tight(s).concat(split(flat(s))); };
    var SHORT = { us: 1, usa: 1, uk: 1, uae: 1 }; // short for one country, not the start of Ust-Kuyga or Ukraine
    var groups = Array.prototype.map.call(dir.querySelectorAll('.dir__c'), function (g) {
      var c = words(g.querySelector('h3').textContent + ' ' + (g.getAttribute('data-w') || ''));
      return { g: g, l: Array.prototype.map.call(g.querySelectorAll('li'), function (li) { return { li: li, w: c.concat(words(li.querySelector('a').firstChild.textContent), split(li.getAttribute('data-w') || '')), f: ' ' + li.getAttribute('data-f') + ' ' }; }) };
    });
    var hit = function (w, t) { return w.some(function (x) { return SHORT[t] || /^\d+$/.test(t) ? x === t : x.indexOf(t) === 0; }); };
    var run = function () {
      var t = tight(q.value), n = 0;
      if (t[0] === 'the') t.shift();
      groups.forEach(function (x) { var some = 0; x.l.forEach(function (s) { var ok = (kind === 'all' || s.f.indexOf(' ' + kind + ' ') >= 0) && t.every(function (k) { return hit(s.w, k); }); s.li.hidden = !ok; if (ok) some++; }); x.g.hidden = !some; n += some; });
      note.textContent = t.length || kind !== 'all' ? (n ? n + (n === 1 ? ' station' : ' stations') : 'No station matches. Try a country.') : '';
    };
    q.addEventListener('input', run);
    box.addEventListener('click', function (e) { var b = e.target.closest('button[data-k]'); if (!b) return; kind = b.getAttribute('data-k'); Array.prototype.forEach.call(box.querySelectorAll('button[data-k]'), function (x) { x.setAttribute('aria-pressed', String(x === b)); }); run(); });
    box.hidden = false;
  }
})();
