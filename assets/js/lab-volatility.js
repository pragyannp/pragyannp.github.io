/* lab-volatility.js: GJR-GARCH(1,1) with Student-t shocks, scaled to a chosen average volatility.
   s2[t] = w + (a + g*[r<0]) r[t-1]^2 + b s2[t-1], persistence P = a + b + g/2 */
(function () {
  'use strict';
  var root = document.querySelector('[data-live="volatility"]');
  if (!root) return;
  var P = window.PNP, BLUE = PNP.C.blueMark, INK = PNP.C.ink, RED = PNP.C.redMark, seed = 5, $ = function (i) { return document.getElementById(i); };
  var two = function (v) { return v.toFixed(2); }, a = P.slider('vo-a', two, draw), b = P.slider('vo-b', two, draw), g = P.slider('vo-g', two, draw), vol = P.slider('vo-v', function (v) { return v + '%'; }, draw), nu = P.slider('vo-n', String, draw);
  $('vo-go').addEventListener('click', function () { seed = (seed * 48271) % 2147483647; draw(); });

  function shock(u, n) { var c = 0; for (var i = 0; i < n; i++) { var z = u.normal(); c += z * z; } return u.normal() * Math.sqrt((n - 2) / c); } // unit variance
  function simulate(p, N, u) {
    var P0 = p.a + p.b + p.g / 2, V = p.vol * p.vol / 252, w = V * (1 - P0), s2 = V, R = [], S = [];
    for (var t = 0; t < N; t++) { var r = Math.sqrt(s2) * shock(u, p.nu); S.push(Math.sqrt(s2)); R.push(r); s2 = w + (p.a + (r < 0 ? p.g : 0)) * r * r + p.b * s2; }
    return { R: R, S: S, next: s2, V: V, P: P0 };
  }
  function acf(x, K) { var n = x.length, m = x.reduce(function (s, v) { return s + v; }, 0) / n, d = 0, out = []; x = x.map(function (v) { d += (v - m) * (v - m); return v - m; }); for (var k = 1; k <= K; k++) { var s = 0; for (var i = k; i < n; i++) s += x[i] * x[i - k]; out.push(s / d); } return out; }
  function tQuantile(p, n) { // upper quantile of a unit-variance Student t, by integrating its density
    var k = Math.exp(lg((n + 1) / 2) - lg(n / 2)) / Math.sqrt(Math.PI * (n - 2)), acc = 0.5, x = 0, h = 0.002; while (acc < p && x < 60) { var m = x + h / 2; acc += h * k * Math.pow(1 + m * m / (n - 2), -(n + 1) / 2); x += h; } return x;
  }
  function lg(x) { var c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5], y = x, t = x + 5.5, q = 1.000000000190015; t -= (x + 0.5) * Math.log(t); for (var j = 0; j < 6; j++) q += c[j] / ++y; return -t + Math.log(2.5066282746310005 * q / x); }
  window.VolLab = { simulate: simulate, acf: acf, tQuantile: tQuantile };

  function draw() {
    var p = { a: a(), b: b(), g: g(), vol: vol(), nu: nu() }, over = p.a + p.b + p.g / 2 > 0.995; if (over) p.b = 0.995 - p.a - p.g / 2; $('vo-flag').hidden = !over;
    var u = P.rng(seed), N = 756, s = simulate(p, N, u), long = simulate(p, 12000, P.rng(99)), i;
    var top = Math.max(4 * p.vol / 16, Math.max.apply(null, s.R.map(Math.abs)) * 1.05), box = $('vo-ret'), f = P.frame(box, { h: 300, x: [0, 3], y: [-top, top], xTicks: [0, 1, 2, 3], xFmt: function (v) { return 'year ' + v; }, yFmt: function (v) { return v + '%'; }, label: 'Daily returns with the expected range' });
    var bars = ''; s.R.forEach(function (r, t) { bars += 'M' + f.sx(t / 252).toFixed(1) + ' ' + f.sy(0).toFixed(1) + 'V' + f.sy(r).toFixed(1); });
    P.el('path', { d: bars, stroke: BLUE, 'stroke-width': Math.max(0.8, (f.w - 60) / N * 0.75), fill: 'none' }, f.g);
    [2, -2].forEach(function (k) { P.el('path', { d: P.path(s.S.map(function (v, t) { return [f.sx(t / 252), f.sy(Math.max(-top, Math.min(top, k * v)))]; })), fill: 'none', stroke: INK, 'stroke-width': 1.6 }, f.g); });
    P.hover(box, f, function (x) { var t = Math.max(0, Math.min(N - 1, Math.round(x * 252))); return { html: 'Day ' + (t + 1) + '<br>Return: <b>' + s.R[t].toFixed(2) + '%</b><br>Expected volatility: ' + s.S[t].toFixed(2) + '%', x: f.sx(t / 252), y: f.sy(Math.max(0, s.R[t])) }; });

    var K = 40, r1 = acf(long.R, K), r2 = acf(long.R.map(function (v) { return v * v; }), K), hi = Math.max(0.1, Math.max.apply(null, r2) * 1.15), noise = 1.96 / Math.sqrt(12000);
    var f2 = P.frame($('vo-acf'), { h: 230, x: [0, K + 1], y: [-0.05, hi], yn: 4, yFmt: function (v) { return v.toFixed(2); }, xLabel: 'days earlier', label: 'Autocorrelation of returns and squared returns' }), bw = (f2.sx(1) - f2.sx(0)) * 0.36;
    P.el('rect', { x: f2.m.l, width: f2.w - f2.m.l - f2.m.r, y: f2.sy(noise), height: f2.sy(-noise) - f2.sy(noise), fill: INK, opacity: 0.07 }, f2.g);
    for (i = 0; i < K; i++) { [[r1[i], INK, -bw, 0.28], [r2[i], BLUE, 0, 1]].forEach(function (q) { var y = f2.sy(Math.max(-0.05, q[0])), z = f2.sy(0); P.el('rect', { x: f2.sx(i + 1) + q[2], width: bw, y: Math.min(y, z), height: Math.max(0.5, Math.abs(y - z)), fill: q[1], opacity: q[3] }, f2.g); }); }

    var ann = function (v) { return Math.sqrt(v * 252); }, F = []; for (i = 0; i <= 250; i++) F.push(ann(s.V + Math.pow(s.P, i) * (s.next - s.V)));
    var mx = Math.max(p.vol, F[0]) * 1.2, box3 = $('vo-fore'), f3 = P.frame(box3, { h: 220, m: { r: 24 }, x: [0, 250], y: [0, mx], yn: 4, yFmt: function (v) { return v + '%'; }, xLabel: 'trading days ahead', label: 'Volatility forecast' });
    P.el('line', { class: 'ref', x1: f3.m.l, x2: f3.w - f3.m.r, y1: f3.sy(p.vol), y2: f3.sy(p.vol) }, f3.g); P.el('path', { d: P.path(F.map(function (v, t) { return [f3.sx(t), f3.sy(v)]; })), fill: 'none', stroke: BLUE, 'stroke-width': 2.8 }, f3.g);
    var tx = P.el('text', { x: f3.w - f3.m.r, y: f3.sy(p.vol) + (F[0] > p.vol ? 20 : -10), 'text-anchor': 'end', class: 'ref-t' }, f3.g); tx.textContent = 'average ' + p.vol + '%'; P.el('circle', { cx: f3.sx(0), cy: f3.sy(F[0]), r: 6, fill: RED, stroke: '#fff', 'stroke-width': 2 }, f3.g);
    P.hover(box3, f3, function (x) { var t = Math.max(0, Math.min(250, Math.round(x))); return { html: 'Day ' + t + ': <b>' + F[t].toFixed(1) + '%</b> a year', x: f3.sx(t), y: f3.sy(F[t]) }; });

    var moving = p.a + p.g > 0 , q = tQuantile(0.99, p.nu), m4 = 0, m2 = 0; long.R.forEach(function (r) { m2 += r * r; m4 += r * r * r * r; }); m2 /= long.R.length; m4 /= long.R.length;
    var half = Math.LN2 / -Math.log(s.P); $('vo-half').textContent = !moving ? 'no clusters' : half < 1.5 ? 'a day' : P.fmt(half) + ' days'; $('vo-per').textContent = 'persistence ' + s.P.toFixed(3);
    $('vo-var').textContent = '\u2212' + (q * Math.sqrt(s.next)).toFixed(1) + '%'; $('vo-var2').textContent = 'with constant volatility, \u2212' + (q * Math.sqrt(s.V)).toFixed(1) + '%'; $('vo-k').textContent = (m4 / m2 / m2).toFixed(1);
  }
  P.fit(root, draw);
})();
