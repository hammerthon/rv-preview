/* Spinning dotted globe on a <canvas data-globe>. Land dots come from globe-dots.js (window.RV_LAND).
   data-globe="gold"  : the current site's look (gold dots on navy, orbit line). Spins by itself; not interactive.
   data-globe="glass" : the redesign: a glass sphere whose palette follows html[data-skin] ("studio", else Figma) and
                        html[data-theme] (light/dark), live. Drag (mouse, touch, pen) or ArrowLeft/ArrowRight to spin;
                        auto-spin eases back in ~2s after the last touch.
   data-pins="lat,lng[,label];..." pins that ride the globe. A labelled pin shows its label on hover, or on tap.
   RVGlobe.show(canvas, i) turns pin i to the front and opens its label.
   Pauses off screen and in hidden tabs. Reduced motion: no auto-spin, pulse or inertia; dragging still works.
   The tooltip (.rvg-tip > .rvg-card) and focus ring are styled by the small stylesheet injected below (override freely). */
(function () {
  var SPIN = 0.00012, TILT0 = -0.32, TMAX = 25 * Math.PI / 180, VMAX = 0.006, IDLE = 2000, TAU = Math.PI * 2;
  function tipc(bg, ink, line, shadow, blur, r) { return { bg: bg, ink: ink, line: line, shadow: shadow, blur: blur, r: r }; }
  var PAL = {
    gold: { dot: [214, 176, 98], back: 0.0, sphere: ['rgba(40,36,30,.55)', 'rgba(12,15,24,.9)'], rim: 'rgba(214,176,98,.14)', ring: 'rgba(214,176,98,.42)', glow: 'rgba(214,176,98,.10)', pin: [240, 204, 128], legacy: 1 },
    figmaLight: { dot: [34, 42, 98], back: 0.16, sphere: ['rgba(255,255,255,.75)', 'rgba(198,207,240,.35)'], rim: 'rgba(255,255,255,.9)', ring: 'rgba(157,172,227,.65)', glow: 'rgba(157,172,227,.22)',
      pin: [120, 96, 220], halo: [142, 120, 236], eye: [255, 255, 255], focus: '#222A62',
      tip: tipc('rgba(255,255,255,.88)', '#222A62', 'rgba(255,255,255,.95)', '0 12px 26px -14px rgba(34,42,98,.6)', 'blur(10px) saturate(1.3)', '999px') },
    figmaDark: { dot: [157, 172, 227], dot2: [185, 167, 245], back: 0.13, sphere: ['#151C3A', '#0B1124'], rim: 'rgba(157,172,227,.30)', ring: 'rgba(157,172,227,.32)', glow: 'rgba(157,172,227,.15)',
      pin: [196, 182, 250], halo: [157, 172, 227], eye: [255, 255, 255], focus: '#B9A7F5', mapA: 0.3,
      tip: tipc('rgba(19,26,54,.88)', '#E8EAFA', 'rgba(157,172,227,.28)', '0 14px 30px -14px rgba(0,0,0,.85)', 'blur(10px) saturate(1.3)', '999px') },
    studioLight: { dot: [20, 18, 21], alpha: 0.44, back: 0.05, sphere: ['#FFFFFF', '#ECE9E4'], rim: 'rgba(20,18,21,.10)', ring: 'rgba(20,18,21,.13)', glow: 'rgba(91,53,97,.05)',
      pin: [91, 53, 97], halo: [91, 53, 97], eye: [255, 255, 255], focus: '#5B3561', mapA: 0.2,
      tip: tipc('#FFFFFF', '#141215', 'rgba(20,18,21,.14)', '0 18px 40px -22px rgba(20,18,21,.4)', 'none', '2px') },
    studioDark: { dot: [214, 209, 203], alpha: 0.5, back: 0.06, sphere: ['#1C1B1E', '#0B0A0C'], rim: 'rgba(241,238,233,.10)', ring: 'rgba(241,238,233,.12)', glow: 'rgba(201,175,207,.06)',
      pin: [201, 175, 207], halo: [201, 175, 207], eye: [255, 255, 255], focus: '#C9AFCF', mapA: 0.24,
      tip: tipc('#1A191C', '#F1EEE9', 'rgba(241,238,233,.16)', '0 14px 30px -14px rgba(0,0,0,.9)', 'none', '2px') }
  };
  var pts = null, uid = 0, subs = [];
  function palette(name) {   // "gold" (and anything unknown) keeps the current site's look; "glass" follows skin + theme
    if (name !== 'glass') return PAL.gold;
    var h = document.documentElement, dark = h.getAttribute('data-theme') === 'dark';
    return PAL[(h.getAttribute('data-skin') === 'studio' ? 'studio' : 'figma') + (dark ? 'Dark' : 'Light')];
  }
  function watch(fn) {       // one observer for every canvas: repaint when <html data-theme|data-skin> changes
    subs.push(fn);
    if (subs.length === 1 && 'MutationObserver' in window) new MutationObserver(function () { for (var i = 0; i < subs.length; i++) subs[i](); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-skin'] });
  }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a < 0 ? 0 : a).toFixed(3) + ')'; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function css() {
    if (document.getElementById('rvg-css')) return;
    var s = document.createElement('style'); s.id = 'rvg-css';
    s.textContent = 'canvas[data-globe="glass"]{touch-action:pan-y;cursor:grab;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}' +
      'canvas[data-globe="glass"].rvg-grabbing{cursor:grabbing}' +
      'canvas[data-globe="glass"]:focus:not(:focus-visible){outline:none}' +
      'canvas[data-globe="glass"]:focus-visible{outline:2px solid var(--rvg-ring,#9DACE3);outline-offset:4px;border-radius:50%}' +
      '.rvg-tip{position:absolute;left:0;top:0;z-index:5;pointer-events:none;will-change:transform}' +
      '.rvg-card{display:inline-flex;align-items:center;gap:7px;padding:7px 12px 7px 10px;border-radius:var(--rvg-r);background:var(--rvg-bg);color:var(--rvg-ink);' +
      'border:1px solid var(--rvg-line);box-shadow:var(--rvg-shadow);-webkit-backdrop-filter:var(--rvg-blur);backdrop-filter:var(--rvg-blur);' +
      'font-family:inherit;font-size:12px;font-weight:600;line-height:1.2;letter-spacing:.005em;white-space:nowrap;' +
      'opacity:0;transform:translateY(4px) scale(.96);transform-origin:50% 100%;transition:opacity .16s ease,transform .22s cubic-bezier(.2,.8,.2,1)}' +
      '.rvg-tip.below .rvg-card{transform-origin:50% 0;transform:translateY(-4px) scale(.96)}' +
      '.rvg-tip.on .rvg-card{opacity:1;transform:none}' +
      '.rvg-card i{flex:none;width:7px;height:7px;border-radius:50%;background:var(--rvg-dot);box-shadow:0 0 0 3px var(--rvg-dot-soft)}' +
      '.rvg-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
      '@media (prefers-reduced-motion:reduce){.rvg-card,.rvg-tip.below .rvg-card{transform:none;transition:opacity .12s linear}}';
    (document.head || document.documentElement).appendChild(s);
  }
  function land() {
    if (pts) return pts;
    var bin = atob(window.RV_LAND || ''), n = bin.length / 4, out = new Float32Array(n * 3), dv = new DataView(new ArrayBuffer(4));
    for (var i = 0; i < n; i++) {
      for (var k = 0; k < 4; k++) dv.setUint8(k, bin.charCodeAt(i * 4 + k));
      var la = dv.getInt16(0, true) / 100 * Math.PI / 180, lo = dv.getInt16(2, true) / 100 * Math.PI / 180;
      out[i * 3] = Math.cos(la) * Math.sin(lo); out[i * 3 + 1] = Math.sin(la); out[i * 3 + 2] = Math.cos(la) * Math.cos(lo);
    }
    return (pts = out);
  }
  function parsePins(s) {    // "lat,lng" or "lat,lng,label" (the label may itself contain commas), separated by ";"
    return (s || '').split(';').map(function (part) {
      var a = part.split(','), la = parseFloat(a[0]) * Math.PI / 180, lo = parseFloat(a[1]) * Math.PI / 180;
      if (!isFinite(la) || !isFinite(lo)) return null;
      return { v: [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)], lat: la, lng: lo, label: a.slice(2).join(',').trim(), x: 0, y: 0, z: -1 };
    }).filter(Boolean);
  }
  function mount(cv) {
    if (cv.__globe) return; cv.__globe = 1;
    var live = cv.dataset.globe === 'glass';
    var ctx = cv.getContext('2d'), P = land(), n = P.length / 3, th = PAL.gold, seen = null, pins = parsePins(cv.dataset.pins);
    var mq = matchMedia('(prefers-reduced-motion: reduce)'), still = mq.matches;
    var rot = -1.2, tilt = TILT0, vel = 0, auto = 1, idleAt = -1e9, aim = null, aimTilt = 0;
    var onScreen = true, raf = 0, last = 0, W = 0, H = 0, dpr = 1, R = 1, base = 1.1;
    var drag = null, ptr = null, hover = -1, pinned = -1, par = cv.parentNode, tip = null, tipTxt = null, tipFor = -1, tipTh = null;
    function size() {
      var r = cv.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(1, Math.round(r.width * dpr)); H = Math.max(1, Math.round(r.height * dpr)); cv.width = W; cv.height = H;
    }
    function draw(t) {
      th = palette(cv.dataset.globe);
      if (th !== seen) { seen = th; if (live && th.focus) cv.style.setProperty('--rvg-ring', th.focus); }
      R = Math.min(W, H) * 0.42;
      var cx = W / 2, cy = H / 2, ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(rot), sr = Math.sin(rot), p, q;
      ctx.clearRect(0, 0, W, H);
      var g = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, Math.min(W, H) / 2); g.addColorStop(0, th.glow); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      var sp = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.05, cx, cy, R);   // the sphere itself
      sp.addColorStop(0, th.sphere[0]); sp.addColorStop(1, th.sphere[1]);
      ctx.fillStyle = sp; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      if (th.rim) { ctx.strokeStyle = th.rim; ctx.lineWidth = Math.max(1, dpr * 1.2); ctx.stroke(); }
      base = Math.max(1.1, R / 118);
      for (p = 0; p < pins.length; p++) {                         // where each pin sits this frame (z > 0 faces us)
        q = pins[p]; var px = q.v[0] * cr + q.v[2] * sr, pz = -q.v[0] * sr + q.v[2] * cr;
        q.x = cx + px * R; q.y = cy - (q.v[1] * ct - pz * st) * R; q.z = q.v[1] * st + pz * ct;
      }
      if (!th.legacy) for (p = 0; p < pins.length; p++) pinBack(pins[p]);   // far-side pins, dim, behind the land
      var d = th.dot, d2 = th.dot2, am = th.alpha || 1;
      for (var i = 0; i < n; i++) {
        var x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
        var x1 = x * cr + z * sr, z1 = -x * sr + z * cr;           // spin about the axis
        var y2 = y * ct - z1 * st, z2 = y * st + z1 * ct;          // tilt toward the viewer
        if (z2 < 0 && !th.back) continue;
        var a = z2 >= 0 ? (0.28 + 0.72 * z2) * am : th.back * (1 + z2);
        if (a <= 0.01) continue;
        if (d2) { var k = z2 >= 0 ? 1 - z2 : 1; ctx.fillStyle = 'rgba(' + (d[0] + (d2[0] - d[0]) * k | 0) + ',' + (d[1] + (d2[1] - d[1]) * k | 0) + ',' + (d[2] + (d2[2] - d[2]) * k | 0) + ',' + a.toFixed(3) + ')'; }
        else ctx.fillStyle = 'rgba(' + d[0] + ',' + d[1] + ',' + d[2] + ',' + a.toFixed(3) + ')';
        var s = base * (z2 >= 0 ? 0.65 + 0.45 * z2 : 0.55);
        ctx.fillRect(cx + x1 * R - s / 2, cy - y2 * R - s / 2, s, s);
      }
      if (live) { hover = ptr && !drag ? hit(ptr.x, ptr.y) : -1; if (pinned >= 0 && !(pins[pinned].z > 0.12) && aim === null) pinned = -1; }
      var on = pinned >= 0 ? pinned : hover;
      for (p = 0; p < pins.length; p++) {
        q = pins[p];
        if (!th.legacy) { pinFront(q, p, t, p === on); continue; }
        if (q.z < 0.05) continue;
        var X = q.x, Y = q.y, c = th.pin;
        ctx.fillStyle = 'rgba(' + c + ',.22)'; ctx.beginPath(); ctx.arc(X, Y, base * 4.2, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(' + c + ',1)'; ctx.beginPath(); ctx.arc(X, Y, base * 1.7, 0, 7); ctx.fill();
      }
      ctx.strokeStyle = th.ring; ctx.lineWidth = Math.max(1, dpr);
      ctx.beginPath(); ctx.ellipse(cx, cy, R * 1.16, R * 0.36, -0.42, 0, Math.PI * 2); ctx.stroke();
      if (live) { if (on >= 0 && pins[on].z > 0.12) showTip(on); else hideTip(); }
    }
    function pinBack(q) {                                          // seen through the glass: small and dim, never hoverable
      var f = 1 - smooth(-0.05, 0.2, q.z); if (f <= 0.01) return;
      ctx.fillStyle = rgba(th.pin, 0.3 * f); ctx.beginPath(); ctx.arc(q.x, q.y, base * 1.5, 0, 7); ctx.fill();
    }
    function pinFront(q, i, t, hot) {                              // soft glow, a pulse ring, a bright core with a white eye
      var f = smooth(-0.05, 0.2, q.z); if (f <= 0.01) return;
      var X = q.x, Y = q.y, c = th.pin, h = th.halo, e = th.eye, k = hot ? 1.2 : 1, gr = base * 10;
      var g = ctx.createRadialGradient(X, Y, 0, X, Y, gr); g.addColorStop(0, rgba(h, 0.6 * f)); g.addColorStop(0.35, rgba(h, 0.24 * f)); g.addColorStop(1, rgba(h, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y, gr, 0, 7); ctx.fill();
      if (!still) {
        var u = (t / 2400 + i * 0.37) % 1, eu = 1 - (1 - u) * (1 - u) * (1 - u);
        ctx.strokeStyle = rgba(h, (1 - u) * (1 - u) * 0.75 * f); ctx.lineWidth = Math.max(1, dpr * 1.1);
        ctx.beginPath(); ctx.arc(X, Y, base * (2.4 + 6.4 * eu), 0, 7); ctx.stroke();
      }
      ctx.fillStyle = rgba(c, f); ctx.beginPath(); ctx.arc(X, Y, base * 2.3 * k, 0, 7); ctx.fill();
      ctx.strokeStyle = rgba(e, 0.7 * f); ctx.lineWidth = Math.max(1, dpr * 0.9); ctx.stroke();
      ctx.fillStyle = rgba(e, f); ctx.beginPath(); ctx.arc(X, Y, base * 0.85 * k, 0, 7); ctx.fill();
    }
    function hit(x, y) {                                           // nearest labelled front-side pin under (x, y), canvas px
      var best = -1, bd = Math.max(base * 5, 14 * dpr);
      for (var p = 0; p < pins.length; p++) {
        var q = pins[p]; if (!q.label || !(q.z > 0.12)) continue;
        var dd = Math.sqrt((q.x - x) * (q.x - x) + (q.y - y) * (q.y - y)); if (dd < bd) { bd = dd; best = p; }
      }
      return best;
    }
    function showTip(i) {
      if (!tip) {
        tip = document.createElement('div'); tip.className = 'rvg-tip'; tip.setAttribute('aria-hidden', 'true');
        var card = document.createElement('span'); card.className = 'rvg-card'; card.appendChild(document.createElement('i'));
        tipTxt = card.appendChild(document.createElement('span')); tip.appendChild(card); par.appendChild(tip);
      }
      if (tipTh !== th && th.tip) {
        tipTh = th; var s = tip.style, T = th.tip;
        s.setProperty('--rvg-bg', T.bg); s.setProperty('--rvg-ink', T.ink); s.setProperty('--rvg-line', T.line); s.setProperty('--rvg-shadow', T.shadow);
        s.setProperty('--rvg-blur', T.blur); s.setProperty('--rvg-r', T.r); s.setProperty('--rvg-dot', rgba(th.pin, 1)); s.setProperty('--rvg-dot-soft', rgba(th.halo, 0.25));
      }
      if (tipFor !== i) { tipTxt.textContent = pins[i].label; tipFor = i; }
      var q = pins[i], pr = par.getBoundingClientRect(), r = cv.getBoundingClientRect();
      var x = r.left - pr.left - par.clientLeft + q.x * r.width / W, y = r.top - pr.top - par.clientTop + q.y * r.height / H;
      var w = tip.offsetWidth, hh = tip.offsetHeight, gap = base * 2.6 * r.width / W + 9, below = y - gap - hh < 0;
      var left = Math.max(0, Math.min(x - w / 2, par.clientWidth - w)), top = below ? y + gap : y - gap - hh;
      if (below !== tip.classList.contains('below')) tip.classList.toggle('below', below);
      tip.style.transform = 'translate3d(' + left.toFixed(1) + 'px,' + top.toFixed(1) + 'px,0)';
      if (!tip.classList.contains('on')) tip.classList.add('on');   // offsetWidth above already flushed the hidden state, so it fades in
    }
    function hideTip() { if (tip && tipFor !== -1) { tip.classList.remove('on'); tipFor = -1; } }
    function step(dt) {
      if (!live) { rot += dt * SPIN; return; }                     // gold: the steady spin it always had
      if (drag) return;
      var now = performance.now();
      if (aim !== null) {                                          // RVGlobe.show(): ease a pin to the front
        var e = 1 - Math.exp(-dt / 260); rot += (aim - rot) * e; tilt += (aimTilt - tilt) * e; idleAt = now;
        if (Math.abs(aim - rot) < 1e-3) aim = null;
        return;
      }
      if (vel) { rot += vel * dt; vel *= Math.exp(-dt / 650); if (Math.abs(vel) < 2e-6) vel = 0; }   // inertia after a fling
      if (still) return;
      if (now - idleAt > IDLE) auto = Math.min(1, auto + dt / 1400);
      var k = auto * auto * (3 - 2 * auto);                        // auto-spin and the default tilt ease back in
      rot += dt * SPIN * k; tilt += (TILT0 - tilt) * (1 - Math.exp(-dt / 1800)) * k;
    }
    function tick(t) {
      raf = 0; if (!onScreen || document.hidden) { last = 0; return; }
      var dt = last ? Math.min(64, t - last) : 16; last = t;
      step(dt); draw(t);
      if (!still) raf = requestAnimationFrame(tick); else last = 0;
    }
    function go() { if (!raf && onScreen && !document.hidden) raf = requestAnimationFrame(tick); }
    size(); draw(performance.now());
    addEventListener('resize', function () { size(); draw(performance.now()); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { onScreen = es[es.length - 1].isIntersecting; if (onScreen) go(); }).observe(cv);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) go(); });
    if (mq.addEventListener) mq.addEventListener('change', function () { still = mq.matches; vel = 0; go(); });
    go();
    if (!live) return;

    /* ---- the redesign globe: interaction ---- */
    css(); watch(go);
    if (getComputedStyle(par).position === 'static') par.style.position = 'relative';
    if (!cv.hasAttribute('tabindex')) cv.tabIndex = 0;
    var hint = document.createElement('span'), labels = pins.filter(function (q) { return q.label; }).map(function (q) { return q.label; });
    hint.className = 'rvg-sr'; hint.id = 'rvg-hint-' + (++uid);
    hint.textContent = 'Drag, or use the left and right arrow keys, to spin the globe.' + (labels.length ? ' Pins: ' + labels.join(', ') + '.' : '');
    par.appendChild(hint); cv.setAttribute('aria-describedby', ((cv.getAttribute('aria-describedby') || '') + ' ' + hint.id).trim());
    function loc(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / (r.width || 1), y: (e.clientY - r.top) * H / (r.height || 1) }; }
    function pause() { auto = 0; idleAt = performance.now(); }
    cv.addEventListener('pointerdown', function (e) {
      if (e.button > 0 || drag) return;
      drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), moved: false, touch: e.pointerType !== 'mouse' };
      vel = 0; aim = null;
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* not capturable */ }
      go();
    });
    cv.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) { if (!drag && e.pointerType !== 'touch') { ptr = loc(e); go(); } return; }
      var x = e.clientX, y = e.clientY;
      if (!drag.moved) {
        if (Math.abs(x - drag.x0) + Math.abs(y - drag.y0) < (drag.touch ? 8 : 4)) return;
        drag.moved = true; drag.x = x; drag.y = y; pinned = -1; ptr = null; cv.classList.add('rvg-grabbing');
      }
      var rc = Math.max(40, R * cv.getBoundingClientRect().width / W), now = performance.now(), da = (x - drag.x) / rc;
      rot += da; tilt = clamp(tilt + (y - drag.y) / rc * 0.5, -TMAX, TMAX); pause();
      vel = vel * 0.4 + da / Math.max(8, now - drag.t) * 0.6; drag.x = x; drag.y = y; drag.t = now;
      go();
    });
    function end(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag; drag = null; cv.classList.remove('rvg-grabbing'); idleAt = performance.now();
      if (e.type === 'pointercancel') { vel = 0; go(); return; }   // the browser took over (a vertical page scroll)
      if (d.moved) { vel = still || idleAt - d.t > 80 ? 0 : clamp(vel, -VMAX, VMAX); auto = 0; go(); return; }
      if (d.touch) { var p = loc(e), h = hit(p.x, p.y); pinned = h === pinned ? -1 : h; if (h >= 0) pause(); }   // tap a pin: show / hide
      go();
    }
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') { ptr = null; go(); } });
    document.addEventListener('pointerdown', function (e) { if (pinned >= 0 && e.target !== cv) { pinned = -1; go(); } }, true);
    cv.addEventListener('keydown', function (e) {
      var s = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (e.key === 'Escape' && pinned >= 0) { pinned = -1; go(); return; }
      if (!s || e.altKey || e.metaKey || e.ctrlKey) return;
      e.preventDefault(); pause(); aim = null;
      if (still) rot += s * 0.26; else vel = clamp(vel + s * 0.0008, -VMAX, VMAX);
      go();
    });
    cv.__rvgShow = function (i) {
      var q = pins[i]; if (!q) return false;
      var goal = -q.lng; goal += Math.round((rot - goal) / TAU) * TAU;
      vel = 0; pause(); pinned = q.label ? i : -1; aimTilt = clamp(q.lat, -TMAX, TMAX);
      if (still) { rot = goal; tilt = aimTilt; aim = null; } else aim = goal;
      go(); return true;
    };
  }
  /* flat dotted world map with arcs between hubs: <canvas data-map="gold|glass" data-hubs="lat,lng;...">, same palettes */
  function mountMap(cv) {
    if (cv.__map) return; cv.__map = 1;
    var ctx = cv.getContext('2d'), P = land(), n = P.length / 3, th = PAL.gold;
    var hubs = (cv.dataset.hubs || '').split(';').filter(Boolean).map(function (s) { return s.split(',').map(Number); });
    var still = matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now(), on = true, raf = 0, W = 0, H = 0, dpr = 1;
    if (cv.dataset.map === 'glass') cv.style.filter = 'none';   // the palette is native now; cancels the old Studio hue-rotate tint
    function size() { var r = cv.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = cv.width = Math.max(1, Math.round(r.width * dpr)); H = cv.height = Math.max(1, Math.round(r.height * dpr)); }
    function xy(la, lo) { return [(lo + 180) / 360 * W, (78 - la) / 136 * H]; }
    function draw(t) {
      th = palette(cv.dataset.map);
      ctx.clearRect(0, 0, W, H);
      var d = th.dot, s = Math.max(1.2, W / 420), da = ',' + (th.mapA || 0.34) + ')';
      for (var i = 0; i < n; i++) {
        var la = Math.asin(P[i * 3 + 1]) * 180 / Math.PI, lo = Math.atan2(P[i * 3], P[i * 3 + 2]) * 180 / Math.PI, q = xy(la, lo);
        ctx.fillStyle = 'rgba(' + d + da; ctx.fillRect(q[0] - s / 2, q[1] - s / 2, s, s);
      }
      var c = th.pin, ph = still ? 1 : ((t - t0) / 2600) % 1;
      for (var h = 0; h < hubs.length; h++) {
        var a = xy(hubs[h][0], hubs[h][1]);
        for (var k = h + 1; k < hubs.length; k++) {
          var b = xy(hubs[k][0], hubs[k][1]), mx = (a[0] + b[0]) / 2, my = Math.min(a[1], b[1]) - Math.abs(a[0] - b[0]) * 0.22;
          ctx.strokeStyle = 'rgba(' + c + ',.38)'; ctx.lineWidth = Math.max(1, dpr); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(mx, my, b[0], b[1]); ctx.stroke();
          var u = (ph + h * 0.17 + k * 0.11) % 1, x = (1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * mx + u * u * b[0], y = (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * my + u * u * b[1];
          ctx.fillStyle = 'rgba(' + c + ',.95)'; ctx.beginPath(); ctx.arc(x, y, s * 1.3, 0, 7); ctx.fill();
        }
        ctx.fillStyle = 'rgba(' + c + ',.25)'; ctx.beginPath(); ctx.arc(a[0], a[1], s * 4, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(' + c + ',1)'; ctx.beginPath(); ctx.arc(a[0], a[1], s * 1.8, 0, 7); ctx.fill();
      }
    }
    function tick(t) { raf = 0; if (!on) return; draw(t); if (!still) raf = requestAnimationFrame(tick); }
    function go() { if (!raf && on) raf = requestAnimationFrame(tick); }
    size(); draw(performance.now());
    addEventListener('resize', function () { size(); draw(performance.now()); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { on = es[es.length - 1].isIntersecting; if (on) go(); }).observe(cv);
    if (cv.dataset.map === 'glass') watch(function () { draw(performance.now()); });
    go();
  }
  function all() { Array.prototype.forEach.call(document.querySelectorAll('canvas[data-globe]'), mount); Array.prototype.forEach.call(document.querySelectorAll('canvas[data-map]'), mountMap); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all); else all();
  window.RVGlobe = { mount: mount, show: function (cv, i) { return !!(cv && cv.__rvgShow && cv.__rvgShow(i)); } };
})();
