/* lab-rates.js: Cox-Ingersoll-Ross short rate, simulated paths and closed-form yields. */
(function () {
  'use strict';
  var P = window.PNP;
  var BLUE = PNP.C.blueMark;
  var NP = 80, YEARS = 5, STEPS = 252, seed = 42;

  var r0 = P.slider('r0', function (v) { return v.toFixed(2) + '%'; }, draw);
  var theta = P.slider('theta', function (v) { return v.toFixed(2) + '%'; }, draw);
  var kappa = P.slider('kappa', function (v) { return v.toFixed(2); }, draw);
  var sigma = P.slider('sigma', function (v) { return v.toFixed(2); }, draw);
  document.getElementById('redo').addEventListener('click', function () { seed = (seed * 48271) % 2147483647; draw(); });

  function yieldAt(T, k, th, s, r) {
    var h = Math.sqrt(k * k + 2 * s * s), e = Math.exp(h * T) - 1;
    var den = (h + k) * e + 2 * h;
    var B = 2 * e / den;
    var lnA = (2 * k * th / (s * s)) * (Math.log(2 * h) + (k + h) * T / 2 - Math.log(den));
    return (B * r - lnA) / T;
  }

  function draw() {
    var k = kappa(), th = theta() / 100, s = sigma(), r = r0() / 100;
    var u = P.rng(seed), dt = 1 / STEPS, sq = Math.sqrt(dt);
    var n = YEARS * STEPS, every = 5;
    var paths = [], cols = [], touched = 0;
    for (var j = 0; j <= n / every; j++) cols.push([]);
    for (var p = 0; p < NP; p++) {
      var x = r, pts = [[0, x]], hitZero = false;
      cols[0].push(x);
      for (var i = 1; i <= n; i++) {
        var xp = Math.max(x, 0);
        x = x + k * (th - xp) * dt + s * Math.sqrt(xp) * sq * u.normal();
        if (x <= 1e-5) hitZero = true;
        if (i % every === 0) { pts.push([i * dt, x]); cols[i / every].push(x); }
      }
      if (hitZero) touched++;
      paths.push(pts);
    }

    // stats
    var feller = 2 * k * th >= s * s;
    document.getElementById('s-feller').textContent = feller ? '✓ Holds' : '⚠ Fails';
    document.getElementById('s-feller2').textContent = (2 * k * th).toFixed(4) + (feller ? ' ≥ ' : ' < ') + (s * s).toFixed(4) +
      ' · ' + touched + ' of ' + NP + ' paths touched zero';
    document.getElementById('s-half').textContent = (Math.LN2 / k).toFixed(1) + ' years';
    var h = Math.sqrt(k * k + 2 * s * s);
    document.getElementById('s-long').textContent = (200 * k * th / (k + h)).toFixed(2) + '%';

    // percentile band
    var band = cols.map(function (c, j) {
      var a = c.slice().sort(function (x, y) { return x - y; });
      return [j * every * dt, a[Math.floor(0.05 * (a.length - 1))], a[Math.ceil(0.95 * (a.length - 1))]];
    });
    var all = paths.map(function (pt) { return pt.reduce(function (m, q) { return Math.max(m, q[1]); }, 0); });
    var top = Math.max(Math.max.apply(null, all), th, r) * 100;
    var yTop = Math.ceil(top / 2) * 2 + 1;
    var bot = Math.min.apply(null, band.map(function (b) { return b[1]; })) * 100;
    var yBot = bot < 0 ? Math.floor(bot) : 0;

    var box = document.getElementById('c-paths');
    var f = P.frame(box, { w: 640, h: 280, m: { t: 16, r: 70, b: 34, l: 44 }, x: [0, YEARS], y: [yBot, yTop],
      xFmt: function (v) { return v + 'y'; }, yFmt: function (v) { return v + '%'; }, xLabel: 'years ahead', label: 'Simulated short-rate paths' });
    var gp = P.el('g', { fill: 'none', stroke: PNP.C.ink, 'stroke-width': 0.8, opacity: 0.16 }, f.g);
    paths.forEach(function (pt) {
      P.el('path', { d: P.path(pt.map(function (q) { return [f.sx(q[0]), f.sy(Math.max(yBot, Math.min(yTop, q[1] * 100)))]; })) }, gp);
    });
    var upper = band.map(function (b) { return [f.sx(b[0]), f.sy(Math.min(yTop, b[2] * 100))]; });
    var lower = band.map(function (b) { return [f.sx(b[0]), f.sy(b[1] * 100)]; }).reverse();
    P.el('path', { d: P.path(upper.concat(lower)) + 'Z', fill: BLUE, opacity: 0.12 }, f.g);
    P.el('path', { d: P.path(upper), fill: 'none', stroke: BLUE, 'stroke-width': 1.5 }, f.g);
    P.el('path', { d: P.path(lower), fill: 'none', stroke: BLUE, 'stroke-width': 1.5 }, f.g);
    var mean = [];
    for (var t = 0; t <= YEARS + 1e-9; t += 0.05) mean.push([f.sx(t), f.sy((th + (r - th) * Math.exp(-k * t)) * 100)]);
    P.el('path', { d: P.path(mean), fill: 'none', stroke: PNP.C.ink, 'stroke-width': 2 }, f.g);
    P.el('line', { class: 'ref', x1: f.m.l, x2: f.w - f.m.r, y1: f.sy(th * 100), y2: f.sy(th * 100) }, f.g);
    var lt = P.el('text', { x: f.w - f.m.r + 6, y: f.sy(th * 100) + 4, class: 'ref-t' }, f.g);
    lt.textContent = 'θ ' + (th * 100).toFixed(2) + '%';
    P.hover(box, f, function (x) {
      if (x < 0 || x > YEARS) return null;
      var j = Math.round(x / (every * dt)), b = band[Math.min(j, band.length - 1)];
      var m = th + (r - th) * Math.exp(-k * b[0]);
      return { html: 'Year ' + b[0].toFixed(1) + '<br>Expected rate <b>' + (m * 100).toFixed(2) + '%</b><br>90% of paths: ' + (b[1] * 100).toFixed(2) + '% to ' + (b[2] * 100).toFixed(2) + '%',
        x: f.sx(b[0]), y: f.sy(m * 100) };
    });

    // yield curve
    var mats = [], Tmax = 30;
    for (var T = 0.25; T <= Tmax + 1e-9; T += 0.25) mats.push([T, yieldAt(T, k, th, s, r) * 100]);
    var ys = mats.map(function (q) { return q[1]; }).concat([r * 100]);
    var c0 = Math.max(0, Math.floor(Math.min.apply(null, ys) - 0.5)), c1 = Math.ceil(Math.max.apply(null, ys) + 0.5);
    var box2 = document.getElementById('c-curve');
    var f2 = P.frame(box2, { w: 640, h: 240, m: { t: 16, r: 20, b: 34, l: 44 }, x: [0, Tmax], y: [c0, c1],
      xTicks: [0, 5, 10, 15, 20, 25, 30], xFmt: function (v) { return v + 'y'; }, yFmt: function (v) { return v + '%'; }, xLabel: 'maturity', label: 'Model yield curve' });
    var cp = [[f2.sx(0), f2.sy(r * 100)]].concat(mats.map(function (q) { return [f2.sx(q[0]), f2.sy(q[1])]; }));
    P.el('path', { d: P.path(cp), fill: 'none', stroke: BLUE, 'stroke-width': 2 }, f2.g);
    var last = mats[mats.length - 1];
    P.el('circle', { cx: f2.sx(last[0]), cy: f2.sy(last[1]), r: 4.5, fill: BLUE, stroke: '#fff', 'stroke-width': 2 }, f2.g);
    var el = P.el('text', { x: f2.sx(last[0]) - 8, y: f2.sy(last[1]) - 10, 'text-anchor': 'end', class: 'ref-t' }, f2.g);
    el.textContent = '30y ' + last[1].toFixed(2) + '%';
    P.hover(box2, f2, function (x) {
      if (x < 0.25 || x > Tmax) return null;
      var T = Math.round(x * 4) / 4, y = yieldAt(T, k, th, s, r) * 100;
      return { html: T + '-year yield: <b>' + y.toFixed(2) + '%</b>', x: f2.sx(T), y: f2.sy(y) };
    });
    document.getElementById('t-curve').innerHTML = '<tr><th>Maturity</th><th>Yield</th><th>Bond price per $100</th></tr>' +
      [0.25, 0.5, 1, 2, 3, 5, 7, 10, 20, 30].map(function (T) {
        var y = yieldAt(T, k, th, s, r);
        return '<tr><td>' + T + ' years</td><td>' + (y * 100).toFixed(2) + '%</td><td>$' + (100 * Math.exp(-y * T)).toFixed(2) + '</td></tr>';
      }).join('');
  }

  P.fit(document.querySelector('[data-live="rates"]'), draw);
})();
