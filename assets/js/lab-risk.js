/* lab-risk.js: Gaussian vs fat-tailed (multivariate t) portfolio losses, VaR and ES. */
(function () {
  'use strict';
  var P = window.PNP;
  var BLUE = PNP.C.blueMark, ROSE = PNP.C.redMark;
  var N = 50000, S1 = 1.4, S2 = 0.9; // daily vols in %
  var seed = 20261215, alpha = 0.99;

  var w = P.slider('w', function (v) { return v + '%'; }, run);
  var rho = P.slider('rho', function (v) { return v.toFixed(2); }, run);
  var nu = P.slider('nu', function (v) { return String(v); }, run);
  P.segmented(document.getElementById('alpha'), function (v) { alpha = +v; run(); });
  document.getElementById('redo').addEventListener('click', function () { seed = (seed * 1103515245 + 12345) >>> 0; run(); });

  function quantile(sorted, q) {
    var i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1));
    return sorted[i];
  }
  function es(sorted, v) {
    var s = 0, n = 0;
    for (var i = sorted.length - 1; i >= 0 && sorted[i] >= v; i--) { s += sorted[i]; n++; }
    return n ? s / n : v;
  }

  function simulate() {
    var u = P.rng(seed), r = rho(), k = nu(), wt = w() / 100;
    var c = Math.sqrt(1 - r * r);
    var Lg = new Float64Array(N), Lt = new Float64Array(N);
    var sc = { g: [], t: [] };
    var jointG = 0, jointT = 0;
    for (var i = 0; i < N; i++) {
      var z1 = u.normal(), z2 = r * z1 + c * u.normal();
      var W = 0;
      for (var j = 0; j < k; j++) { var q = u.normal(); W += q * q; }
      var m = Math.sqrt((k - 2) / W);
      var g1 = S1 * z1, g2 = S2 * z2, t1 = S1 * z1 * m, t2 = S2 * z2 * m;
      Lg[i] = -(wt * g1 + (1 - wt) * g2);
      Lt[i] = -(wt * t1 + (1 - wt) * t2);
      if (g1 < -3 * S1 && g2 < -3 * S2) jointG++;
      if (t1 < -3 * S1 && t2 < -3 * S2) jointT++;
      if (i < 2000) { sc.g.push([g1, g2]); sc.t.push([t1, t2]); }
    }
    return { Lg: Lg, Lt: Lt, sc: sc, jointG: jointG, jointT: jointT };
  }

  function hist(arr, lo, hi, bw) {
    var nb = Math.round((hi - lo) / bw), h = new Array(nb).fill(0);
    for (var i = 0; i < arr.length; i++) {
      var b = Math.floor((arr[i] - lo) / bw);
      if (b >= 0 && b < nb) h[b]++;
    }
    return h;
  }

  function linePlusWash(f, pts, color) {
    var p = pts.map(function (d) { return [f.sx(d[0]), f.sy(d[1])]; });
    P.el('path', { d: P.path(p) + 'L' + p[p.length - 1][0] + ' ' + f.sy(0) + 'L' + p[0][0] + ' ' + f.sy(0) + 'Z', fill: color, opacity: 0.1 }, f.g);
    P.el('path', { d: P.path(p), fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round' }, f.g);
  }

  function pct(v) { return v.toFixed(2) + '%'; }

  function run() {
    var sim = simulate();
    var a = Array.prototype.slice.call(sim.Lg).sort(function (x, y) { return x - y; });
    var b = Array.prototype.slice.call(sim.Lt).sort(function (x, y) { return x - y; });
    var vG = quantile(a, alpha), vT = quantile(b, alpha);
    var eG = es(a, vG), eT = es(b, vT);
    var lvl = (alpha * 100).toFixed(alpha === 0.975 ? 1 : 0) + '%';

    document.getElementById('l-var').textContent = lvl + ' Value-at-Risk, fat-tailed world';
    document.getElementById('s-var').textContent = pct(vT);
    document.getElementById('s-var2').textContent = 'Gaussian world: ' + pct(vG) + ' (' + sign((vT / vG - 1) * 100) + ')';
    document.getElementById('l-es').textContent = lvl + ' expected shortfall, fat-tailed world';
    document.getElementById('s-es').textContent = pct(eT);
    document.getElementById('s-es2').textContent = 'Gaussian world: ' + pct(eG) + ' (' + sign((eT / eG - 1) * 100) + ')';
    var yrT = sim.jointT / N * 252, yrG = sim.jointG / N * 252;
    document.getElementById('s-joint').textContent = yrT.toFixed(2);
    document.getElementById('s-joint2').textContent = 'Gaussian world: ' + yrG.toFixed(2) + ' (both fall over 3 standard deviations)';

    // full distribution
    var sp = Math.sqrt(Math.pow(w() / 100 * S1, 2) + Math.pow((1 - w() / 100) * S2, 2) + 2 * rho() * (w() / 100) * (1 - w() / 100) * S1 * S2);
    var lo = -4 * sp, hi = 4 * sp, bw = sp / 10;
    var hg = hist(sim.Lg, lo, hi, bw), ht = hist(sim.Lt, lo, hi, bw);
    var toPts = function (h) { return h.map(function (c, i) { return [lo + (i + 0.5) * bw, c / N * 100]; }); };
    var pg = toPts(hg), pt = toPts(ht);
    var yMax = Math.max.apply(null, pg.concat(pt).map(function (d) { return d[1]; }));
    var yTop = Math.ceil(yMax);
    var box1 = document.getElementById('c-dist');
    var f1 = P.frame(box1, { w: 640, h: 240, m: { t: 14, r: 18, b: 34, l: 46 }, x: [lo, hi], y: [0, yTop],
      xFmt: function (v) { return v.toFixed(1) + '%'; }, yFmt: function (v) { return v + '%'; }, xLabel: 'daily loss', label: 'Loss distributions in the two worlds' });
    linePlusWash(f1, pg, BLUE); linePlusWash(f1, pt, ROSE);
    P.hover(box1, f1, function (x) {
      var i = Math.floor((x - lo) / bw);
      if (i < 0 || i >= pg.length) return null;
      return { html: 'Loss ' + pct(pg[i][0]) + '<br><i class="c-blue"></i>Gaussian ' + pg[i][1].toFixed(2) + '% of days<br><i class="c-red"></i>Fat-tailed ' + pt[i][1].toFixed(2) + '% of days',
        x: f1.sx(pg[i][0]), y: f1.sy(Math.max(pg[i][1], pt[i][1])) };
    });

    // tail
    var t0 = quantile(a, 0.95), t1 = Math.max(quantile(b, 0.9995), vT * 1.3);
    var tb = (t1 - t0) / 28;
    var tg = hist(sim.Lg, t0, t1, tb), tt = hist(sim.Lt, t0, t1, tb);
    var tp = function (h) { return h.map(function (c, i) { return [t0 + (i + 0.5) * tb, c / N * 10000]; }); };
    var qg = tp(tg), qt = tp(tt);
    var tMax = Math.max.apply(null, qg.concat(qt).map(function (d) { return d[1]; }));
    var box2 = document.getElementById('c-tail');
    var f2 = P.frame(box2, { w: 640, h: 260, m: { t: 50, r: 18, b: 34, l: 46 }, x: [t0, t1], y: [0, Math.ceil(tMax / 10) * 10 || 10],
      xFmt: function (v) { return v.toFixed(1) + '%'; }, xLabel: 'daily loss', label: 'Tail of the loss distributions' });
    linePlusWash(f2, qg, BLUE); linePlusWash(f2, qt, ROSE);
    [[vG, 'VaR, Gaussian ' + pct(vG), f2.m.t - 26], [vT, 'VaR, fat-tailed ' + pct(vT), f2.m.t - 8]].forEach(function (r) {
      P.el('line', { class: 'ref', x1: f2.sx(r[0]), x2: f2.sx(r[0]), y1: r[2] + 4, y2: f2.h - f2.m.b }, f2.g);
      var tx = P.el('text', { x: f2.sx(r[0]) + 6, y: r[2], class: 'ref-t' }, f2.g);
      tx.textContent = r[1];
    });
    P.hover(box2, f2, function (x) {
      var i = Math.floor((x - t0) / tb);
      if (i < 0 || i >= qg.length) return null;
      return { html: 'Loss ' + pct(qg[i][0]) + '<br><i class="c-blue"></i>Gaussian ' + qg[i][1].toFixed(0) + ' days<br><i class="c-red"></i>Fat-tailed ' + qt[i][1].toFixed(0) + ' days',
        x: f2.sx(qg[i][0]), y: f2.sy(Math.max(qg[i][1], qt[i][1])) };
    });

    scatter('c-sc1', sim.sc.g, BLUE);
    scatter('c-sc2', sim.sc.t, ROSE);
  }

  function sign(v) { return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(0) + '%'; }

  function scatter(id, pts, color) {
    var box = document.getElementById(id), L = 8;
    var f = P.frame(box, { w: 320, h: 300, m: { t: 10, r: 10, b: 30, l: 36 }, x: [-L, L], y: [-L * 0.65, L * 0.65],
      xTicks: [-8, -4, 0, 4, 8], yTicks: [-4, 0, 4], label: 'Scatter of equity and credit returns' });
    P.el('rect', { x: f.sx(-L), y: f.sy(-3 * S2), width: f.sx(-3 * S1) - f.sx(-L), height: f.sy(-L * 0.65) - f.sy(-3 * S2), fill: PNP.C.ink, opacity: 0.05 }, f.g);
    var frag = document.createDocumentFragment();
    pts.forEach(function (p) {
      var x = p[0], y = p[1];
      if (Math.abs(x) > L || Math.abs(y) > L * 0.65) return;
      P.el('circle', { cx: f.sx(x).toFixed(1), cy: f.sy(y).toFixed(1), r: 1.8, fill: color, opacity: 0.45 }, frag);
    });
    f.g.appendChild(frag);
    var t = P.el('text', { x: f.sx(-L) + 4, y: f.sy(-L * 0.65) - 6, class: 'lab-t' }, f.g);
    t.textContent = 'both down > 3σ';
  }

  P.fit(document.querySelector('[data-live="tail"]'), run);
})();
