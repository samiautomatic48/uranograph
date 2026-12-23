/* embed/?chart=balance  shows one chart alone, with a credit line. Loaded only by embed/index.html.
   &shot=1 is the version scripts/build-images.mjs photographs: no motion and no controls. */
(function () {
  'use strict';
  const U = window.U, q = new URLSearchParams(location.search), root = document.documentElement;
  const list = U.share.CHARTS, c = list.find((x) => x.k === q.get('chart')) || list[0], shot = q.get('shot') === '1';
  root.setAttribute('data-embed', c.k);
  if (shot) root.setAttribute('data-shot', '1');
  function show() {
    const fig = U.share.figureOf(c), stage = document.getElementById('embed-stage');
    if (!fig || !stage) return;
    document.getElementById('embed-title').textContent = shot && c.k === 'scale' ? 'The large end of nuclear power' : c.t; // the picture shows one end of the ruler
    if (!window.d3 || !window.topojson) { stage.appendChild(U.el('img', { src: 'img/charts/' + c.k + (innerWidth < 600 ? '-s' : '') + '.png', alt: c.t })); document.querySelector('.embed__head').hidden = true; document.body.classList.add('is-ready'); return; } // no chart library: show the picture
    stage.appendChild(fig); fig.hidden = false;
    const rest = document.querySelector('body > main'); if (rest) rest.hidden = true;
    document.body.classList.add('is-ready');
    window.dispatchEvent(new Event('resize'));
    const rail = shot && document.getElementById('ladder-scroll'); if (rail) setTimeout(() => { rail.scrollLeft = rail.scrollWidth; const b = rail.getBoundingClientRect(); U.$$('.rung, .ruler__l', rail).forEach((r) => { const x = r.getBoundingClientRect(); if (x.left < b.left || x.right > b.right) r.style.visibility = 'hidden'; }); }, 200); // the busy end of the ruler, whole cards only
    if (shot && U.globe.state) U.globe.state.auto = false; // hold the globe still for the picture
    if (shot) setTimeout(() => { root.setAttribute('data-h', String(Math.ceil(document.getElementById('embed-root').getBoundingClientRect().height))); }, 700);
  }
  if (root.getAttribute('data-ready') === '1') show();
  else new MutationObserver((m, o) => { if (root.getAttribute('data-ready') === '1') { o.disconnect(); show(); } }).observe(root, { attributes: true, attributeFilter: ['data-ready'] });
})();
