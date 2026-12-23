/* /ask/: the Copy button, and a pulse that runs from each question through the globe to its answer: once when the drawing
   comes into view, and again when a question is pointed at. The page is complete without this file. */
(function () {
  'use strict';
  const b = document.getElementById('ask-copy'), at = document.getElementById('ask-at'), stage = document.getElementById('ask-stage');
  if (b && at && navigator.clipboard) {
    b.hidden = false;
    b.onclick = () => navigator.clipboard.writeText(at.textContent).then(() => 'Copied', () => 'Could not copy').then((t) => { b.textContent = t; setTimeout(() => { b.textContent = 'Copy'; }, 1600); });
  }
  if (!stage) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)'), LEG = 850;
  const quiet = () => stage.querySelectorAll('.w-pulse').forEach((p) => p.getAnimations().forEach((x) => x.cancel()));
  const run = (k, wait) => { if (still.matches) return; stage.querySelectorAll('.ask__w--' + k + ' .w-pulse').forEach((p) => { p.animate([{ strokeDashoffset: 0.07, opacity: 1 }, { strokeDashoffset: -1, opacity: 1 }], { duration: LEG, delay: wait + p.dataset.leg * LEG * 0.94, easing: +p.dataset.leg ? 'ease-out' : 'ease-in' }); }); };
  stage.querySelectorAll('[data-ask]').forEach((row) => {
    const k = row.dataset.ask, on = () => { if (stage.dataset.on === k) return; stage.dataset.on = k; quiet(); run(k, 0); }, off = () => { if (!row.matches(':hover, :focus-within')) delete stage.dataset.on; };
    row.addEventListener('pointerenter', on); row.addEventListener('focusin', on); row.addEventListener('pointerleave', off); row.addEventListener('focusout', () => setTimeout(off));
  });
  if (!('IntersectionObserver' in window)) return;
  const watch = new IntersectionObserver((e) => { if (!e.some((x) => x.isIntersecting)) return; watch.disconnect(); [1, 2, 3].forEach((k, i) => run(k, 300 + i * LEG * 2.1)); }, { threshold: 0.25 }); watch.observe(stage);
})();
