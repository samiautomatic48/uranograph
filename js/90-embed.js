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
    stage.appendChild(fig); fig.hidden = false;
    document.getElementById('embed-title').textContent = c.t;
    const rest = document.querySelector('body > main'); if (rest) rest.hidden = true;
    document.body.classList.add('is-ready');
    window.dispatchEvent(new Event('resize'));
    const rail = shot && document.getElementById('ladder-scroll'); if (rail) setTimeout(() => { rail.scrollLeft = rail.scrollWidth; }, 200); // the busy end of the ruler
    if (shot && U.globe.state) U.globe.state.auto = false; // hold the globe still for the picture
    if (shot) setTimeout(() => { root.setAttribute('data-h', String(Math.ceil(document.getElementById('embed-root').getBoundingClientRect().height))); }, 700);
  }
  if (root.getAttribute('data-ready') === '1') show();
  else new MutationObserver((m, o) => { if (root.getAttribute('data-ready') === '1') { o.disconnect(); show(); } }).observe(root, { attributes: true, attributeFilter: ['data-ready'] });
})();
