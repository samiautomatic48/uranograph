/* Sources and method: how the numbers are built. The catalogue of sources is at data/. */
(function () {
  'use strict';
  const U = window.U;
  U.sources = { init };

  function init() {
    const M = U.model, meta = U.data.meta || {};
    const method = U.$('#method');
    if (method) {
      const f = M.TYPE_F;
      const blocks = [
        ['Reactor demand', 'Each reactor’s yearly need comes from its net capacity, an ' + Math.round(M.CF_DEFAULT * 100) + '% capacity factor and a factor for its design: ' + f.PWR + ' tU per GWe-year for light-water reactors, ' + f.PHWR + ' for heavy-water, ' + f.GCR + ' for gas-cooled, ' + f.LWGR + ' for RBMK. Each country is then scaled to the World Nuclear Association’s figure. A first core counts as ' + (1 + M.firstCoreMultiple) + ' years of fuel, booked the year before the reactor connects.'],
        ['Mine supply', 'Reported production comes first, on a 100% basis. After it, operating mines follow the owner’s plan, or hold at guidance or their latest output. Restarts and new mines begin in the stated year and climb in a straight line to planned output. Low and high cases use the late and early ends of each range. Mines not listed are held flat at the gap to the world total.'],
        ['What this is not', 'Nothing here is a price forecast. The balance is arithmetic on public plans, and plans slip. Estimates are marked in the tables.'],
      ];
      blocks.forEach(([h, p]) => method.appendChild(U.el('div', null, U.el('h3', { text: h }), U.el('p', { text: p }))));
      method.appendChild(U.el('div', null, U.el('h3', { text: 'Credits and licences' }), U.el('p', { text: 'Reactors: IAEA PRIS and the World Nuclear Association, with coordinates from GeoNuclearData under the Open Database License; our reactor file carries the same licence. Country output and demand ranges: OECD-NEA and IAEA Red Book, CC BY 4.0. US contracts, inventories, origins and prices paid: US Energy Information Administration. Monthly price: International Monetary Fund. Map outlines: Natural Earth.' })));
      if (meta.as_of) method.appendChild(U.el('div', null, U.el('h3', { text: 'This issue' }), U.el('p', { text: 'Data collected ' + U.dayLong(meta.as_of) + '. ' + (meta.note || 'Rebuilt once a month.') })));
    }
  }
})();
