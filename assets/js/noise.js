/* noise.js: the moving picture on the card "The process behind the data".
   The points are taken from a path of the Lorenz equations of 1963. Noise is added to each of them until nothing of the shape is left
     x(k) = sqrt(1 - b(k)) x(k-1) + sqrt(b(k)) e
   and on the way back every point arrives at another place of the same shape. A path of this noise that is run backwards is a path of
   the exact reverse process (Anderson, 1982), so the way back is drawn from paths that begin at the new place and are bent to end where
   the point is now. At the end the equations run on, from starts that are nearly the same. */
(function () {
  'use strict';
  var N = 4200, STEPS = 44, LAST = 22, calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SAYS = [[0.9, 2.7, 'The data'], [2.9, 6.5, 'Noise is added, step by step'], [6.9, 11.7, 'The model learns the way back'], [12.1, 15.3, 'The process behind the data'], [15.7, 22.9, 'Possible futures']];
  var FUTURES = ['#fff3d6', '#ffb59c', '#ffd57e', '#9fe3cf', '#a9b6ff', '#f2b6e4'], world = null;
  var soft = function (t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }, span = function (t, a, b) { return soft((t - a) / (b - a)); };
  var dice = function (seed) { var a = seed; return function () { a = a * 48271 % 2147483647; return (a - 1) / 2147483646; }; };

  function lorenz(p, h) {
    var f = function (x, y, z) { return [10 * (y - x), x * (28 - z) - y, x * y - 8 / 3 * z]; }, a = f(p[0], p[1], p[2]), b = f(p[0] + h / 2 * a[0], p[1] + h / 2 * a[1], p[2] + h / 2 * a[2]), c = f(p[0] + h / 2 * b[0], p[1] + h / 2 * b[1], p[2] + h / 2 * b[2]), d = f(p[0] + h * c[0], p[1] + h * c[1], p[2] + h * c[2]);
    return [0, 1, 2].map(function (i) { return p[i] + h / 6 * (a[i] + 2 * b[i] + 2 * c[i] + d[i]); });
  }
  var MID = [0, 0, 23.5], WIDE = [7.9, 9, 9.4], scaled = function (p) { return [(p[0] - MID[0]) / WIDE[0], (p[1] - MID[1]) / WIDE[1], (p[2] - MID[2]) / WIDE[2]]; };

  function make() {
    var u = dice(20270101), bell = function () { return Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(6.2832 * u()); }, i, j, k, p = [1, 1, 20], data = new Float32Array(N * 3), other = new Uint16Array(N), w = {};
    for (i = 0; i < 900; i++) p = lorenz(p, 0.01);
    for (i = 0; i < N; i++) { for (k = 0; k < 3; k++) p = lorenz(p, 0.011 + 0.004 * u()); var q = scaled(p); for (j = 0; j < 3; j++) data[i * 3 + j] = q[j]; other[i] = i; }
    for (i = N - 1; i > 0; i--) { j = Math.floor(u() * (i + 1)); k = other[i]; other[i] = other[j]; other[j] = k; }
    // keep[k]: what is left of the beginning after k steps. The steps are small at first and large at the end
    var b = [0], keep = [1], row = N * 3; for (k = 1; k <= STEPS; k++) { b[k] = 0.0006 + 0.27 * Math.pow(k / STEPS, 2.2); keep[k] = keep[k - 1] * Math.sqrt(1 - b[k]); }
    var walk = function (from) { var out = new Float32Array(row * (STEPS + 1)); for (var n = 0; n < row; n++) { out[n] = from(n); for (var s = 1; s <= STEPS; s++) out[s * row + n] = Math.sqrt(1 - b[s]) * out[(s - 1) * row + n] + Math.sqrt(b[s]) * bell(); } return out; };
    w.away = walk(function (n) { return data[n]; }); w.back = walk(function (n) { return data[other[Math.floor(n / 3)] * 3 + n % 3]; });
    var all = 1 - keep[STEPS] * keep[STEPS]; for (i = 0; i < row; i++) { var miss = w.away[STEPS * row + i] - w.back[STEPS * row + i]; for (k = 1; k <= STEPS; k++) w.back[k * row + i] += miss * (keep[STEPS] / keep[k]) * (1 - keep[k] * keep[k]) / all; }
    w.hue = new Float32Array(N); w.hue2 = new Float32Array(N); var tone = function (n) { return Math.min(1, Math.max(0, 0.5 + 0.27 * (data[n * 3] + data[n * 3 + 1]) / 1.4)); }; for (i = 0; i < N; i++) { w.hue[i] = tone(i); w.hue2[i] = tone(other[i]); }
    // the futures: one start and five others very close to it
    var start = lorenz([p[0], p[1], p[2]], 0.01), h = 0.0125; w.h = h; w.runs = FUTURES.map(function (_, f) { var x = [start[0] + 0.11 * (f - 2.5) * (f ? 1 : 0), start[1], start[2]], out = []; for (var s = 0; s < 780; s++) { out.push(scaled(x)); x = lorenz(x, h); } return out; });
    return w;
  }

  // thirty colours from peach over lilac to sky blue
  var TONES = []; (function () { var list = [[255, 158, 128], [255, 205, 150], [214, 190, 255], [150, 170, 255], [120, 214, 232]]; for (var i = 0; i < 30; i++) { var t = i / 29 * 4, k = Math.min(3, Math.floor(t)), r = t - k; TONES.push('rgb(' + [0, 1, 2].map(function (c) { return Math.round(list[k][c] + (list[k + 1][c] - list[k][c]) * r); }).join(',') + ')'); } })();

  var GLOWS = []; function glows() { TONES.forEach(function (c) { var s = document.createElement('canvas'), x = s.getContext('2d'); s.width = s.height = 32; var g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, c); g.addColorStop(0.35, c.replace('rgb', 'rgba').replace(')', ',.28)')); g.addColorStop(1, c.replace('rgb', 'rgba').replace(')', ',0)')); x.fillStyle = g; x.fillRect(0, 0, 32, 32); GLOWS.push(s); }); }

  function paint(ctx, W, H, t) {
    if (!GLOWS.length) glows();
    var w = world, row = N * 3, i, j, size = Math.min(W / 6.7, H / 5.6), turn = -0.7 + 0.42 * Math.sin(2 * Math.PI * (t - 2) / LAST), ca = Math.cos(turn), sa = Math.sin(turn), ce = Math.cos(0.12), se = Math.sin(0.12);
    var put = function (x, y, z) { var a = x * ca - y * sa, d = x * sa + y * ca, D = 9 + d * ce - z * se, s = 9 * size / D; return [W / 2 + a * s, H * 0.47 - (z * ce + d * se) * s, s]; };
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; var g = ctx.createRadialGradient(W / 2, H * 0.46, 0, W / 2, H * 0.46, Math.max(W, H) * 0.75); g.addColorStop(0, '#2b2b58'); g.addColorStop(1, '#14142a'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // where the points are
    var back = t > 6.8, at = back ? STEPS * (1 - Math.pow(Math.min(1, (t - 6.8) / 4.6), 0.8)) : STEPS * Math.pow(Math.min(1, Math.max(0, (t - 2.6) / 3.5)), 1.1), k = Math.min(STEPS - 1, Math.floor(at)), r = at - k, src = back ? w.back : w.away, shift = back ? span(t, 7, 11) : 0;
    var dim = 1 - 0.66 * Math.max(span(t, 11.9, 13), 1 - span(t, 0, 1.3)), piles = TONES.map(function () { return []; }), dot = Math.max(1.15, W / 330);
    for (i = 0; i < N; i++) { var n = i * 3, A = k * row + n, B = A + row, x = src[A] + (src[B] - src[A]) * r, y = src[A + 1] + (src[B + 1] - src[A + 1]) * r, z = src[A + 2] + (src[B + 2] - src[A + 2]) * r, q = put(x, y, z); piles[Math.round(29 * (w.hue[i] + (w.hue2[i] - w.hue[i]) * shift))].push(q[0], q[1], dot * q[2] / size); }
    ctx.globalCompositeOperation = 'lighter'; for (i = 0; i < 30; i++) { var l = piles[i]; ctx.fillStyle = TONES[i]; ctx.globalAlpha = 0.66 * dim; for (j = 0; j < l.length; j += 3) ctx.fillRect(l[j] - l[j + 2] / 2, l[j + 1] - l[j + 2] / 2, l[j + 2], l[j + 2]); ctx.globalAlpha = 0.3 * dim; for (j = 0; j < l.length; j += 9) ctx.drawImage(GLOWS[i], l[j] - 4 * l[j + 2], l[j + 1] - 4 * l[j + 2], 8 * l[j + 2], 8 * l[j + 2]); }
    // the equations run on
    var show = Math.max(t > 12 ? 1 : 0, 1 - span(t, 0, 1)); if (show > 0.01) {
      var end = t < 12 ? 779 : Math.floor(Math.min(779, (t < 15.2 ? (t - 12) / 3.2 * 270 : 270 + (t - 15.2) / 4.8 * 509))), lineW = Math.max(1.1, W / 300); ctx.lineCap = ctx.lineJoin = 'round';
      w.runs.forEach(function (run, f) {
        var first = f ? 210 : 0, PIECE = 26; if (end <= first) return;
        for (var a = first; a < end; a += PIECE) { var o = Math.min(end, a + PIECE), age = (end - o) / 780; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = show * Math.max(0.1, Math.pow(1 - age, 2.6)) * (f ? 0.95 : 1); ctx.strokeStyle = FUTURES[f]; ctx.lineWidth = lineW * (age < 0.12 ? 1.35 : 1); ctx.beginPath(); for (var m = a, last = null; m <= o; m++) { var p = put(run[m][0], run[m][1], run[m][2]); if (!last) ctx.moveTo(p[0], p[1]); else ctx.quadraticCurveTo(last[0], last[1], (last[0] + p[0]) / 2, (last[1] + p[1]) / 2); last = p; } ctx.lineTo(last[0], last[1]); ctx.stroke(); }
      });
      w.runs.forEach(function (run, f) { if (f && end <= 210) return; var p = put(run[end][0], run[end][1], run[end][2]), R = lineW * 9, s = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], R); s.addColorStop(0, FUTURES[f]); s.addColorStop(1, FUTURES[f] + '00'); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55 * show; ctx.fillStyle = s; ctx.fillRect(p[0] - R, p[1] - R, 2 * R, 2 * R); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = show; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p[0], p[1], lineW * 1.9, 0, 6.2832); ctx.fill(); });
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }

  [].slice.call(document.querySelectorAll('canvas[data-noise]')).forEach(function (cv) {
    var box = cv.parentNode, button = cv.closest('.reel').querySelector('.hold'), words = box.querySelector('.noise-says'), ctx = cv.getContext('2d'), runs = !calm, seen = false, going = false, before = 0, t = 0, said = null;
    var draw = function () {
      var r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!r.width || !w) return; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
      world = world || make(); ctx.setTransform(d, 0, 0, d, 0, 0); paint(ctx, w, h, t); cv.classList.add('ready');
      var s = SAYS.filter(function (x) { return t >= x[0] && t <= x[1]; })[0]; if (s !== said) { said = s; if (s) words.textContent = s[2]; words.classList.toggle('on', !!s); }
    };
    var tick = function (now) { if (!runs || !seen || document.hidden) { going = false; return; } t = (t + Math.min(60, now - before) / 1000) % LAST; before = now; draw(); requestAnimationFrame(tick); };
    var wake = function () { button.classList.toggle('off', !runs); button.setAttribute('aria-label', runs ? 'Pause the animation' : 'Play the animation'); if (runs && seen && !going && !document.hidden) { going = true; before = performance.now(); requestAnimationFrame(tick); } };
    button.addEventListener('click', function () { runs = !runs; wake(); }); document.addEventListener('visibilitychange', wake);
    if (window.IntersectionObserver) new IntersectionObserver(function (all) { seen = all[all.length - 1].intersectionRatio > 0.25; wake(); }, { threshold: [0, 0.25, 0.3] }).observe(cv); else seen = true;
    cv.show = function (at) { runs = false; t = at; draw(); wake(); }; button.hidden = false; wake();
  });
})();
