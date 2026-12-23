/* Long lists show their first rows on a phone, with one button for the rest: "+ 14 more mines". */
(function () {
  'use strict';
  const U = window.U;
  const small = window.matchMedia('(max-width: 699px)');
  U.phone = () => small.matches;
  U.onPhone = (fn) => small.addEventListener('change', fn);
  // host: what the button goes under. redraw: draws the list again. Returns rows(total, few) -> how many rows to draw now.
  U.more = (host, what, redraw) => {
    let open = false;
    const b = U.el('button', { class: 'btn more__btn', type: 'button', 'aria-expanded': 'false' });
    b.hidden = true;
    b.addEventListener('click', () => {
      const y = b.getBoundingClientRect().top;
      open = !open; b.setAttribute('aria-expanded', String(open)); redraw();
      // closing takes rows away above the button: keep it under the finger
      if (!open) requestAnimationFrame(() => window.scrollBy({ top: b.getBoundingClientRect().top - y, behavior: 'instant' }));
    });
    host.after(b);
    return (total, few) => {
      const fold = total > few + 2; // never hide just one or two
      b.hidden = !fold; b.textContent = open ? 'Show fewer' : '+ ' + (total - few) + ' more ' + what;
      return fold && !open ? few : total;
    };
  };
})();
