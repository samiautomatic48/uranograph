/* "Every reactor, 1954 to today". One globe, one clock, and a light for every reactor that ever joined a grid.
   Every picture is worked out from a single number, the film second, so play, scrub, rewind and loop are the same code.
   Drawn with WebGL (a plain canvas is the fallback). The sound is made here with WebAudio; there are no sound files.
   The clock and the camera path come ready-made in data/film.json, written by scripts/build-film.mjs, which also checks
   that every reactor is in sight when it comes on. */
(function () {
  'use strict';
  const stage = document.getElementById('film'); if (!stage) return;
  const $ = (id) => document.getElementById(id), root = document.documentElement;
  let canvas = $('film-globe'); const RAD = Math.PI / 180, KM = 6371, DAY = 864e5, EPOCH = Date.UTC(1954, 0, 1);
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), wall = new URLSearchParams(location.search).has('loop');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const vec = (lat, lon) => { const p = lat * RAD, l = lon * RAD; return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)]; };

  const BACK = 2.8;                                    // seconds: the rewind
  const LENS = 0.3;                                    // spreads out the edge of the globe, where America and Asia sit
  const REACH = 620, SPREAD = 190;                     // km: how far a reactor lights the land around it
  const FAR = 1e6;

  fetch(stage.dataset.src).then((r) => { if (!r.ok) throw new Error('film.json ' + r.status); return r.json(); }).then(begin).catch((e) => { stage.dataset.off = '1'; still(); console.warn('The film could not start: ' + e.message); });
  function still() { const n = stage.querySelector('noscript'); if (n && !stage.querySelector('.film__still')) n.insertAdjacentHTML('afterend', n.textContent); }

  function begin(F) {
    const TOTAL = F.film.total, LEAD = F.film.lead, T1 = F.film.end, HALF = Math.PI / 2;
    /* ---------- the clock: calendar days to film seconds ---------- */
    const months = []; for (let y = 1954, m = 0; ; m++) { if (m > 11) { m = 0; y++; } const d = Math.round((Date.UTC(y, m, 1) - EPOCH) / DAY); months.push(d); if (d > F.today) break; }
    const units = F.units.map(([name, c, lat, lon, mw, on, off, idle]) => ({ name, c: F.countries[c], lat, lon, mw, on, off: off || FAR, idle: idle ? Array.from({ length: idle.length / 2 }, (_, i) => [idle[2 * i], idle[2 * i + 1] || FAR]) : [], v: vec(lat, lon) }));
    const first = units[0].on, monthOf = (d) => { let a = 0, b = months.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (months[m] <= d) a = m; else b = m; } return a; };
    const K = F.film.clock, KN = K.length - 1; // pairs of day and second; a day that appears twice is a stop
    const secOf = (d) => { if (d >= FAR) return FAR; if (d <= K[0][0]) return K[0][1]; let i = 0; while (i < KN && K[i + 1][0] < d) i++; return i >= KN ? K[KN][1] : mix(K[i][1], K[i + 1][1], (d - K[i][0]) / (K[i + 1][0] - K[i][0])); };
    const dayAt = (s) => { if (s <= LEAD) return first - (s < LEAD - 0.01 ? 1 : 0); if (s >= T1) return F.today; let a = 0, b = KN; while (b - a > 1) { const m = (a + b) >> 1; if (K[m][1] <= s) a = m; else b = m; } return Math.min(F.today, mix(K[a][0], K[b][0], (s - K[a][1]) / (K[b][1] - K[a][1]))); };
    units.forEach((u) => { u.s0 = secOf(u.on); u.s1 = u.off < FAR ? secOf(u.off) : FAR; u.si = u.idle.map(([a, b]) => [secOf(a), b < FAR ? secOf(b) : FAR]); });
    const runs = (u, d) => u.on <= d && d < u.off && !u.idle.some((i) => d >= i[0] && d < i[1]);
    const M = F.moments.map((m) => Object.assign({}, m, { v: m.place ? vec(m.lat, m.lon) : null }));
    const fmt = (d) => new Date(EPOCH + d * DAY);

    // how bright a unit is at film second s, 0 to 1
    const glow = (u, s) => { if (s < u.s0) return 0; let g = ease((s - u.s0) / 0.18); if (s > u.s1) g *= 1 - ease((s - u.s1) / 1.1); for (const [a, b] of u.si) if (s > a) g *= 1 - ease((s - a) / 1.1) * (1 - ease((s - b) / 0.25)); return g; };

    /* ---------- places on the sphere ---------- */
    const land = (function () {
      const bin = atob(F.land.bits), n = F.land.n, gold = Math.PI * (3 - Math.sqrt(5)), out = [];
      for (let i = 0; i < n; i++) if (bin.charCodeAt(i >> 3) & (1 << (i & 7))) { const z = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - z * z), a = gold * i; out.push(r * Math.cos(a), r * Math.sin(a), z); }
      return new Float32Array(out);
    })();
    const nLand = land.length / 3, light = new Float32Array(nLand), shade = new Uint8Array(nLand);
    const sites = new Map(); units.forEach((u) => { const k = u.lat + ',' + u.lon; if (!sites.has(k)) sites.set(k, { v: u.v, units: [], near: null, km: null }); const s = sites.get(k); u.site = s; u.n = s.units.push(u) - 1; });
    const plants = [...sites.values()], cosReach = Math.cos((REACH + 260) / KM), lit = new Uint8Array(nLand);
    plants.forEach((p) => { const id = [], km = []; for (let i = 0; i < nLand; i++) { const k = land[3 * i] * p.v[0] + land[3 * i + 1] * p.v[1] + land[3 * i + 2] * p.v[2]; if (k > cosReach) { id.push(i); km.push(Math.acos(Math.min(1, k)) * KM); lit[i] = 1; } } p.near = Uint16Array.from(id); p.km = Float32Array.from(km); p.w = Float32Array.from(km, (d) => (d < REACH ? Math.exp(-(d * d) / (2 * SPREAD * SPREAD)) : 0)); });
    const litIds = []; lit.forEach((v, i) => { if (v) litIds.push(i); });
    // light on the land: every running reactor adds some, and each new one sends out a ripple
    // eyes used to the dark: when only a few are on, each one looks brighter (1 at first, near 0 by the hundredth)
    const dark = (s) => { let n = 0; for (const u of units) { if (u.s0 > s) break; n += glow(u, s); } return 1 / (1 + (n / 9) ** 1.4); };
    function shine(s, ripples) {
      light.fill(0); S.lone = dark(s);
      for (const p of plants) {
        let L = 0; for (const u of p.units) { const g = glow(u, s); if (g > 0) L += (g * (Math.max(60, u.mw) + 1300 * S.lone)) / 1000; }
        if (L > 0.001) for (let i = 0; i < p.near.length; i++) light[p.near[i]] += L * p.w[i];
        if (ripples) for (const u of p.units) { const age = (s - u.s0) / 1.3; if (age <= 0 || age >= 1) continue; const r = age * 760, a = (1.5 + 1.2 * S.lone) * (1 - age) * (0.5 + 0.5 * Math.sqrt(u.mw / 1200) + 0.5 * S.lone); for (let i = 0; i < p.near.length; i++) { const d = (p.km[i] - r) / 80; if (d > -2.5 && d < 2.5) light[p.near[i]] += a * Math.exp(-d * d); } }
      }
      for (const i of litIds) shade[i] = Math.min(255, 255 * (1 - Math.exp(-0.55 * light[i])));
    }

    /* ---------- the camera: longitude and latitude under the middle, and how far the picture reaches from there ---------- */
    const cam = F.film.cam, camAt = (s) => { // a smooth curve through the poses
      const k = clamp(s, 0, TOTAL) / F.film.step, i = Math.min(cam.length - 2, Math.floor(k)), f = k - i, p = cam[Math.max(0, i - 1)], a = cam[i], b = cam[i + 1], q = cam[Math.min(cam.length - 1, i + 2)];
      return a.map((v, j) => v + 0.5 * f * (b[j] - p[j] + f * (2 * p[j] - 5 * v + 4 * b[j] - q[j] + f * (3 * (v - b[j]) + q[j] - p[j]))));
    };

    /* ---------- state ---------- */
    const S = { mode: 'title', s: TOTAL, open: 0, w: 1, h: 1, dpr: 1, cx: 0, cy: 0, R: 1, W: 1.9, K: 1, title: null, film: null, fin: null, fold: 0, m: [1, 0, 0, 0, 1, 0, 0, 0, 1], dx: 0, dy: 0, zoom: 1, drift: 0, dragAt: -1e9, sway: 0, last: 0, raf: 0, seen: true, loop: wall, dirty: true, from: 0, k: 0, held: false, turned: 0, lone: 0, rung: 0 };
    const col = {}; function colors() { const cs = getComputedStyle(root); ['plate', 'plate-land', 'plate-rule', 'plate-ink', 'plate-ink-3', 'glow-demand'].forEach((n) => { const h = cs.getPropertyValue('--' + n).trim().replace('#', ''); col[n] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); }); S.dirty = true; }
    colors(); new MutationObserver(() => { colors(); kick(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { colors(); kick(); });

    function size() {
      const b = stage.getBoundingClientRect(); S.w = Math.max(1, b.width); S.h = Math.max(1, b.height); S.dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.round(S.w * S.dpr), H = Math.round(S.h * S.dpr); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      S.year = null; S.dirty = true; bars.fit(); room(); kick();
    }
    /* Where the globe sits. On the title page and in the film it takes the biggest circle that keeps clear of the words
       and buttons, measured on the screen in front of us, so no light ever shines through a number. */
    const at = (e) => { const b = stage.getBoundingClientRect(), q = e.getBoundingClientRect(); return { l: q.left - b.left, t: q.top - b.top, r: q.right - b.left, b: q.bottom - b.top }; };
    const inked = (e) => { const g = document.createRange(); g.selectNodeContents(e); return at(g); };
    function biggest(box, keep, gap, lean) { // keep: rectangles to stay out of; lean: a gentle pull toward a point
      const fits = (x, y) => { let r = Math.min(x - box.l, box.r - x, y - box.t, box.b - y); for (const k of keep) r = Math.min(r, Math.hypot(Math.max(k.l - x, 0, x - k.r), Math.max(k.t - y, 0, y - k.b)) - gap); return r; };
      let best = [-1e9, 0, 0, 0], step = Math.max(box.r - box.l, box.b - box.t) / 40, x0 = box.l, x1 = box.r, y0 = box.t, y1 = box.b;
      for (let pass = 0; pass < 4; pass++) { for (let x = x0; x <= x1; x += step) for (let y = y0; y <= y1; y += step) { const r = fits(x, y), v = r - 0.02 * Math.hypot(x - lean[0], y - lean[1]); if (v > best[0]) best = [v, x, y, r]; } x0 = best[1] - step; x1 = best[1] + step; y0 = best[2] - step; y1 = best[2] + step; step /= 5; }
      return [best[1], best[2], Math.max(40, best[3])];
    }
    const longest = 'Newest: ' + units.reduce((n, u) => (u.name.length > n.length ? u.name : n), '') + '\n ';
    function room() {
      const { w, h } = S, head = document.querySelector('.doc__head'), wide = w > h * 1.05 && (w >= 820 || h < 520);
      if (S.mode === 'title') {
        const words = [...head.children].filter((e) => e.offsetParent).map(inked), foot = Math.max(...words.map((q) => q.b)), edge = Math.max(...words.map((q) => q.r));
        if (wide) { const R = Math.min(0.52 * h, 0.56 * (w - edge)); S.title = [Math.max(0.69 * w, edge + 20 + R), 0.56 * h, R, 0]; }
        else { const left = h - foot - 14, R = Math.min(0.62 * w, Math.max(0.46 * w, 0.62 * left)); S.title = [0.5 * w, foot + 14 + R, R, clamp(1 - left / (2 * R), 0, 0.8)]; } // the last number: how much of it is below the screen
        return;
      }
      const was = elNew.textContent; elNew.textContent = longest; const hud = [elYear, elCount, elNew, ...stage.querySelectorAll('.film__btn')].filter((e) => e.offsetParent).map(at); elNew.textContent = was; const bar = at(document.querySelector('.film__bar')), cap = document.createElement('div'), ended = elEnd.hidden; cap.className = 'film__cap'; cap.style.visibility = 'hidden'; stage.insertBefore(cap, elEnd); elEnd.hidden = true;
      let words = null; M.forEach((m) => { fill(cap, m.when, m.t, m.x); const q = at(cap); if (!words || q.b - q.t > words.b - words.t) words = q; }); elEnd.hidden = false; endWords(cap); const last = [cap, elEnd].map(at); elEnd.hidden = ended; cap.remove(); const upright = S.w <= S.h * 1.05;
      // the bottom rim holds only ice, so on an upright screen it may slip a little way behind the caption
      const box = { l: 6, t: upright ? 6 : 10, r: w - 6, b: bar.t - 4 }, fit = (more) => [...biggest(box, hud.concat(more), upright ? 2 : 14, [0.55 * w, 0.45 * h]), 0];
      S.film = fit([upright ? { l: words.l, t: words.t + 0.015 * w, r: words.r, b: words.b } : words]); S.fin = fit(last); // the last screen has buttons too, so the globe draws back a little
    }
    function place() {
      const o = ease(S.open), A = S.title, B = S.film ? S.film.map((v, i) => mix(v, S.fin[i], ease(S.fold))) : A, t = [28 + S.sway, 50 - 62 * A[3], 104];
      const c = calm.matches && S.mode !== 'title' ? F.film.still.slice() : S.mode === 'title' ? t : S.open < 1 ? camAt(S.s).map((v, i) => mix(t[i], v, o)) : camAt(S.s);
      S.cx = mix(A[0], B[0], o); S.cy = mix(A[1], B[1], o); S.R = mix(A[2], B[2], o); const view = clamp(c[2] / S.zoom, 14, 150); S.W = view * RAD; S.K = 90 / view;
      S.px = clamp(Math.sqrt(S.R / 420), 0.62, 2.4) * Math.sqrt(100 / view);
      const lo = (c[0] + S.dx + S.drift) * RAD, la = clamp(c[1] + S.dy, -80, 88) * RAD, cl = Math.cos(lo), sl = Math.sin(lo), cp = Math.cos(la), sp = Math.sin(la);
      S.m = [-sl, cl, 0, -sp * cl, -sp * sl, cp, cp * cl, cp * sl, sp];
    }
    // the globe opened out: whatever lies S.W away from the middle sits on the rim. The last number is 1 in the middle, 0 at the rim, less behind it.
    const project = (v) => { const m = S.m, x = m[0] * v[0] + m[1] * v[1], y = m[3] * v[0] + m[4] * v[1] + m[5] * v[2], z = m[6] * v[0] + m[7] * v[1] + m[8] * v[2], q = Math.hypot(x, y), a = Math.min(3.1, (Math.atan2(q, z) * HALF) / S.W), r = q > 1e-6 ? mix(Math.sin(a), a / HALF, LENS) / q : 0; return [S.cx + S.R * x * r, S.cy - S.R * y * r, Math.cos(a)]; };
    const petal = (u) => { const r = u.n ? Math.sqrt(u.n) * 2.7 * S.px : 0, a = (u.n + 1) * 2.4; return [Math.cos(a) * r, Math.sin(a) * r]; }; // reactors on one site sit side by side
    const dotR = (mw) => 0.75 + 1.45 * Math.sqrt(mw / 1200);

    /* ---------- drawing ---------- */
    const news = F.building.map((b, i) => ({ v: vec(b[2], b[3]), i })), seenSite = {}; F.building.forEach((b, i) => { const k = b[2] + ',' + b[3]; news[i].n = seenSite[k] = seenSite[k] == null ? (sites.has(k) ? sites.get(k).units.length : 0) : seenSite[k] + 1; });
    const lines = (function () { const out = [], seg = (a, b) => out.push(...a, ...b); for (let lon = 0; lon < 360; lon += 30) for (let la = -80; la < 80; la += 4) seg(vec(la, lon), vec(la + 4, lon)); for (let la = -60; la <= 60; la += 30) for (let lon = 0; lon < 360; lon += 4) seg(vec(la, lon), vec(la, lon + 4)); return new Float32Array(out); })();
    let paint = null;
    function glPaint() {
      const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl) return null;
      const HEAD = 'precision highp float;uniform mat3 M;uniform vec2 C;uniform vec2 V;uniform float R;uniform float W;uniform float D;uniform float P;' +
        'vec3 put(vec3 p){vec3 v=M*p;float q=length(v.xy);float a=min(3.1,atan(q,v.z)*1.5707963/W);float r=mix(sin(a),a/1.5707963,' + LENS.toFixed(3) + ');return vec3(C+R*(q>1e-5?v.xy/q*r:vec2(0.))*vec2(1.,-1.),cos(a));}' +
        'vec4 clip(vec2 s){return vec4(s.x/V.x*2.-1.,1.-s.y/V.y*2.,0.,1.);}';
      const prog = (vs, fs, names) => {
        const p = gl.createProgram(); [[gl.VERTEX_SHADER, HEAD + vs], [gl.FRAGMENT_SHADER, 'precision mediump float;' + fs]].forEach(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
        gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const a = {}, u = {}; names.a.forEach((n) => { a[n] = gl.getAttribLocation(p, n); }); ['M', 'C', 'V', 'R', 'W', 'D', 'P', 'T', 'dpr', 'grow', 'land', 'blue', 'ink', 'ash', 'c', 'soft', 'lone', 'on', 'veil'].forEach((n) => { u[n] = gl.getUniformLocation(p, n); }); return { p, a, u };
      };
      const buf = (data, use) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use || gl.STATIC_DRAW); return b; };
      const LANDP = prog('attribute vec3 p;attribute float e;varying float E;varying float A;varying float Z;void main(){vec3 q=put(p);E=e;A=smoothstep(0.,.3,q.z);float r=R*1.5707963/W*.0036*(.5+.95*e)*(.6+.4*q.z);Z=max(2.,2.*r*D+1.);if(q.z<.01){gl_Position=vec4(2.,2.,0.,1.);gl_PointSize=1.;return;}gl_Position=clip(q.xy);A*=min(1.,2.*r*D+.35);gl_PointSize=Z;}',
        'uniform vec3 land;uniform vec3 blue;uniform vec3 ink;uniform float veil;varying float E;varying float A;varying float Z;void main(){float d=length(gl_PointCoord-.5)*Z;float k=clamp(Z*.5-d,0.,1.);float b=smoothstep(.02,.12,E);vec3 c=mix(land,mix(blue,ink,smoothstep(.75,1.,E)*.55),b);float a=mix(.58,(.25+.75*E)*veil,b)*A*k;gl_FragColor=vec4(c*a,a);}', { a: ['p', 'e'] });
      const LINEP = prog('attribute vec3 p;varying float A;void main(){vec3 q=put(p);A=q.z<-.02?0.:1.;gl_Position=clip(q.xy);}', 'uniform vec4 c;varying float A;void main(){if(A<.99)discard;gl_FragColor=vec4(c.rgb*c.a,c.a);}', { a: ['p'] });
      // g: brightness, i: idle ring, x: ash of a closed one, f: age since it came on
      const UNITP = prog('attribute vec3 p;attribute vec3 o;attribute vec4 t;attribute vec4 t2;uniform float T;uniform float soft;uniform float lone;varying float g;varying float i;varying float x;varying float f;varying float q;varying float r;varying float Z;varying float A;' +
        'float up(float a,float w){return smoothstep(0.,1.,(T-a)/w);}' +
        'void main(){vec3 v=put(p);if(v.z<.0||T<t.x){gl_Position=vec4(2.,2.,0.,1.);gl_PointSize=1.;return;}' +
        'float k1=up(t.z,1.1)*(1.-up(t.w,.25));float k2=max(up(t2.x,1.1)*(1.-up(t2.y,.25)),up(t2.z,1.1)*(1.-up(t2.w,.25)));float dead=up(t.y,1.1);i=max(k1,k2)*(1.-dead);g=up(t.x,.18)*(1.-dead)*(1.-max(k1,k2));x=dead;f=soft>.5?9.:T-t.x;q=soft>.5?9.:T>t.y?T-t.y:T>t.z&&T<t.w?T-t.z:T>t2.x&&T<t2.y?T-t2.x:T>t2.z&&T<t2.w?T-t2.z:9.;r=(o.z+2.6*lone)*P;A=smoothstep(0.,.12,v.z);' +
        'float big=f<1.2?r+27.*P+2.:max(r*3.2,r+3.)+1.;if(q<.9)big=max(big,r+17.*P+2.);Z=2.*big*D;gl_Position=clip(v.xy+o.xy*P);gl_PointSize=Z;}',
        'uniform vec3 blue;uniform vec3 ink;uniform vec3 ash;uniform float dpr;uniform float grow;uniform float veil;varying float g;varying float i;varying float x;varying float f;varying float q;varying float r;varying float Z;varying float A;' +
        'float ring(float d,float R,float w){return clamp(w*.5+0.5/dpr-abs(d-R),0.,1./dpr)*dpr;}' +
        'void main(){float d=length(gl_PointCoord-.5)*Z/dpr;float hot=f<1.2?exp(-4.*f):0.;float c=clamp((r*g*(1.+1.5*hot)-d)*dpr+.5,0.,1.)*step(.01,g);float h=clamp((r*(3.+2.*hot)-d)*dpr+.5,0.,1.)*g*(.17+.25*hot);' +
        'float w=f<1.2?ring(d,r+26.*grow*(1.-exp(-3.2*f)),1.1)*pow(1.-f/1.2,1.6)*.9:0.;vec3 col=ink*c+blue*(h*(1.-c)+w);col+=blue*ring(d,r+.7,1.)*i*.95;col+=ash*ring(d,max(1.,r*.75),.8)*x*.7;if(q<.9)col+=ink*ring(d,r+16.*grow*(1.-q/.9)*(1.-q/.9),1.)*.6*smoothstep(0.,.1,q);gl_FragColor=vec4(col*A*veil,1.);}', { a: ['p', 'o', 't', 't2'] });
      const NEWP = prog('attribute vec3 p;attribute vec3 o;uniform float on;uniform float T;varying float a;varying float r;varying float Z;void main(){vec3 q=put(p);float k=clamp(on*3.2-o.z*2.2,0.,1.);if(q.z<0.||k<=0.){gl_Position=vec4(2.,2.,0.,1.);gl_PointSize=1.;return;}a=k*smoothstep(0.,.12,q.z)*(.72+.28*sin(T*2.2+o.z*9.));r=(3.2+7.*(1.-k)+.5*sin(T*2.2+o.z*9.))*max(P,.75);Z=2.*(r+2.)*D;gl_Position=clip(q.xy+o.xy*P);gl_PointSize=Z;}',
        'uniform vec3 ink;uniform float dpr;varying float a;varying float r;varying float Z;void main(){float d=length(gl_PointCoord-.5)*Z/dpr;float k=clamp(.65+0.5/dpr-abs(d-r),0.,1./dpr)*dpr;gl_FragColor=vec4(ink*k*a,1.);}', { a: ['p', 'o'] });
      const B = { land: buf(land), shade: buf(shade, gl.DYNAMIC_DRAW), lines: buf(lines), rim: buf(new Float32Array(Array.from({ length: 241 }, (_, i) => [Math.cos((i / 240) * 2 * Math.PI), Math.sin((i / 240) * 2 * Math.PI), 0]).flat())) };
      const pet = (n) => { const r = n ? Math.sqrt(n) * 2.7 : 0, a = (n + 1) * 2.4; return [Math.cos(a) * r, Math.sin(a) * r]; };
      B.up = buf(new Float32Array(units.flatMap((u) => u.v))); B.uo = buf(new Float32Array(units.flatMap((u) => [...pet(u.n), dotR(u.mw)])));
      B.ut = buf(new Float32Array(units.flatMap((u) => { const a = u.si[u.si.length - 1] || [FAR, FAR]; return [u.s0, u.s1, a[0], a[1]]; }))); B.ut2 = buf(new Float32Array(units.flatMap((u) => [...(u.si.length > 1 ? u.si[0] : [FAR, FAR]), ...(u.si.length > 2 ? u.si[1] : [FAR, FAR])])));
      B.np = buf(new Float32Array(news.flatMap((n) => n.v))); B.no = buf(new Float32Array(news.flatMap((n) => [...pet(n.n), n.i / news.length])));
      const bind = (P, n, b, k, type) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(P.a[n]); gl.vertexAttribPointer(P.a[n], k, type || gl.FLOAT, !!type, 0, 0); };
      const use = (P, m, W) => { gl.useProgram(P.p); const q = m || S.m; gl.uniformMatrix3fv(P.u.M, false, [q[0], q[3], q[6], q[1], q[4], q[7], q[2], q[5], q[8]]); gl.uniform2f(P.u.C, S.cx, S.cy); gl.uniform2f(P.u.V, S.w, S.h); gl.uniform1f(P.u.R, S.R); gl.uniform1f(P.u.W, W || S.W); gl.uniform1f(P.u.D, S.dpr); gl.uniform1f(P.u.P, S.px); gl.uniform1f(P.u.dpr, S.dpr); gl.uniform1f(P.u.grow, S.px); };
      const rgb = (P, n, c) => { if (P.u[n]) gl.uniform3f(P.u[n], c[0], c[1], c[2]); };
      return function (s, on, fresh, veil) {
        if (gl.isContextLost()) return;
        gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(...col.plate, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        use(LINEP); gl.uniform4f(LINEP.u.c, ...col['plate-rule'], 0.62); bind(LINEP, 'p', B.lines, 3); gl.drawArrays(gl.LINES, 0, lines.length / 3);
        use(LINEP, [1, 0, 0, 0, 1, 0, 0, 0, 1], HALF); gl.uniform4f(LINEP.u.c, ...col['plate-rule'], 1); bind(LINEP, 'p', B.rim, 3); gl.drawArrays(gl.LINE_STRIP, 0, 241);
        use(LANDP); rgb(LANDP, 'land', col['plate-land']); rgb(LANDP, 'blue', col['glow-demand']); rgb(LANDP, 'ink', col['plate-ink']); gl.uniform1f(LANDP.u.veil, veil); bind(LANDP, 'p', B.land, 3); bind(LANDP, 'e', B.shade, 1, gl.UNSIGNED_BYTE); if (fresh) gl.bufferSubData(gl.ARRAY_BUFFER, 0, shade); gl.drawArrays(gl.POINTS, 0, nLand); gl.disableVertexAttribArray(LANDP.a.e);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
        use(UNITP); rgb(UNITP, 'blue', col['glow-demand']); rgb(UNITP, 'ink', col['plate-ink']); rgb(UNITP, 'ash', col['plate-ink-3']); gl.uniform1f(UNITP.u.T, s); gl.uniform1f(UNITP.u.lone, S.lone); gl.uniform1f(UNITP.u.veil, veil); gl.uniform1f(UNITP.u.soft, calm.matches || S.mode === 'title' || S.mode === 'back' ? 1 : 0);
        bind(UNITP, 'p', B.up, 3); bind(UNITP, 'o', B.uo, 3); bind(UNITP, 't', B.ut, 4); bind(UNITP, 't2', B.ut2, 4); gl.drawArrays(gl.POINTS, 0, units.length); gl.disableVertexAttribArray(UNITP.a.t); gl.disableVertexAttribArray(UNITP.a.t2);
        if (on > 0) { use(NEWP); rgb(NEWP, 'ink', col['plate-ink']); gl.uniform1f(NEWP.u.on, on); gl.uniform1f(NEWP.u.T, calm.matches ? 0 : (S.last / 1000) % 628); bind(NEWP, 'p', B.np, 3); bind(NEWP, 'o', B.no, 3); gl.drawArrays(gl.POINTS, 0, news.length); }
      };
    }
    // the same picture on a plain canvas, for a browser with no WebGL
    function flatPaint() {
      const c = canvas.getContext('2d'); if (!c) return () => {};
      const ink = (k, a) => 'rgba(' + col[k].map((v) => Math.round(v * 255)).join(',') + ',' + a + ')';
      return function (s, on) {
        c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); c.fillStyle = ink('plate', 1); c.fillRect(0, 0, S.w, S.h); c.lineWidth = 1; c.strokeStyle = ink('plate-rule', 0.7); c.beginPath();
        for (let i = 0; i < lines.length; i += 6) { const a = project(lines.subarray(i, i + 3)), b = project(lines.subarray(i + 3, i + 6)); if (a[2] > 0 && b[2] > 0) { c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); } } c.moveTo(S.cx + S.R, S.cy); c.arc(S.cx, S.cy, S.R, 0, 7); c.stroke();
        for (let i = 0; i < nLand; i++) { const e = shade[i] / 255; if (e < 0.04 && i % 2) continue; const q = project([land[3 * i], land[3 * i + 1], land[3 * i + 2]]); if (q[2] < 0.05) continue; const r = Math.max(0.8, S.R * S.K * 0.0072 * (0.5 + 0.95 * e)); c.fillStyle = e > 0.04 ? ink('glow-demand', (0.25 + 0.75 * e).toFixed(2)) : ink('plate-land', 0.45); c.fillRect(q[0] - r / 2, q[1] - r / 2, r, r); }
        for (const u of units) { if (s < u.s0) continue; const q = project(u.v); if (q[2] < 0) continue; const o = petal(u), g = glow(u, s), r = (dotR(u.mw) + 2.6 * S.lone) * S.px, x = q[0] + o[0], y = q[1] + o[1]; if (g > 0.05) { c.fillStyle = ink('glow-demand', 0.2 * g); c.beginPath(); c.arc(x, y, r * 3, 0, 7); c.fill(); c.fillStyle = ink('plate-ink', g); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } else { c.strokeStyle = s >= u.s1 ? ink('plate-ink-3', 0.6) : ink('glow-demand', 0.9); c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); } }
        if (on > 0) { c.strokeStyle = ink('plate-ink', 0.9 * Math.min(1, on)); news.forEach((n) => { const q = project(n.v); if (q[2] < 0) return; const o = petal(n); c.beginPath(); c.arc(q[0] + o[0], q[1] + o[1], 2.8, 0, 7); c.stroke(); }); }
      };
    }
    try { paint = glPaint(); } catch (e) { console.warn('No WebGL: ' + e.message); }
    if (!paint) { const c = canvas.cloneNode(false); canvas.replaceWith(c); canvas = c; paint = flatPaint(); } // a canvas that has tried WebGL cannot turn into a plain one
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { paint = glPaint() || paint; S.shone = null; S.dirty = true; kick(); });

    /* ---------- the years along the bottom: started up, closed down. It is also the scrubber ---------- */
    const seek = $('film-seek'), yc = $('film-years'), maxM = +seek.max, tall = Math.max(...F.years.map((y) => y[1]));
    const bars = {
      fit() { const b = yc.getBoundingClientRect(); if (!b.width) return; bars.w = b.width; bars.h = b.height; yc.width = Math.round(b.width * S.dpr); yc.height = Math.round(b.height * S.dpr); bars.at = null; },
      draw(d) {
        const m = Math.min(maxM, monthOf(d)); if (!bars.w || bars.at === m) return; bars.at = m; const c = yc.getContext('2d'), { w, h } = bars, css = (k, a) => 'rgba(' + col[k].map((v) => Math.round(v * 255)).join(',') + ',' + a + ')';
        const X = (k) => 7 + (k / maxM) * (w - 14), step = X(12) - X(0), base = Math.round(h * 0.55), up = base - 3, bw = Math.max(1.5, step - Math.max(1.4, step * 0.36)), fs = Math.max(10, Math.round(h / 7));
        c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); c.clearRect(0, 0, w, h); c.fillStyle = css('plate-rule', 1); c.fillRect(7, base, w - 14, 1);
        F.years.forEach(([, on, off], i) => { const x = X(i * 12), past = m >= i * 12 ? (m >= i * 12 + 11 || m === maxM ? 1 : 0.55 + 0.04 * (m - i * 12)) : 0; c.fillStyle = css('glow-demand', past ? past : 0.24); const a = (on / tall) * up; c.fillRect(x, base - a, bw, a); c.fillStyle = css('plate-ink-3', past ? past : 0.35); const b = (off / tall) * up; c.fillRect(x, base + 1, bw, b); });
        c.font = '500 ' + fs + 'px ' + (getComputedStyle(root).getPropertyValue('--f-mono') || 'monospace'); c.textBaseline = 'bottom'; c.textAlign = 'center'; const every = w < 560 ? 20 : 10;
        F.years.forEach(([y], i) => { if (y % every) return; const x = X(i * 12); c.fillStyle = css('plate-ink-3', m >= i * 12 ? 1 : 0.75); c.fillText(y, x, h); });
      },
    };

    /* ---------- words on the picture ---------- */
    const elYear = $('film-year'), elN = $('film-n'), elNew = $('film-new'), elUnit = $('film-unit'), elCount = elN.parentElement, elCap = $('film-cap'), elPlace = $('film-place'), elEnd = $('film-end'), bPlay = $('film-play'); let capKey = null, newAt = 0, newest = null;
    const fill = (box, when, title, text) => { box.textContent = ''; [['span', 'label', when], ['b', 'film__t', title], ['span', 'film__x', text]].forEach(([t, c, x]) => { const e = document.createElement(t); e.className = c; e.textContent = x; box.appendChild(e); }); };
    const endWords = (box) => fill(box, 'Today', F.running + ' running', F.building.length + ' more are being built.');
    const noun = (n) => (n === 1 ? 'reactor running' : 'reactors running');
    function hud(d, now) {
      const y = fmt(d).getUTCFullYear(); if (S.year !== y) { S.year = y; elYear.textContent = y; }
      let n = 0, last = null; for (const u of units) { if (u.on > d) break; last = u; if (runs(u, d)) n++; } if (S.count !== n) { S.count = n; elN.textContent = n; elUnit.textContent = noun(n); }
      if (last !== newest && (now - newAt > 420 || S.mode !== 'play')) { newest = last; newAt = now; elNew.textContent = last ? 'Newest: ' + last.name + '\n' + last.c : ''; } elNew.dataset.off = S.mode === 'title' || S.s > T1 + 0.8 ? '1' : '0';
      const m = S.mode === 'title' || S.mode === 'back' ? null : M.find((q) => S.s >= q.s && S.s < q.e), end = S.mode !== 'title' && S.mode !== 'back' && S.s > T1 + 0.8, key = end ? 'end' : m ? m.t : '';
      if (key !== capKey) {
        capKey = key; elCap.dataset.on = key ? '1' : '0';
        if (end) endWords(elCap); else if (m) fill(elCap, m.when, m.t, m.x);
      }
      if (m && m.v) { const q = project(m.v), ok = q[2] > 0.08 && q[1] > 60 && q[1] < S.h - 90 && q[0] > 6 && q[0] < S.w - 6; elPlace.hidden = !ok; if (ok) { if (elPlace.lastChild.textContent !== m.place) { elPlace.lastChild.textContent = m.place; elPlace.dataset.first = m === M[0] ? '1' : '0'; } elPlace.dataset.flip = q[0] > S.w * 0.62 ? '1' : '0'; elPlace.style.transform = 'translate(' + q[0].toFixed(1) + 'px,' + q[1].toFixed(1) + 'px)'; elPlace.style.opacity = ease((S.s - m.s) * 2) * ease((m.e - S.s) * 2); } } else if (!elPlace.hidden) elPlace.hidden = true;
      if (document.activeElement !== seek || S.mode === 'play' || S.mode === 'back') { const v = Math.min(maxM, monthOf(d)); if (+seek.value !== v) seek.value = v; }
      if (S.said !== y + ':' + n) { S.said = y + ':' + n; seek.setAttribute('aria-valuetext', fmt(d).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }) + ', ' + n + ' ' + noun(n)); }
      bars.draw(d);
    }

    /* ---------- the frame ---------- */
    function kick() { if (!S.raf && S.seen) S.raf = requestAnimationFrame(frame); }
    function frame(now) {
      S.raf = 0; if (S.mode === 'title' && S.open === 0 && !S.dirty && now - S.last < 30) return kick(); const dt = clamp((now - S.last) / 1000, 0, 0.1); S.last = now; const want = S.mode === 'title' ? 0 : 1;
      if (S.open !== want) S.open = calm.matches ? want : clamp(S.open + (want ? dt : -dt) / 1.6, 0, 1);
      const fold = S.mode === 'end' ? 1 : 0; if (S.fold !== fold) S.fold = calm.matches ? fold : clamp(S.fold + (fold ? dt : -dt) / 1.2, 0, 1);
      if (S.mode === 'title' && !calm.matches) S.sway = 13 * Math.sin(now / 9000);
      if (S.mode === 'back') { S.k = Math.min(1, S.k + dt / (calm.matches ? 0.01 : BACK)); const e = S.k < 0.5 ? 4 * S.k ** 3 : 1 - (-2 * S.k + 2) ** 3 / 2; { const p = S.s; S.s = S.from * (1 - e); if (now - S.rung > 65) { S.rung = now; sound.sweep(S.s, p, 1, 0.3); } } S.drift = S.turned * (1 - e); if (S.k >= 1) { S.s = 0; S.drift = 0; set('play'); } }
      else if (S.mode === 'play' && !S.held) { S.s += dt; sound.pump(); if (S.s >= TOTAL) { S.s = TOTAL; if (S.loop) back(); else set('end'); } }
      if ((S.mode === 'end' || (S.mode === 'play' && S.s > T1 + 4)) && !calm.matches && !S.dragging) S.drift += dt * 2.2 * (S.mode === 'end' ? 1 : ease((S.s - T1 - 4) / 3));
      if (S.mode === 'play' && !S.dragging && now - S.dragAt > 1600) { const f = Math.exp(-dt * 1.6); S.dx *= f; S.dy *= f; S.zoom = 1 + (S.zoom - 1) * f; }
      place(); const key = S.s.toFixed(3), fresh = S.shone !== key; if (fresh) { shine(S.s, !calm.matches && S.mode !== 'title' && S.mode !== 'back'); S.shone = key; }
      const on = S.mode === 'title' || S.mode === 'back' ? 0 : clamp((S.s - T1 - 1.6) / 3.4, 0, 1); paint(S.s, on, fresh, on > 0 ? 1 - 0.62 * ease((S.s - T1 - 1.2) / 1.2) * (1 - ease((S.s - T1 - 6.4) / 2)) : 1); hud(dayAt(S.s), now);
      S.dirty = false; if (!(S.mode === 'pause' && !S.dragging && S.open === want) && !(calm.matches && S.mode !== 'play' && S.mode !== 'back')) kick();
    }

    /* ---------- sound: a soft bell for every start, a muffled one for every stop, and a low chord under them ---------- */
    const sound = (function () {
      let A = null, on = false, at = 0;
      const MIDI = [45, 47, 50, 52, 54, 57, 59, 62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86]; // D major, five notes: any of them sound well together
      const sorted = units.map((u) => u.mw).sort((p, q) => p - q), rank = (mw) => { let a = 0, b = 0; for (const v of sorted) { if (v < mw) a++; if (v <= mw) b++; } return (a + b) / 2 / sorted.length; };
      const ev = []; units.forEach((u) => { const k = Math.min(MIDI.length - 1, Math.floor((1 - rank(u.mw)) * MIDI.length)); ev.push({ s: u.s0, k, u, up: 1 }); u.si.forEach(([a, b]) => { ev.push({ s: a, k, u, up: 0 }); if (b < FAR && b < u.s1) ev.push({ s: b, k, u, up: 1 }); }); if (u.s1 < FAR && !u.si.some((i) => i[0] < u.s1 && i[1] >= u.s1)) ev.push({ s: u.s1, k, u, up: 0 }); });
      [2, 5, 7, 9, 10, 12].forEach((k, i) => ev.push({ s: T1 + 1.6 + i * 0.42, k, up: 2 })); ev.sort((p, q) => p.s - q.s); ev.forEach((e, i) => { let n = 0; for (let j = i; j >= 0 && e.s - ev[j].s < 0.6; j--) n++; for (let j = i + 1; j < ev.length && ev[j].s - e.s < 0.6; j++) n++; e.soft = 1 / Math.sqrt(1 + n / 5); });
      { let run = 0, base = -1; ev.forEach((e) => { if (e.s - base < 0.002) run++; else { run = 0; base = e.s; } e.late = Math.min(0.9, run * 0.055); }); } // many on one day ring as a run, not one crash
      // the chord below changes at the moments; all share the notes above
      const CH = [[38, 45, 57], [35, 42, 50], [43, 50, 59], [38, 45, 54], [40, 47, 55], [43, 50, 57], [38, 45, 54], [35, 42, 50], [43, 50, 59], [40, 47, 57], [38, 45, 54]], hz = (m) => 440 * 2 ** ((m - 69) / 12);
      function build() {
        const C = new (window.AudioContext || window.webkitAudioContext)(), out = C.createGain(), comp = C.createDynamicsCompressor(), bus = C.createGain(), dull = C.createBiquadFilter(), room = C.createConvolver(), wet = C.createGain(); out.gain.value = 0;
        comp.threshold.value = -12; comp.ratio.value = 8; comp.attack.value = 0.004; dull.type = 'lowpass'; dull.frequency.value = 420; wet.gain.value = 0.55; bus.connect(comp); bus.connect(room); room.connect(wet); wet.connect(comp); dull.connect(comp); dull.connect(room); comp.connect(out); out.connect(C.destination);
        const len = Math.floor(C.sampleRate * 2.8), ir = C.createBuffer(2, len, C.sampleRate); for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += ((Math.random() * 2 - 1) - lp) * (0.5 - 0.4 * t); x[i] = lp * (1 - t) ** 3 * Math.min(1, i / 900); } } room.buffer = ir;
        const tone = C.createBiquadFilter(), low = C.createGain(); tone.type = 'lowpass'; tone.frequency.value = 200; low.gain.value = 0; tone.connect(low); low.connect(comp); low.connect(room);
        const osc = CH[0].flatMap((m, i) => [-4, 5].map((ct) => { const o = C.createOscillator(), g = C.createGain(); o.type = i ? 'triangle' : 'sawtooth'; o.detune.value = ct; o.frequency.value = hz(m); g.gain.value = i ? 0.3 : 0.16; o.connect(g); g.connect(tone); o.start(); return { o, i }; }));
        return { C, out, bus, dull, tone, low, osc, bells: [], ch: 0 };
      }
      function bell(k) {
        if (A.bells[k]) return A.bells[k]; const sr = Math.min(32000, A.C.sampleRate), f = hz(MIDI[k]), n = Math.floor(sr * 2.6), b = A.C.createBuffer(1, n, sr), x = b.getChannelData(0), tau = 0.95 - 0.028 * k, body = 0.55 - 0.02 * k;
        const P = [[1, 1, tau], [2, body, tau * 0.55], [3.01, body * 0.45, tau * 0.3], [5.42, 0.07, 0.07]]; for (const [m, a, t] of P) { const w = (2 * Math.PI * f * m) / sr, c = 2 * Math.cos(w), q = Math.exp(-1 / (t * sr)); let s1 = -Math.sin(w), s0 = 0, e = a; for (let i = 0; i < n; i++) { const s = s0; x[i] += s * e; const nx = c * s0 - s1; s1 = s0; s0 = nx; e *= q; } }
        const at2 = Math.floor(sr * 0.006), rel = Math.floor(sr * 0.2); for (let i = 0; i < at2; i++) x[i] *= i / at2; for (let i = 0; i < rel; i++) x[n - 1 - i] *= i / rel; return (A.bells[k] = b);
      }
      function hit(e, when, gain) {
        const src = A.C.createBufferSource(), g = A.C.createGain(), size = e.u ? 0.6 + 0.4 * Math.sqrt(e.u.mw / 1300) : 1; src.buffer = bell(e.k); src.playbackRate.value = e.up || e.k < 6 ? 1 : 0.5; g.gain.value = (e.up === 2 ? 0.17 : e.up ? 0.26 * size * e.soft : 0.26 * e.soft) * (gain || 1); src.connect(g);
        const to = e.up ? A.bus : A.dull; if (A.C.createStereoPanner && e.u) { const p = A.C.createStereoPanner(), q = project(e.u.v); p.pan.value = clamp((q[0] - S.w / 2) / (S.w / 2), -0.85, 0.85); g.connect(p); p.connect(to); } else g.connect(to); src.start(when);
      }
      return {
        get on() { return on; },
        async set(v) {
          on = v; if (v && !A) { try { A = build(); } catch (e) { on = false; return; } for (let k = 0; k < MIDI.length; k++) setTimeout(() => bell(k), 30 * k); }
          if (A) { if (v) await A.C.resume().catch(() => {}); A.out.gain.setTargetAtTime(v ? 0.62 : 0, A.C.currentTime, 0.12); } sound.seek();
        },
        seek() { at = ev.findIndex((e) => e.s > S.s); if (at < 0) at = ev.length; },
        pump() {
          if (!on || !A) return; const t = A.C.currentTime; while (at < ev.length && ev[at].s < S.s + 0.12) { const e = ev[at++]; if (e.s > S.s - 0.2) hit(e, t + Math.max(0, e.s - S.s) + e.late); }
          let ch = 0; M.forEach((m, i) => { if (S.s >= m.s) ch = Math.min(i, CH.length - 2); }); if (S.s > T1) ch = CH.length - 1; if (ch !== A.ch) { A.ch = ch; A.osc.forEach(({ o, i }) => o.frequency.setTargetAtTime(hz(CH[ch][i]), t, 0.14)); }
          let hush = 1; M.forEach((m) => { if (m.hush && S.s > m.s - 0.1 && S.s < m.s + 5) hush = 1 - 0.9 * m.hush * (1 - ease((S.s - m.s - 1.5) / 3.5)); }); const full = (S.count || 0) / F.film.peak, fade = ease((TOTAL - S.s) / 5) * ease((S.s - LEAD) / 5);
          A.tone.frequency.setTargetAtTime(150 + 620 * full * hush, t, 0.3); A.bus.gain.setTargetAtTime(0.25 + 0.75 * hush, t, 0.12); A.low.gain.setTargetAtTime((0.035 + 0.075 * full) * hush * fade, t, 0.35);
        },
        hush() { if (A) A.low.gain.setTargetAtTime(0, A.C.currentTime, 0.2); },
        sweep(a, b, most, gain) { if (!on || !A) return; const lo = Math.min(a, b), hi = Math.max(a, b), l = ev.filter((e) => e.u && e.s > lo && e.s <= hi); const n = Math.min(most || 6, l.length); for (let i = 0; i < n; i++) hit(l[Math.floor((i * l.length) / n)], A.C.currentTime + i * 0.02, gain || 0.8); },
      };
    })();

    /* ---------- controls ---------- */
    const ICON = { play: 'M4 2.5v11l9.5-5.5z', pause: 'M4 2.500h3v11H4zM9 2.500h3v11H9z', again: 'M3.200 8a4.800 4.800 0 1 0 1.500-3.500M3 2v3.500h3.500' };
    let lock = null; const awake = (v) => { if (!navigator.wakeLock) return; if (v && !lock) navigator.wakeLock.request('screen').then((l) => { lock = l; l.addEventListener('release', () => { lock = null; }); }).catch(() => {}); else if (!v && lock) lock.release().catch(() => {}); };
    function set(mode) {
      S.mode = mode; const go = mode === 'play' || mode === 'back', k = go ? 'pause' : mode === 'end' ? 'again' : 'play'; bPlay.dataset.icon = k; bPlay.querySelector('path').setAttribute('d', ICON[k]); bPlay.setAttribute('aria-label', { pause: 'Pause', again: 'Play again', play: 'Play' }[k]);
      stage.dataset.mode = mode; elEnd.hidden = mode !== 'end'; if (mode === 'play') sound.seek(); else sound.hush(); awake(go); if (!go) wake(); tip(null); kick();
    }
    function back() { S.from = S.s; S.turned = ((((S.drift + 180) % 360) + 360) % 360) - 180; S.k = 0; set('back'); }
    const rest = [...document.body.children].filter((e) => !e.contains(stage)).concat([...stage.parentElement.children].filter((e) => e !== stage)); let opener = null;
    function open(withSound, by) {
      opener = by || null; root.classList.add('film-on'); rest.forEach((e) => { e.inert = true; }); S.s = TOTAL; S.drift = S.dx = S.dy = 0; S.zoom = 1; S.mode = 'back'; size(); if (withSound) hear(true); else sound.set(sound.on);
      if (wall) { S.s = 0; S.open = 1; set('play'); } else back(); wake(); if (by) bPlay.focus({ preventScroll: true });
    }
    function close() { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); root.classList.remove('film-on'); rest.forEach((e) => { e.inert = false; }); hear(false); S.loop = false; bLoop.setAttribute('aria-pressed', 'false'); S.s = TOTAL; S.drift = S.dx = S.dy = 0; S.zoom = 1; set('title'); size(); if (opener) opener.focus({ preventScroll: true }); }
    function toggle() { if (S.mode === 'play') set('pause'); else if (S.mode === 'pause') set('play'); else if (S.mode === 'end') back(); else if (S.mode === 'back') { S.s = 0; S.drift = 0; set('play'); } }
    const bSound = $('film-sound'), bLoop = $('film-loop'), bFull = $('film-full');
    function hear(v) { sound.set(v); bSound.setAttribute('aria-pressed', String(v)); }
    const loop = (v) => { S.loop = v; bLoop.setAttribute('aria-pressed', String(v)); if (v && S.mode === 'end') back(); };
    bPlay.addEventListener('click', toggle); $('film-again').addEventListener('click', () => { back(); bPlay.focus({ preventScroll: true }); }); $('film-close').addEventListener('click', close);
    $('film-share').addEventListener('click', (e) => {
      const b = e.currentTarget, url = 'https://uranograph.com/film/', ok = (t) => { b.textContent = t; setTimeout(() => { b.textContent = 'Share'; }, 1600); };
      if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ title: document.title, url }).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => ok('Copied'), () => ok('Could not copy'));
    });
    $('film-table').addEventListener('click', (e) => { e.preventDefault(); opener = null; close(); const h = $('numbers'); h.tabIndex = -1; h.focus({ preventScroll: true }); h.scrollIntoView(); }); bSound.addEventListener('click', () => hear(!sound.on)); bLoop.addEventListener('click', () => loop(!S.loop));
    if (!stage.requestFullscreen) bFull.hidden = true; bFull.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else stage.requestFullscreen().catch(() => {}); });
    document.addEventListener('fullscreenchange', () => { const v = !!document.fullscreenElement; bFull.setAttribute('aria-pressed', String(v)); size(); });

    // the buttons leave the picture when nobody is using them
    let quiet = 0; function wake() { stage.classList.remove('film--quiet'); clearTimeout(quiet); quiet = setTimeout(() => { if (S.mode === 'play' && !stage.querySelector('button:focus-visible, input:focus-visible')) stage.classList.add('film--quiet'); }, wall ? 1200 : 2800); }
    ['pointermove', 'pointerdown', 'keydown', 'focusin'].forEach((t) => stage.addEventListener(t, wake, { passive: true }));

    let was = null; seek.addEventListener('input', () => { if (was == null) { was = S.mode; } if (S.mode === 'back' || S.mode === 'end' || S.mode === 'play') set('pause'); const v = +seek.value, s = v >= maxM ? T1 + 2.4 : Math.max(LEAD - 0.02, secOf(months[v])); sound.sweep(S.s, s); S.s = s; S.drift = 0; wake(); kick(); });
    seek.addEventListener('change', () => { if (was === 'play' || was === 'back') set('play'); was = null; });
    addEventListener('keydown', (e) => {
      if (S.mode === 'title' || e.ctrlKey || e.metaKey || e.altKey) return; const on = e.target.closest && e.target.closest('button, a, input'), k = e.key;
      if (k === 'Escape') { if (!document.fullscreenElement) close(); } else if ((k === ' ' || k === 'k') && !(on && on !== seek && k === ' ')) { e.preventDefault(); toggle(); }
      else if ((k === 'ArrowLeft' || k === 'ArrowRight') && e.target !== seek) { e.preventDefault(); const v = clamp(+seek.value + (k === 'ArrowLeft' ? -12 : 12), 0, maxM); seek.value = v; seek.dispatchEvent(new Event('input')); seek.dispatchEvent(new Event('change')); }
      else if (k === 'm') hear(!sound.on); else if (k === 'l') loop(!S.loop); else if (k === 'f' && !bFull.hidden) bFull.click(); else return; wake();
    });

    /* ---------- turn the globe by hand; when it is paused, touch a light to see its name ---------- */
    const elTip = $('film-tip'), hold = new Map(); let start = null, spread = 0;
    function tip(u, x, y) {
      if (!u) { elTip.hidden = true; return; } const d = dayAt(S.s), a = fmt(u.on).getUTCFullYear(), state = u.off <= d ? a + ' to ' + fmt(u.off).getUTCFullYear() + ', closed' : runs(u, d) ? 'Running since ' + a : 'Idle, first ran in ' + a;
      elTip.textContent = ''; [['b', u.name + ', ' + u.c], ['span', Math.round(u.mw).toLocaleString('en-US') + ' MW. ' + state]].forEach(([t, s]) => { const e = document.createElement(t); e.textContent = s; elTip.appendChild(e); }); elTip.hidden = false; const w = elTip.offsetWidth; elTip.style.transform = 'translate(' + clamp(x - w / 2, 8, S.w - w - 8).toFixed(0) + 'px,' + (y > 110 ? y - elTip.offsetHeight - 14 : y + 18).toFixed(0) + 'px)';
    }
    function near(x, y, reach) { let best = null, bd = reach; for (const u of units) { if (S.s < u.s0) break; const q = project(u.v); if (q[2] < 0.03) continue; const o = petal(u), d = Math.hypot(q[0] + o[0] - x, q[1] + o[1] - y); if (d < bd) { bd = d; best = u; } } return best; }
    const still2 = () => S.mode === 'pause' || S.mode === 'end' || (S.mode === 'title' && calm.matches), spot = (e) => { const b = stage.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    canvas.addEventListener('pointerdown', (e) => { if (S.mode === 'title' && e.pointerType !== 'mouse') return; hold.set(e.pointerId, spot(e)); try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* already gone */ } start = { p: spot(e), t: performance.now(), quiet: stage.classList.contains('film--quiet') }; if (hold.size === 2) { const [a, b] = [...hold.values()]; spread = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    canvas.addEventListener('pointermove', (e) => {
      const p = spot(e), o = hold.get(e.pointerId); if (!o) { if (still2() && e.pointerType === 'mouse') { const u = near(p[0], p[1], 12); tip(u, p[0], p[1]); } return; }
      if (hold.size === 1) { if (!S.dragging && start && Math.hypot(p[0] - start.p[0], p[1] - start.p[1]) < 5) return; const f = 57 / (S.R * S.K); S.dx -= (p[0] - o[0]) * f * 1.25; S.dy = clamp(S.dy + (p[1] - o[1]) * f, -70, 35); }
      S.dragging = true; S.dragAt = performance.now(); hold.set(e.pointerId, p); tip(null); if (hold.size === 2) { const [a, b] = [...hold.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (spread) S.zoom = clamp((S.zoom * d) / spread, 0.8, 4); spread = d; } kick();
    });
    const up = (e) => { if (!hold.delete(e.pointerId)) return; const moved = S.dragging; if (!hold.size) { S.dragging = false; S.dragAt = performance.now(); } spread = 0; if (moved || e.type !== 'pointerup' || S.mode === 'title') return; const p = spot(e); if (still2()) { const u = near(p[0], p[1], e.pointerType === 'mouse' ? 12 : 26); if (u) tip(u, p[0], p[1]); else if (!elTip.hidden) tip(null); else if (S.mode === 'pause') toggle(); } else if (!(start && start.quiet)) toggle(); };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { if (!hold.size) tip(null); });
    canvas.addEventListener('wheel', (e) => { if (S.mode === 'title') return; e.preventDefault(); S.zoom = clamp(S.zoom * Math.exp(-e.deltaY * 0.0015), 0.8, 4); S.dragAt = performance.now(); kick(); }, { passive: false });

    /* ---------- the title page ---------- */
    const go = document.querySelector('.doc__go'), sheet = go.querySelector('a'); sheet.className = 'film__more'; go.insertAdjacentHTML('afterbegin', '<button class="film__go" type="button"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.500v11l9.500-5.500z"/></svg>Play</button> <button class="film__go film__go--b" type="button">With sound</button> <span class="label">' + TOTAL + ' seconds</span> ');
    const [g1, g2] = go.querySelectorAll('button'); g1.addEventListener('click', () => open(false, g1)); g2.addEventListener('click', () => open(true, g2));
    stage.classList.add('film--ready'); set('title');
    new IntersectionObserver((l) => { S.seen = l[l.length - 1].isIntersecting; if (S.seen) kick(); }).observe(stage); new ResizeObserver(size).observe(stage); if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
    document.addEventListener('visibilitychange', () => { if (document.hidden) sound.hush(); else { S.last = performance.now(); if (S.mode === 'play') awake(true); kick(); } });
    size(); if (wall) { loop(true); open(false, null); }
    // a small handle for checking the film from outside: UFilm.at(second) shows any instant
    window.UFilm = { T1, TOTAL, cam: camAt, moments: M.map((m) => [m.t, +m.s.toFixed(2)]), at(s) { if (S.mode === 'title') open(false, null); S.s = s; S.open = 1; S.drift = 0; set('pause'); S.shone = null; kick(); }, lights(s) { S.s = s; S.open = 1; place(); hud(dayAt(s), 1e9); return units.filter((u) => glow(u, s) > 0.05).map((u) => { const q = project(u.v); return [u.name, q[0], q[1], q[2]]; }); }, get disc() { return [S.cx, S.cy, S.R]; }, get state() { return { mode: S.mode, s: S.s, date: fmt(dayAt(S.s)).toISOString().slice(0, 10), count: S.count }; } };
  }
})();
