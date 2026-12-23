/* A small globe for the games: drag to turn, wheel, pinch or buttons to zoom, tap to put a pin down.
   Needs d3 (d3-geo) and topojson. Draws on a canvas in the colors of the dark plate. */
(function () {
  'use strict';
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  window.PocketGlobe = function (canvas, borders, opts) {
    const o = Object.assign({ lon: 20, lat: 18, onPick: null, draw: null }, opts), ctx = canvas.getContext('2d');
    const land = topojson.feature(borders, borders.objects.land || borders.objects.countries), dis = (a, b) => a.properties.disputed || b.properties.disputed, lines = topojson.mesh(borders, borders.objects.countries, (a, b) => a !== b && !dis(a, b)), dotted = topojson.mesh(borders, borders.objects.countries, (a, b) => a !== b && dis(a, b));
    const proj = d3.geoOrthographic().clipAngle(90).precision(0.4), path = d3.geoPath(proj, ctx), grat = d3.geoGraticule10();
    const S = { lon: o.lon, lat: o.lat, zoom: 1, w: 0, h: 0, r: 0 }; let raf = 0, tween = null;
    const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const C = { sea: css('--plate-2') || '#11150F', land: '#252C21', line: '#4A5443', rim: css('--plate-rule') || '#333A2E', grat: '#1B2118' };

    function size() {
      const b = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      S.w = b.width; S.h = b.height; S.r = Math.min(b.width, b.height) / 2 - 8;
      canvas.width = Math.round(b.width * dpr); canvas.height = Math.round(b.height * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); kick();
    }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }
    function frame(t) {
      raf = 0;
      if (tween) { const k = Math.min(1, (t - tween.t0) / tween.ms), e = 1 - Math.pow(1 - k, 3); S.lon = tween.lon + tween.dlon * e; S.lat = tween.lat + tween.dlat * e; S.zoom = tween.zoom + tween.dzoom * e; if (k >= 1) tween = null; else kick(); }
      proj.rotate([-S.lon, -S.lat]).translate([S.w / 2, S.h / 2]).scale(S.r * S.zoom);
      ctx.clearRect(0, 0, S.w, S.h);
      ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = C.sea; ctx.fill();
      ctx.beginPath(); path(grat); ctx.strokeStyle = C.grat; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); path(land); ctx.fillStyle = C.land; ctx.fill();
      ctx.beginPath(); path(lines); ctx.strokeStyle = C.line; ctx.lineWidth = 0.7; ctx.stroke();
      ctx.beginPath(); path(dotted); ctx.setLineDash([1.5, 2.5]); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); // borders in dispute
      ctx.beginPath(); path({ type: 'Sphere' }); ctx.strokeStyle = C.rim; ctx.lineWidth = 1.2; ctx.stroke();
      if (o.draw) o.draw(ctx, api);
    }
    const seen = (lon, lat) => d3.geoDistance([lon, lat], [S.lon, S.lat]) < Math.PI / 2 - 0.02;
    const api = {
      state: S, kick, seen, at: (lon, lat) => proj([lon, lat]), path: (g) => { ctx.beginPath(); path(g); },
      zoomBy(f) { S.zoom = Math.max(1, Math.min(14, S.zoom * f)); kick(); },
      turnTo(lon, lat, zoom) {
        let d = (lon - S.lon) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; const z = zoom || S.zoom;
        if (reduced) { S.lon += d; S.lat = lat; S.zoom = z; kick(); return; }
        tween = { t0: performance.now(), ms: 900, lon: S.lon, lat: S.lat, zoom: S.zoom, dlon: d, dlat: lat - S.lat, dzoom: z - S.zoom }; kick();
      },
    };

    /* pointers: one turns, two pinch, a tap picks */
    const P = new Map(); let moved = 0, gap = 0;
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (e) => { P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (P.size === 1) moved = 0; gap = 0; tween = null; try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } });
    canvas.addEventListener('pointermove', (e) => {
      const p = P.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (P.size === 2) { const [a, b] = [...P.values()], g = Math.hypot(a.x - b.x, a.y - b.y); if (gap) api.zoomBy(g / gap); gap = g; return; }
      const k = 57.3 / (S.r * S.zoom); S.lon -= dx * k; S.lat = Math.max(-85, Math.min(85, S.lat + dy * k)); kick();
    });
    const up = (e) => {
      const last = P.size === 1; P.delete(e.pointerId); gap = 0;
      if (e.type === 'pointerup' && last && moved < 7 && o.onPick) { const b = canvas.getBoundingClientRect(), q = [e.clientX - b.left, e.clientY - b.top], ll = Math.hypot(q[0] - S.w / 2, q[1] - S.h / 2) <= S.r * S.zoom ? proj.invert(q) : null; if (ll && isFinite(ll[0])) o.onPick(ll[0], ll[1]); }
      if (!P.size) moved = 0;
    };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); api.zoomBy(Math.exp(-e.deltaY * 0.0016)); }, { passive: false });
    if (window.ResizeObserver) new ResizeObserver(size).observe(canvas); else window.addEventListener('resize', size);
    size();
    return api;
  };
})();
