/* The menu on every page: the list of pages copied from the footer, a search over every country, mine, station and word,
   and the light or dark switch. Without this script the Menu button is a link to the list in the footer. */
(function () {
  'use strict';
  var button = document.getElementById('menu'), foot = document.getElementById('pages'), html = document.documentElement;
  // the current page may sit past the edge of its row on a phone
  var seen = function () { document.querySelectorAll('.subnav').forEach(function (row) { var on = row.querySelector('[aria-current]'); if (on) row.scrollLeft += on.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - on.offsetWidth) / 2; }); };
  seen(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(seen); // the letters change width when their font arrives
  if (!button || !foot || !window.HTMLDialogElement) return;

  var root = button.getAttribute('data-root'), box = null, input, results, groups, count, theme, list = null, asked = false;
  var el = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  var plain = function (s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
  var dark = function () { var t = html.getAttribute('data-theme'); return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
  var touch = matchMedia('(pointer: coarse)').matches;

  function build() {
    box = el('dialog', 'menu'); box.setAttribute('aria-label', 'Menu');
    var top = el('div', 'menu__top wrap'), label = el('label', 'menu__find');
    label.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m10.5 10.5 4 4" stroke="currentColor" stroke-width="1.5"/></svg>';
    input = el('input'); input.type = 'search'; input.placeholder = 'Find a country, mine, station'; input.setAttribute('aria-label', 'Find a country, mine, power station, page or word');
    input.autocomplete = 'off'; input.spellcheck = false; input.setAttribute('autocapitalize', 'off'); input.setAttribute('enterkeyhint', 'go'); label.append(input);
    var shut = el('button', 'btn menu__shut', 'Close'); shut.type = 'button'; shut.addEventListener('click', function () { box.close(); });
    top.append(label, shut);
    results = el('ul', 'menu__hits wrap'); results.hidden = true; count = el('p', 'vh'); count.setAttribute('role', 'status');
    groups = el('nav', 'menu__groups wrap'); groups.setAttribute('aria-label', 'All pages');
    foot.querySelectorAll('.idx').forEach(function (g) { groups.append(g.cloneNode(true)); });
    groups.querySelectorAll('a').forEach(function (a) { if (a.pathname === location.pathname) a.setAttribute('aria-current', 'page'); });
    var end = el('div', 'menu__end wrap'), home = el('a', 'btn', 'Atlas'); home.href = root || './';
    theme = el('button', 'btn'); theme.type = 'button'; theme.addEventListener('click', function () { var t = dark() ? 'light' : 'dark'; html.setAttribute('data-theme', t); try { localStorage.setItem('u.theme', t); } catch (e) { /* private window */ } name(); });
    end.append(home, theme); box.append(top, count, results, groups, end); document.body.append(box);

    input.addEventListener('input', find);
    box.addEventListener('keydown', keys);
    box.addEventListener('click', function (e) { if (e.target === box) box.close(); else if (e.target.closest('a')) setTimeout(function () { box.close(); }, 0); }); // a link to a place on this same page must also shut the menu
    box.addEventListener('close', function () { html.classList.remove('is-menu'); button.focus({ preventScroll: true }); });
  }
  function name() { theme.textContent = dark() ? 'Light page' : 'Dark page'; }
  function show(typing) {
    if (!box) build();
    if (!asked) { asked = true; fetch(root + 'data/find.json').then(function (r) { return r.json(); }).then(function (d) { list = d.map(function (x) { return { t: x[0], href: x[1], say: x[2] || '', k: plain(x[0]), more: plain((x[2] || '') + ' ' + (x[3] || '')) }; }); find(); }).catch(function () { asked = false; }); }
    input.value = ''; find(); name(); html.classList.add('is-menu'); if (!box.open) box.showModal(); box.scrollTop = 0;
    if (typing || !touch) input.focus(); else box.querySelector('.menu__shut').focus(); // on a phone the keyboard stays down until it is wanted
  }

  // whole names first, then the start of a name, the start of any word in it, and last the country or kind beside it
  function score(x, q) { return x.k === q ? 0 : x.k.indexOf(q) === 0 ? 1 : (' ' + x.k).indexOf(' ' + q) >= 0 ? 2 : (' ' + x.more).indexOf(' ' + q) >= 0 ? 3 : q.length > 2 && x.k.indexOf(q) >= 0 ? 4 : 9; }
  function find() {
    var q = plain(input.value), hits = [];
    results.hidden = !q; groups.hidden = !!q; results.textContent = ''; count.textContent = ''; if (!q || !list) return;
    hits = list.map(function (x, i) { return [score(x, q), i, x]; }).filter(function (x) { return x[0] < 9; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).slice(0, 12);
    hits.forEach(function (h) { var li = el('li'), a = el('a'); a.href = root + h[2].href; a.append(el('b', '', h[2].t), el('span', '', h[2].say)); li.append(a); results.append(li); });
    if (!hits.length) results.append(el('li', 'menu__none', 'Nothing by that name.'));
    count.textContent = hits.length ? hits.length + ' found' : 'Nothing by that name';
  }
  function keys(e) {
    var links = Array.prototype.slice.call(results.querySelectorAll('a')), at = links.indexOf(document.activeElement);
    if (e.key === 'Enter' && e.target === input && links[0]) { e.preventDefault(); links[0].click(); }
    if (!links.length || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
    e.preventDefault(); var to = at + (e.key === 'ArrowDown' ? 1 : -1); if (to < 0) input.focus(); else if (links[to]) links[to].focus();
  }

  button.setAttribute('role', 'button'); button.setAttribute('aria-haspopup', 'dialog');
  button.addEventListener('click', function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); show(false); });
  button.addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); show(false); } });
  document.addEventListener('keydown', function (e) {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || (box && box.open) || /^(input|textarea|select)$/i.test(e.target.tagName) || e.target.isContentEditable) return;
    e.preventDefault(); show(true);
  });
})();
