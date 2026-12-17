/* canvas.js: shared pieces for the figures that move. A sharp canvas that follows its box,
   a small 3D view, colours that blend, and a play button that respects "reduce motion". */
(function () {
  'use strict';
  var P = window.PNP, FACE = 'Archivo, system-ui, sans-serif', calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var K = { calm: calm };

  K.font = function (px, weight) { return (weight || 400) + ' ' + px + 'px ' + FACE; };
  K.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  K.ease = function (t) { t = K.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  K.later = function (f, ms) { var t = 0; return function () { clearTimeout(t); t = setTimeout(f, ms || 70); }; };

  /* Colours: mix two, or walk along a list of them. Both give [r, g, b]; css() writes one out. */
  K.css = function (c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (a === undefined ? 1 : a) + ')'; };
  K.mix = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  K.ramp = function (list) { var c = list.map(P.rgb), n = c.length - 1; return function (t) { t = K.clamp(t, 0, 1) * n; var i = Math.min(n - 1, Math.floor(t)); return K.mix(c[i], c[i + 1], t - i); }; };

  /* board(canvas, draw): keeps the canvas sharp at any size. draw(ctx, W, H) is called with a clean sheet. */
  K.board = function (cv, draw) {
    var ctx = cv.getContext('2d'), b = { ctx: ctx, W: 0, H: 0, canvas: cv }, wait = 0;
    b.draw = function () { if (!b.W) return; ctx.save(); ctx.clearRect(0, 0, b.W, b.H); ctx.lineCap = ctx.lineJoin = 'round'; draw(ctx, b.W, b.H); ctx.restore(); };
    b.soon = function () { if (!wait) wait = requestAnimationFrame(function () { wait = 0; b.draw(); }); };
    b.size = function () { var r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); if (!r.width || (Math.abs(r.width - b.W) < 1 && Math.abs(r.height - b.H) < 1)) return; b.W = r.width; b.H = r.height; cv.width = Math.round(b.W * d); cv.height = Math.round(b.H * d); ctx.setTransform(d, 0, 0, d, 0, 0); b.draw(); };
    if (window.ResizeObserver) new ResizeObserver(b.size).observe(cv); else window.addEventListener('resize', b.size);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { b.draw(); });
    return b;
  };
  K.at = function (cv, ev) { var r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };

  K.text = function (ctx, s, x, y, o) { o = o || {}; ctx.font = K.font(o.size || 13, o.weight); ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'alphabetic'; ctx.fillStyle = o.color || P.C.ink2; ctx.fillText(s, x, y); };
  K.round = function (ctx, x, y, w, h, r) { ctx.beginPath(); r = Math.max(0, Math.min(r, w / 2, h / 2)); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
  K.dot = function (ctx, x, y, r, fill, ring, w) { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (ring) { ctx.lineWidth = w || 1.5; ctx.strokeStyle = ring; ctx.stroke(); } };
  K.head = function (ctx, x, y, angle, size, fill) { ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-size, -size * 0.55); ctx.lineTo(-size, size * 0.55); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.restore(); };

  /* A camera that looks at a box from -1 to 1 on the floor. see(x, y, z) gives [X, Y, depth]; z is up. */
  K.camera = function (o) { return Object.assign({ az: -0.6, el: 0.5, zoom: 1, mid: 0, dx: 0, dy: 0 }, o || {}); };
  K.view = function (cam, W, H) {
    var ca = Math.cos(cam.az), sa = Math.sin(cam.az), ce = Math.cos(cam.el), se = Math.sin(cam.el), far = 5.2, k = Math.min(W / 3.0, H / 2.5) * cam.zoom * far;
    return function (x, y, z) { var u = x * ca - y * sa, v = x * sa + y * ca, w = (z || 0) - cam.mid, Y = w * ce + v * se, D = far + v * ce - w * se; return [W / 2 + cam.dx * W + k * u / D, H / 2 + cam.dy * H - k * Y / D, D]; };
  };
  /* Dragging turns the camera. On a phone only sideways, so the page can still scroll. */
  K.turn = function (cv, cam, redraw) {
    var from = null; cv.style.touchAction = 'pan-y'; cv.style.cursor = 'grab';
    cv.addEventListener('pointerdown', function (e) { from = [e.clientX, e.clientY, cam.az, cam.el]; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; cam.touched = performance.now(); });
    cv.addEventListener('pointermove', function (e) { if (!from) return; cam.az = from[2] - (e.clientX - from[0]) * 0.008; if (e.pointerType === 'mouse') cam.el = K.clamp(from[3] + (e.clientY - from[1]) * 0.006, 0.08, 1.45); cam.touched = performance.now(); redraw(); });
    ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { from = null; cv.style.cursor = 'grab'; }); });
  };
  /* Four-cornered pieces of a surface, drawn from the back to the front. paint(i) gives the fill. */
  K.mesh = function (ctx, pts, nx, ny, paint, line) {
    var list = []; for (var j = 0; j < ny - 1; j++) for (var i = 0; i < nx - 1; i++) { var a = j * nx + i, q = [a, a + 1, a + nx + 1, a + nx]; list.push([pts[q[0]][2] + pts[q[1]][2] + pts[q[2]][2] + pts[q[3]][2], q]); }
    list.sort(function (a, b) { return b[0] - a[0]; });
    list.forEach(function (l) { var q = l[1], c = paint(q); if (!c) return; ctx.beginPath(); q.forEach(function (k, n) { ctx[n ? 'lineTo' : 'moveTo'](pts[k][0], pts[k][1]); }); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = line ? 0.8 : 0.6; ctx.strokeStyle = line || c; ctx.stroke(); });
  };

  /* player(node, button, step, words): step(seconds) runs on every frame while the figure is on screen and playing. */
  K.player = function (node, button, step, o) {
    o = o || {}; var on = !calm && o.auto !== false, seen = false, going = false, before = 0, me = {}, words = o.words || ['Play', 'Pause'];
    function tick(t) { if (!seen || !on) { going = false; return; } step(K.clamp(t - before, 0, 60) / 1000); before = t; requestAnimationFrame(tick); }
    function wake() { if (button) { button.textContent = on ? words[1] : words[0]; button.setAttribute('aria-pressed', on ? 'true' : 'false'); } if (on && seen && !going) { going = true; before = performance.now(); requestAnimationFrame(tick); } }
    me.set = function (v) { on = v; wake(); }; me.on = function () { return on; };
    if (button) button.addEventListener('click', function () { if (o.click && o.click(on) === false) return; me.set(!on); });
    if (window.IntersectionObserver) new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; wake(); }).observe(node); else { seen = true; wake(); }
    wake(); return me;
  };

  /* Solves A x = b for a symmetric positive matrix kept row by row. A is overwritten. */
  K.solve = function (A, b, n) {
    var i, j, k, s, x = Float64Array.from(b);
    for (i = 0; i < n; i++) for (j = 0; j <= i; j++) { s = A[i * n + j]; for (k = 0; k < j; k++) s -= A[i * n + k] * A[j * n + k]; if (i === j) A[i * n + i] = Math.sqrt(Math.max(s, 1e-300)); else A[i * n + j] = s / A[j * n + j]; }
    for (i = 0; i < n; i++) { s = x[i]; for (k = 0; k < i; k++) s -= A[i * n + k] * x[k]; x[i] = s / A[i * n + i]; }
    for (i = n - 1; i >= 0; i--) { s = x[i]; for (k = i + 1; k < n; k++) s -= A[k * n + i] * x[k]; x[i] = s / A[i * n + i]; }
    return x;
  };
  window.PNP_K = K;
})();
