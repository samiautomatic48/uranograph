/* Take a chart with you: an image to download, or code to embed it on another page.
   The images are drawn once per issue by scripts/build-images.mjs. The embed is embed/index.html, made from this
   page by scripts/build-embed.mjs. One list drives all three. */
(function () {
  'use strict';
  const U = window.U;
  // k: name in addresses. tb: the figure's title block. h: a comfortable height for the embed, in pixels.
  const CHARTS = [
    { k: 'globe', tb: 'tb-atlas', t: 'Reactors and uranium mines on the globe', h: 800 },
    { k: 'split', tb: 'tb-split', t: 'Uranium mined and uranium needed, by region', h: 720 },
    { k: 'balance', tb: 'tb-balance', t: 'Uranium mine supply against reactor demand', h: 880 },
    { k: 'reactors', tb: 'tb-fleet', t: 'Every power reactor, by country', h: 1500 },
    { k: 'pipeline', tb: 'tb-pipeline', t: 'New reactors by the year they are due', h: 520 },
    { k: 'countries', tb: 'tb-country', t: 'Uranium mine production by country', h: 380 },
    { k: 'mines', tb: 'tb-mines', t: 'The largest uranium mines', h: 960 },
    { k: 'projects', tb: 'tb-projects', t: 'New uranium mines by first year of production', h: 1020 },
    { k: 'price', tb: 'tb-price', t: 'Uranium price history', h: 800 },
    { k: 'fuel', tb: 'tb-services', t: 'Uranium, conversion and enrichment prices', h: 540 },
    { k: 'scale', tb: 'tb-scale', t: 'Nuclear power from smallest to largest', h: 960 },
  ];
  const HOME = 'https://uranograph.com/';
  const figureOf = (c) => { const tb = document.getElementById(c.tb); return tb && (c.k === 'globe' ? tb.closest('section') : tb.closest('figure')); };
  U.share = { init, CHARTS, figureOf };

  const code = (c) => '<iframe src="' + HOME + 'embed/?chart=' + c.k + '" title="' + c.t + '" width="100%" height="' + c.h + '" style="border:0" loading="lazy"></iframe>\n<p>Chart: <a href="' + HOME + '">Uranograph</a></p>';

  function init() {
    if (document.documentElement.hasAttribute('data-embed')) return;
    CHARTS.forEach((c) => {
      const fig = figureOf(c), tb = document.getElementById(c.tb); if (!fig || !tb.childElementCount) return;
      let tools = U.$('.fig__tools', fig);
      // on the globe the buttons sit with the legend and the panel goes under everything; elsewhere they sit above the title block
      const foot = U.$('.plate__foot', fig);
      if (!tools) { tools = U.el('div', { class: 'fig__tools' }); if (foot) foot.append(tools); else tb.before(tools); }
      const panel = U.el('div', { class: 'embedbox', id: 'embed-' + c.k }); panel.hidden = true;
      const area = U.el('textarea', { class: 'embedbox__code', rows: 4, spellcheck: 'false', 'aria-label': 'Embed code for: ' + c.t }); area.readOnly = true;
      area.value = code(c);
      const copy = U.el('button', { class: 'btn', type: 'button', text: 'Copy' });
      copy.addEventListener('click', () => {
        const done = (t) => { copy.textContent = t; setTimeout(() => { copy.textContent = 'Copy'; }, 1600); };
        area.select();
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(area.value).then(() => done('Copied'), () => done('Selected')); else done('Selected');
      });
      panel.append(U.el('p', { class: 'note', text: 'Paste this where you want the chart. It updates with every issue.' }), area, copy);
      const btn = U.el('button', { class: 'btn', type: 'button', 'aria-expanded': 'false', 'aria-controls': panel.id, text: 'Embed' });
      btn.addEventListener('click', () => { panel.hidden = !panel.hidden; btn.setAttribute('aria-expanded', String(!panel.hidden)); if (!panel.hidden) area.select(); });
      const img = U.el('a', { class: 'btn', href: 'img/charts/' + c.k + '.png', download: 'uranograph-' + c.k + '.png', text: 'Image' });
      tools.append(img, btn); if (foot) foot.parentElement.append(panel); else tools.after(panel);
    });
  }
})();
