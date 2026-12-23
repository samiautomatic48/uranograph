/* Makes /data/ live: the picture becomes a picker, and the picked table can be searched, sorted and cut down.
   The page works without this file: every table, its columns, terms and links are already in the HTML. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const root = $('#table'), say = $('#take-say'), PAGE = 10; if (!root) return;
  const arts = $$('.dt', root), byId = new Map(arts.map((a) => [a.id, a])), links = new Map($$('.take a[href^="#"]').map((a) => [a.hash.slice(1), a]));
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props || {}); e.append(...kids.filter((k) => k != null)); return e; };
  const n0 = (v) => v.toLocaleString('en-US'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, idle = say.textContent;

  /* ---------- the files ---------- */
  function parse(text) {
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; } else if (c !== '\r') cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return { head: rows[0], rows: rows.slice(1) };
  }
  const files = new Map();
  const load = (id) => { if (!files.has(id)) files.set(id, fetch('csv/' + id + '.csv').then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(parse).catch((e) => { files.delete(id); throw e; })); return files.get(id); };
  const quote = (s) => (/[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);
  // letters and digits as people type them: accents, apostrophes and thousands commas make no difference
  const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f'`\u00b4\u02b9-\u02bc\u2018-\u201b]/g, '').replace(/[\u201c-\u201f]/g, '"').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[\u2080-\u2089]/g, (d) => d.charCodeAt(0) - 0x2080).replace(/(\d),(?=\d{3}(?!\d))/g, '$1').toLowerCase();
  const show = (v, type) => (v === '' ? '' : type === 'n' ? (+v).toLocaleString('en-US', { maximumFractionDigits: 4 }) : v);

  /* ---------- one table's preview ---------- */
  const views = new Map();
  function mount(art) {
    const id = art.id, types = art.dataset.types, home = art.dataset.newest ? +art.dataset.newest : -1, V = { q: '', col: '', sort: home, dir: home < 0 ? 1 : -1, page: 0, hit: -1, list: [], by: '' };
    const asHome = () => V.sort === home && (home < 0 || V.dir < 0), goHome = () => { V.sort = home; V.dir = home < 0 ? 1 : -1; }; // dated tables open on their newest rows
    const box = el('input', { type: 'search', id: 'q-' + id, autocomplete: 'off', spellcheck: false, placeholder: 'Search this table' }); box.setAttribute('aria-label', 'Search this table');
    const pickCol = el('select', null, el('option', { value: '', textContent: 'in any column' })); pickCol.setAttribute('aria-label', 'Column to search');
    const count = el('output', { className: 'dt__count' }), wrap = el('div', { className: 'tablewrap', tabIndex: 0 }), prev = el('button', { className: 'btn', type: 'button', textContent: 'Back' }), next = el('button', { className: 'btn', type: 'button', textContent: 'Next' }), over = el('button', { className: 'btn', type: 'button', textContent: 'More columns' }), rule = el('div', { className: 'dt__rule' }), take = el('button', { className: 'btn', type: 'button' });
    rule.setAttribute('aria-hidden', 'true'); wrap.setAttribute('role', 'region'); wrap.setAttribute('aria-label', 'Preview');
    const live = el('div', { className: 'dt__live' }, el('div', { className: 'dt__bar' }, box, pickCol, count), wrap, rule, el('div', { className: 'dt__foot' }, prev, next, over, take));
    $('.dt__facts', art).after(live);
    const share = el('button', { className: 'btn', type: 'button', textContent: 'Copy link' }); share.addEventListener('click', () => { clearTimeout(timer); history.replaceState(null, '', address(id, V)); copy(share, location.href); }); $('.dt__get', art).append(share);
    let F = null;

    function filter() {
      const words = norm(V.q).split(/\s+/).filter(Boolean), at = V.col ? F.head.indexOf(V.col) : -1;
      V.list = F.rows.map((r, i) => i); if (words.length) V.list = V.list.filter((i) => { const t = at < 0 ? F.low[i] : norm(F.rows[i][at]); return words.every((w) => t.includes(w)); });
      if (V.sort >= 0) { const c = V.sort, num = types[c] === 'n' || types[c] === 'y'; V.list.sort((a, b) => { const p = F.rows[a][c], q = F.rows[b][c]; if (p === '' || q === '') return p === q ? a - b : p === '' ? 1 : -1; return (num ? p - q : p.localeCompare(q, 'en')) * V.dir || a - b; }); }
      if (V.hit >= 0) { const at = V.list.indexOf(V.hit); V.page = at < 0 ? 0 : Math.floor(at / PAGE); }
    }
    function draw() {
      const pages = Math.max(1, Math.ceil(V.list.length / PAGE)); V.page = Math.max(0, Math.min(pages - 1, V.page));
      const rows = V.list.slice(V.page * PAGE, V.page * PAGE + PAGE), left = (j) => types[j] !== 'n' && types[j] !== 'y';
      const long = F.head.map((h, j) => types[j] === 't' && rows.some((i) => F.rows[i][j].length > 34));
      const head = el('tr', null, ...F.head.map((h, j) => { const b = el('button', { type: 'button', textContent: h, title: F.mean[j] || '' }), th = el('th', { scope: 'col', className: left(j) ? 'l' : '' }, b); th.setAttribute('aria-sort', V.sort === j ? (V.dir > 0 ? 'ascending' : 'descending') : 'none'); b.addEventListener('click', () => { if (V.sort !== j) { V.sort = j; V.dir = first(j); } else if (asHome() || V.dir === first(j)) V.dir = -V.dir; else goHome(); V.by = asHome() ? '' : (V.dir < 0 ? '-' : '') + F.head[V.sort]; V.hit = -1; V.page = 0; filter(); draw(); remember(id, V); const again = $$('thead button', wrap)[j]; if (again) again.focus({ preventScroll: true }); }); return th; }));
      const body = rows.map((i) => { const tr = el('tr', { className: i === V.hit ? 'is-hit' : '' }); F.rows[i].forEach((v, j) => { const c = el(j ? 'td' : 'th', { className: [left(j) ? 'l' : '', long[j] ? 'w' : ''].join(' ').trim() }); if (!j) c.scope = 'row'; if (types[j] === 'l' && /^https?:\/\//.test(v)) c.append(el('a', { href: v, rel: 'noopener nofollow', textContent: new URL(v).hostname.replace(/^www\./, '') })); else if (long[j]) c.append(el('span', { className: 'dt__clip', textContent: v })); else c.textContent = show(v, types[j]); tr.append(c); }); return tr; });
      const x = wrap.scrollLeft; wrap.replaceChildren(el('table', { className: 'data' }, el('thead', null, head), el('tbody', null, ...body))); wrap.scrollLeft = x;
      // only text that is really cut gets a button that opens it
      const cut = $$('.dt__clip', wrap).filter((s) => s.scrollHeight > s.clientHeight + 2); cut.forEach((s) => { const b = el('button', { type: 'button', className: 'dt__more' }); b.setAttribute('aria-expanded', 'false'); s.replaceWith(b); b.append(s); });
      columns();
      const n = V.list.length, all = F.rows.length;
      count.textContent = !n ? 'No rows match.' : (n === all ? n0(all) + ' rows' : n0(n) + ' of ' + n0(all) + ' rows') + (pages > 1 ? ', showing ' + n0(V.page * PAGE + 1) + ' to ' + n0(V.page * PAGE + rows.length) : '');
      prev.disabled = V.page === 0; next.disabled = V.page >= pages - 1; prev.hidden = next.hidden = pages < 2;
      take.hidden = !n || (n === all && asHome()); take.textContent = n === all ? 'Download as sorted' : 'Download ' + (n === 1 ? 'this row' : 'these ' + n0(n) + ' rows');
    }
    // the ruler under the table: one mark for each column, dark for the ones in view
    let ends = [], seen = '';
    function columns() { const ths = $$('thead th', wrap); ends = ths.map((h) => [h.offsetLeft, h.offsetLeft + h.offsetWidth]); if (rule.children.length !== ths.length) rule.replaceChildren(...ths.map(() => el('i'))); seen = ''; mark(); }
    function mark() {
      const wide = wrap.scrollWidth > wrap.clientWidth + 2; rule.hidden = over.hidden = !wide; if (!wide) return;
      const a = wrap.scrollLeft, b = a + wrap.clientWidth, on = ends.map(([p, q]) => (Math.min(q, b) - Math.max(p, a) > (q - p) / 2 ? 1 : 0)), now = on.join(''); over.textContent = b >= wrap.scrollWidth - 2 ? 'First columns' : 'More columns';
      if (now === seen) return; seen = now; [...rule.children].forEach((e, j) => e.classList.toggle('is-on', !!on[j]));
    }
    wrap.addEventListener('scroll', mark, { passive: true }); new ResizeObserver(() => { if (F) columns(); }).observe(wrap);
    over.addEventListener('click', () => { const end = wrap.scrollLeft + wrap.clientWidth >= wrap.scrollWidth - 2, stick = getComputedStyle($('tbody th', wrap)).position === 'sticky' ? ends[0][1] : 0, edge = wrap.scrollLeft + wrap.clientWidth, next = ends.find(([, q]) => q > edge + 1); wrap.scrollTo({ left: end || !next ? 0 : Math.max(next[0] - stick, wrap.scrollLeft + 40), behavior: calm ? 'auto' : 'smooth' }); });
    const first = (j) => (types[j] === 'n' ? -1 : 1); // numbers start with the biggest, everything else from the top
    prev.addEventListener('click', () => { V.page--; V.hit = -1; draw(); }); next.addEventListener('click', () => { V.page++; V.hit = -1; draw(); });
    box.addEventListener('input', () => { V.q = box.value; V.hit = -1; V.page = 0; if (F) { filter(); draw(); } remember(id, V); });
    pickCol.addEventListener('change', () => { V.col = pickCol.value; V.hit = -1; V.page = 0; if (F) { filter(); draw(); } remember(id, V); });
    take.addEventListener('click', () => { const text = [F.head, ...V.list.map((i) => F.rows[i])].map((r) => r.map(quote).join(',')).join('\n') + '\n', a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })), download: id + (V.q.trim() ? '-' + V.q.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') : '-sorted') + '.csv' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });

    wrap.addEventListener('click', (e) => { const b = e.target.closest('.dt__more'); if (b) b.setAttribute('aria-expanded', b.firstChild.classList.toggle('is-open')); });
    count.textContent = 'Loading';
    const ready = load(id).then((f) => { F = f; if (!F.low) { F.low = F.rows.map((r) => norm(r.join(' \u0001 '))); F.mean = $$('.fold table.data tbody tr', art).slice(0, F.head.length).map((tr) => tr.children[1].textContent); } pickCol.append(...F.head.map((h) => el('option', { value: h, textContent: 'in ' + h }))); if (V.col && F.head.includes(V.col)) pickCol.value = V.col; else V.col = ''; settle(); filter(); draw(); }).catch(() => { count.textContent = 'The preview did not load. The download links still work.'; });
    const settle = () => { const at = V.by ? F.head.indexOf(V.by.replace(/^-/, '')) : -1; if (at < 0) { V.by = ''; goHome(); } else { V.sort = at; V.dir = V.by[0] === '-' ? -1 : 1; } }; // the order named in the address
    const view = { set(q, hit, col, sort) { V.by = sort || ''; if (q != null) { V.q = q; box.value = q; V.col = col || ''; pickCol.value = V.col; if (F && V.col && !F.head.includes(V.col)) V.col = pickCol.value = ''; } V.hit = hit == null ? -1 : hit; V.page = 0; ready.then(() => { if (F) { settle(); filter(); draw(); } }); }, get q() { return V.q.trim(); } };
    views.set(id, view); return view;
  }

  /* ---------- picking a table ---------- */
  const read = () => { const [id, rest] = location.hash.slice(1).split('?'), p = new URLSearchParams(rest || ''); return { id, q: p.get('q'), col: p.get('in'), sort: p.get('sort') }; };
  const address = (id, V) => { const q = V.q.trim(), p = [q && 'q=' + encodeURIComponent(q), q && V.col && 'in=' + V.col, V.by && 'sort=' + V.by].filter(Boolean); return '#' + id + (p.length ? '?' + p.join('&') : ''); };
  let timer = 0; const remember = (id, V) => { clearTimeout(timer); timer = setTimeout(() => history.replaceState(null, '', address(id, V)), 300); };
  let open = null;
  function pick(id, o) {
    o = o || {}; const art = byId.get(id); if (!art) return false;
    if (open !== id) { arts.forEach((a) => { if (a === art) a.removeAttribute('hidden'); else a.setAttribute('hidden', 'until-found'); }); links.forEach((a, k) => (k === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))); open = id; }
    const v = views.get(id) || mount(art); if (o.q != null || o.hit != null || o.sort) v.set(o.q != null ? o.q : '', o.hit, o.col, o.sort);
    if (o.go) { art.scrollIntoView({ behavior: calm || o.now ? 'auto' : 'smooth', block: 'start' }); $('h2', art).focus({ preventScroll: true }); }
    return true;
  }
  links.forEach((a, id) => a.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); const hit = e.detail && fine ? under(a, id, e.clientX) : null; clearTimeout(timer); history.pushState(null, '', '#' + id); pick(id, { go: true, q: '', hit }); }));
  addEventListener('hashchange', () => { clearTimeout(timer); const h = read(); if (h.id === 'terms') $('#terms details').open = true; if (h.id !== 'tables' && h.id !== 'terms') pick(h.id || root.dataset.first, { q: h.q || '', col: h.col, sort: h.sort, go: !!h.id }); });
  arts.forEach((a) => a.addEventListener('beforematch', () => pick(a.id))); // find-in-page opens the table that holds the word

  /* ---------- reading a row off the picture ---------- */
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches, cur = el('i', { className: 'take__cur', hidden: true });
  const aloud = (v, type, unit) => {
    if (v === '') return ''; if (type === 'd') { const p = v.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2] || 1)).toLocaleString('en-GB', { ...(p[2] ? { day: 'numeric' } : {}), month: 'long', year: 'numeric', timeZone: 'UTC' }); }
    if (unit.startsWith('USD')) return '$' + (+v).toLocaleString('en-US', / per /.test(unit) ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {}) + unit.slice(3).replace('U3O8', 'U₃O₈');
    return show(v, type) + (unit === '%' ? '%' : unit ? ' ' + unit.replace('U3O8', 'U₃O₈') : '');
  };
  const total = (id) => +links.get(id).parentNode.style.getPropertyValue('--n');
  const under = (a, id, x) => { const b = $('svg', a).getBoundingClientRect(), n = total(id); return Math.max(0, Math.min(n - 1, Math.floor(((x - b.left) / b.width) * n))); };
  if (fine) links.forEach((a, id) => {
    let want = -1;
    a.addEventListener('pointermove', (e) => {
      const i = under(a, id, e.clientX); if (i === want && cur.parentNode === a) return; want = i;
      if (cur.parentNode !== a) a.append(cur); cur.hidden = false; cur.style.left = ((i + 0.5) / total(id)) * 100 + '%';
      load(id).then((f) => { if (want !== i || cur.hidden) return; const types = byId.get(id).dataset.types; say.textContent = JSON.parse(byId.get(id).dataset.say).map(([j, unit]) => { return aloud(f.rows[i][j], types[j], unit); }).filter(Boolean).join(', '); }).catch(() => {});
    });
    a.addEventListener('focus', () => { if (a.matches(':focus-visible')) say.textContent = $('.dt__head p', byId.get(id)).textContent; }); a.addEventListener('blur', () => { say.textContent = idle; });
    a.addEventListener('pointerleave', () => { want = -1; cur.hidden = true; say.textContent = idle; });
  });

  /* ---------- copy buttons ---------- */
  function copy(b, text, from) {
    const was = b.dataset.was || (b.dataset.was = b.textContent), done = (ok) => { b.textContent = ok ? 'Copied' : from ? 'Press copy' : 'See address bar'; if (!ok && from) getSelection().selectAllChildren(from); clearTimeout(b.t); b.t = setTimeout(() => { b.textContent = was; }, ok ? 1600 : 4000); };
    navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(text).then(() => done(true), () => done(false)) : done(false);
  }
  $$('.snip', root).forEach((s) => { const b = el('button', { className: 'btn', type: 'button', textContent: 'Copy' }); b.setAttribute('aria-label', 'Copy ' + $('.label', s).textContent); b.addEventListener('click', () => copy(b, $('code', s).textContent, $('code', s))); $('.label', s).after(b); });
  root.append(el('p', { className: 'dts__up' }, el('a', { className: 'btn', href: '#tables', textContent: 'All tables', onclick: (e) => { e.preventDefault(); $('#tables').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); const a = links.get(open); if (a) a.focus({ preventScroll: true }); } })));

  const start = read();
  if (!pick(start.id, { q: start.q, col: start.col, sort: start.sort, go: true, now: true })) pick(root.dataset.first);
  if (start.id === 'terms') $('#terms details').open = true;
})();
