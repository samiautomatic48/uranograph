/* site/words/: the drawing, the finder and the order of the list. Without this file the page still reads in full:
   the words on the drawing are plain links to their entries. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, all = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var plate = $('wplate'), strip = $('wstrip'), cap = $('wcap'), tools = $('wtools'), box = $('wq'), groups = $('wgroups'), flat = $('wflat');
  if (!plate || !strip || !box) return;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches, hover = matchMedia('(hover: hover) and (pointer: fine)').matches, small = matchMedia('(max-width: 699px)');

  /* Spelling. Small figures, accents, capitals, hyphens and a final s make no difference, and u308 (zero) is U3O8. */
  var plain = function (s) { return String(s).replace(/[₀-₉]/g, function (c) { return c.charCodeAt(0) - 8320; }).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim().replace(/\bu ?3 ?[o0] ?8\b/g, 'u3o8').split(' ').map(function (x) { return x.length > 3 && /[^s]s$/.test(x) ? x.slice(0, -1) : x; }).join(' '); };
  var tight = function (s) { return s.replace(/ /g, ''); }, starts = function (hay, q) { return (' ' + hay).indexOf(' ' + q) >= 0; };
  var bits = function (el, k) { return (el.getAttribute(k) || '').split('|').filter(Boolean).map(plain); };

  /* every word, in the order of the journey */
  var words = all('.w', groups).map(function (el, i) {
    var name = el.querySelector('dt').textContent, also = bits(el, 'data-also'), find = bits(el, 'data-find'), key = plain(name), def = plain(el.querySelector('.w__d').textContent);
    return { i: i, id: el.id, el: el, name: name, place: el.closest('.wgroup').getAttribute('data-short'), home: el.parentNode, key: key, also: also, find: find, def: def, text: [key].concat(also, find, def).join(' '), link: strip.querySelector('[data-w="' + el.id + '"]'), parts: all('[data-p~="' + el.id + '"]', strip) };
  });
  var byId = Object.create(null); words.forEach(function (w) { byId[w.id] = w; });
  var now = null, base = words[0], pinned = false, order = 'chain', found = null, timer = 0;

  /* ---------- one word on the drawing and in the caption ---------- */
  var goal = null, goalAt = 0; // where the page is heading while it glides, so quick steps add up
  function bring(w, cut) { // put the word between the finder and the caption, and in the middle of a drawing that scrolls sideways; with cut, move sideways only if its edge is hidden
    var b = w.link.getBoundingClientRect(), s = strip.getBoundingClientRect(), how = still ? 'instant' : 'smooth';
    if (strip.scrollWidth > strip.clientWidth + 1 && !(cut && b.left >= s.left && b.right <= s.right)) strip.scrollTo({ left: Math.max(0, strip.scrollLeft + b.left + b.width / 2 - s.left - s.width / 2), behavior: how });
    var gliding = goal != null && Date.now() - goalAt < 700, from = gliding ? goal : scrollY, shift = scrollY - from, view = window.visualViewport, gap = 14;
    var top = (parseFloat(getComputedStyle(tools).top) || 0) + tools.offsetHeight + gap, foot = Math.min(innerHeight - cap.offsetHeight, view ? view.offsetTop + view.height : innerHeight) - gap;
    var hi = b.top, lo = b.bottom; // the word, with its part of the drawing when both fit
    w.parts.forEach(function (p) { var r = p.getBoundingClientRect(); if (Math.max(lo, r.bottom) - Math.min(hi, r.top) <= foot - top) { hi = Math.min(hi, r.top); lo = Math.max(lo, r.bottom); } });
    hi += shift; lo += shift;
    var dy = hi < top ? hi - top : lo > foot ? Math.min(lo - foot, hi - top) : 0;
    if (Math.abs(dy) > 1) { goal = Math.max(0, from + dy); goalAt = Date.now(); scrollTo({ top: goal, behavior: how }); }
  }
  ['wheel', 'touchmove'].forEach(function (t) { addEventListener(t, function () { goal = null; }, { passive: true }); }); // the reader has taken over
  function off() { if (!now) return; now.link.classList.remove('is-on'); now.link.removeAttribute('aria-current'); now.parts.forEach(function (p) { p.classList.remove('is-on'); }); now = null; }
  function show(w, o) { // o.lit lights it up, o.pin keeps it until the next choice, o.bring scrolls to it, o.say reads it out
    o = o || {};
    if (now !== w) {
      off(); words.forEach(function (x) { x.link.setAttribute('tabindex', x === w ? '0' : '-1'); });
      now = w; w.link.classList.add('is-on'); w.link.setAttribute('aria-current', 'true'); w.parts.forEach(function (p) { p.classList.add('is-on'); });
      cap.removeAttribute('data-none'); cap.setAttribute('data-side', w.el.getAttribute('data-side'));
      $('wcap-k').textContent = w.place + ' · ' + (w.i + 1) + ' of ' + words.length;
      var a = $('wcap-w'); a.textContent = w.name; a.href = '#' + w.id;
      var d = $('wcap-d'); d.textContent = ''; all('.w__d', w.el)[0].childNodes.forEach(function (n) { d.appendChild(n.cloneNode(true)); });
      var l = $('wcap-l'), live = w.el.querySelector('.w__live'); l.textContent = ''; if (live) l.appendChild(live.cloneNode(true));
    }
    if (o.lit) plate.setAttribute('data-lit', '1');
    if (o.pin) { pinned = true; base = w; clearTimeout(timer); }
    if (o.say) $('wsay').textContent = w.name + '. ' + $('wcap-d').textContent;
    if (o.bring) bring(w, o.bring === 'cut');
  }
  function rest() { pinned = false; clearTimeout(timer); plate.removeAttribute('data-lit'); }
  function none() { // the finder has no such word
    off(); plate.removeAttribute('data-lit'); cap.setAttribute('data-none', '1'); $('wcap-k').textContent = '0 of ' + words.length; $('wcap-w').textContent = 'No word like that here yet'; $('wcap-w').removeAttribute('href'); $('wcap-d').textContent = 'Try a shorter one.'; $('wcap-l').textContent = ''; $('wsay').textContent = 'No word like that here yet';
  }
  var pool = function () { return found && found.length ? words.filter(function (w) { return found.indexOf(w) >= 0; }) : words; }; // while finding, step through the matches only
  function step(d, focus) {
    var l = pool(), i = l.indexOf(now || base); var w = l[(i < 0 ? 0 : i + d + l.length) % l.length];
    show(w, { lit: true, pin: true, say: !focus, bring: true }); if (focus) w.link.focus({ preventScroll: true });
  }
  words.forEach(function (w) {
    w.link.setAttribute('tabindex', '-1');
    w.link.addEventListener('click', function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); show(w, { lit: true, pin: true, say: true, bring: 'cut' }); });
    w.link.addEventListener('focus', function () { if (w.link.matches(':focus-visible') && !(pinned && now === w)) show(w, { lit: true, pin: true, bring: 'cut' }); }); // by keyboard only: a mouse press must not move the page under the click
    if (!hover) return;
    // a passing mouse shows a word only until one is chosen, and then puts things back
    w.link.addEventListener('mouseenter', function () { if (pinned) return; clearTimeout(timer); timer = setTimeout(function () { show(w, { lit: true }); }, 60); });
    w.link.addEventListener('mouseleave', function () { if (pinned) return; clearTimeout(timer); timer = setTimeout(function () { show(base); rest(); }, 220); });
  });
  strip.addEventListener('keydown', function (e) {
    var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); step(d, true);
  });
  // a tap on a part of the drawing finds the word it belongs to; a tap on nothing, or Escape, lets go
  strip.addEventListener('click', function (e) {
    if (e.target.closest('a')) return; var p = e.target.closest('[data-p]'), id = p && p.getAttribute('data-p').split(' ').filter(function (x) { return byId[x]; })[0];
    if (id) show(byId[id], { lit: true, pin: true, say: true, bring: 'cut' }); else rest();
  });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && pinned && e.target !== box) rest(); });
  $('wprev').addEventListener('click', function () { step(-1); }); $('wnext').addEventListener('click', function () { step(1); });

  /* ---------- the list: by place, A to Z, or what the finder found ---------- */
  function score(w, q) { // 0 best, 99 no match. Names come before search words, and those before the definitions
    var t = tight(q), names = [w.key].concat(w.also), any = function (l, f) { return l.some(f); };
    if (any(names, function (x) { return tight(x) === t; })) return 0;
    if (any(w.find, function (x) { return tight(x) === t; })) return 1;
    if (tight(w.key).indexOf(t) === 0) return 2;
    if (any(names, function (x) { return starts(x, q) || tight(x).indexOf(t) === 0; })) return 3;
    if (any(w.find, function (x) { return starts(x, q) || tight(x).indexOf(t) === 0; })) return 4;
    if (t.length < 3) return 99;
    if (any(names, function (x) { return tight(x).indexOf(t) >= 0; })) return 5;
    if (starts(w.def, q)) return 6;
    return q.indexOf(' ') > 0 && q.split(' ').every(function (x) { return starts(w.text, x); }) ? 7 : 99;
  }
  function slips(a, b) { // letters to add, drop or change to turn a into b
    var row = [], i, j; for (j = 0; j <= b.length; j++) row[j] = j;
    for (i = 1; i <= a.length; i++) { var last = row[0]; row[0] = i; for (j = 1; j <= b.length; j++) { var up = row[j]; row[j] = Math.min(up + 1, row[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1)); last = up; } }
    return row[b.length];
  }
  function search(q) {
    var rank = function (f) { return words.map(function (w) { return { w: w, s: f(w) }; }).filter(function (x) { return x.s < 99; }).sort(function (a, b) { return a.s - b.s || (a.s === 2 ? a.w.key.length - b.w.key.length : 0) || a.w.i - b.w.i; }).map(function (x) { return x.w; }); };
    var l = rank(function (w) { return score(w, q); }), t = tight(q); if (l.length || t.length < 5) return l;
    return rank(function (w) { var n = Math.min.apply(null, [w.key].concat(w.also, w.find).reduce(function (o, x) { return o.concat(tight(x), x.split(' ')); }, []).map(function (x) { return slips(t, x); })); return n <= (t.length < 8 ? 1 : 2) ? n : 99; }); // a slip of the finger
  }

  /* on a phone each group is one line until it is opened. The text stays in the page, so the browser's own search finds it */
  function fold(sec, open) {
    var h = sec.querySelector('h2'), dl = sec.querySelector('dl'), b = h.querySelector('button');
    if (!small.matches) { if (b) h.textContent = b.firstChild.textContent; dl.removeAttribute('hidden'); return; }
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.className = 'wfold'; var n = document.createElement('span'), c = document.createElement('span'); n.textContent = h.textContent; c.className = 'label'; c.textContent = dl.children.length + ' words'; b.appendChild(n); b.appendChild(c); h.textContent = ''; h.appendChild(b);
      b.addEventListener('click', function () { fold(sec, b.getAttribute('aria-expanded') !== 'true'); }); dl.addEventListener('beforematch', function () { fold(sec, true); });
      if (dl.id) b.setAttribute('aria-controls', dl.id);
    }
    b.setAttribute('aria-expanded', String(!!open)); if (open) dl.removeAttribute('hidden'); else dl.setAttribute('hidden', 'until-found');
  }
  var folds = function () { return all('.wgroup:not(.wgroup--found)'); }, isOpen = function (sec) { var b = sec.querySelector('.wfold'); return !!b && b.getAttribute('aria-expanded') === 'true'; };
  function section(title, l, id) {
    var s = document.createElement('section'), h = document.createElement('h2'), d = document.createElement('dl');
    s.className = 'wgroup' + (id ? '' : ' wgroup--found'); d.className = 'wcols'; if (id) d.id = id; h.textContent = title; s.setAttribute('aria-label', title); s.appendChild(h); s.appendChild(d); l.forEach(function (w) { d.appendChild(w.el); }); flat.appendChild(s); if (id) fold(s, false);
  }
  function letters(l) { // the alphabet in a few runs of about a dozen words, never splitting a letter
    var runs = [], run = [];
    l.forEach(function (w, i) { run.push(w); var next = l[i + 1]; if (!next || (run.length >= 10 && next.key[0] !== w.key[0])) { runs.push(run); run = []; } });
    if (runs.length > 1 && runs[runs.length - 1].length < 5) { var last = runs.pop(); runs[runs.length - 1] = runs[runs.length - 1].concat(last); }
    runs.forEach(function (r, i) { var a = r[0].key[0].toUpperCase(), b = r[r.length - 1].key[0].toUpperCase(); section(a === b ? a : a + ' to ' + b, r, 'l-az-' + i); });
  }
  function list() {
    var q = plain(box.value), l = q ? search(q) : order === 'az' ? words.slice().sort(function (a, b) { return a.key.localeCompare(b.key, 'en', { numeric: true }); }) : null;
    found = q ? l : null;
    words.forEach(function (w) { w.home.appendChild(w.el); }); flat.textContent = '';
    if (q && l.length) section('Found', l); else if (l && !q) letters(l);
    groups.hidden = !!l; flat.hidden = !l; $('wnone').hidden = !(q && !l.length);
    tools.toggleAttribute('data-q', !!q); $('wn').textContent = q ? (!l.length ? 'No match' : l.length === 1 ? '1 word' : l.length + ' words') : words.length + ' words';
    words.forEach(function (w) { w.link.classList.toggle('is-hit', !!q && l.indexOf(w) >= 0); });
    if (q) plate.setAttribute('data-find', '1'); else { plate.removeAttribute('data-find'); rest(); if (!now) show(base); }
    if (q && l.length) show(l[0], { lit: true, pin: true, bring: strip.getBoundingClientRect().bottom > tools.getBoundingClientRect().bottom + 60 }); // a reader far down the list stays in the list
    else if (q) none();
  }
  function toList() { // when the list changes under a reader who is far down it, start it from the top
    var top = (flat.hidden ? groups : flat).getBoundingClientRect().top, edge = tools.getBoundingClientRect().bottom;
    if (top < edge) scrollBy({ top: top - edge, behavior: 'instant' });
  }
  box.addEventListener('input', function () { list(); toList(); });
  box.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && box.value) { box.value = ''; list(); e.preventDefault(); }
    if (e.key === 'Enter' && found && found.length) { e.preventDefault(); box.blur(); go(found[0], true); }
  });
  all('[data-order]').forEach(function (b) { b.addEventListener('click', function () { order = b.getAttribute('data-order'); all('[data-order]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); box.value = ''; list(); toList(); }); });

  /* ---------- the address of a word ---------- */
  function named(hash) { // #swu, #SWU and #ISR all lead somewhere; anything else is ignored
    var id; try { id = decodeURIComponent(hash.slice(1)).toLowerCase(); } catch (e) { return null; }
    if (byId[id]) return byId[id]; var t = tight(plain(id)); return (t && words.filter(function (w) { return [w.key].concat(w.also).some(function (x) { return tight(x) === t; }); })[0]) || null;
  }
  function go(w, push) {
    if (!w) return;
    if (found && found.indexOf(w) < 0) { box.value = ''; list(); }
    show(w, { pin: true }); if (push) history.replaceState(null, '', '#' + w.id);
    words.forEach(function (x) { x.el.classList.toggle('is-on', x === w); });
    var sec = w.el.closest('.wgroup'); if (sec.querySelector('.wfold')) fold(sec, true);
    goal = null; w.el.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  addEventListener('hashchange', function () { go(named(location.hash)); });
  $('wcap-w').addEventListener('click', function (e) { if (!now || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); if (location.hash !== '#' + now.id) history.pushState(null, '', '#' + now.id); go(now); }); // works a second time too, after the list has been folded or scrolled

  if (window.IntersectionObserver) new IntersectionObserver(function (e) { plate.toggleAttribute('data-away', !e[e.length - 1].isIntersecting); }).observe(strip); // rest the moving line when nobody can see it

  folds().forEach(function (s) { fold(s, false); }); small.addEventListener('change', function () { folds().forEach(function (s) { fold(s, isOpen(s)); }); });
  tools.hidden = false; cap.hidden = false; show(words[0]);
  if (location.hash) go(named(location.hash));
})();
