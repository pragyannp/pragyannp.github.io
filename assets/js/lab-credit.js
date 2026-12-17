/* lab-credit.js: binormal credit-score model and the Bayes-optimal cutoff. */
(function () {
  'use strict';
  var P = window.PNP;
  var BLUE = PNP.C.blueMark, ROSE = PNP.C.redMark;

  var d = P.slider('d', function (v) { return v.toFixed(2); }, draw);
  var pi = P.slider('pi', function (v) { return v + '%'; }, draw);
  var L = P.slider('L', function (v) { return '$' + P.fmt(v); }, draw);
  var G = P.slider('G', function (v) { return '$' + P.fmt(v); }, draw);
  var tIn = document.getElementById('t');
  var t = P.slider('t', function (v) { return v.toFixed(2); }, draw);
  document.getElementById('opt').addEventListener('click', function () { setT(tStar()); });

  function setT(v) {
    tIn.value = Math.max(+tIn.min, Math.min(+tIn.max, v)).toFixed(2);
    tIn.dispatchEvent(new Event('input'));
  }
  function tStar() { var p = pi() / 100; return d() / 2 + Math.log((1 - p) * G() / (p * L())) / d(); }
  function tAcc() { var p = pi() / 100; return d() / 2 + Math.log((1 - p) / p) / d(); }
  function profit(x) { var p = pi() / 100; return 1000 * ((1 - p) * G() * P.Phi(x) - p * L() * P.Phi(x - d())); }
  function usd(v) { return (v < 0 ? '−$' : '$') + P.fmt(Math.abs(v)); }

  var dragging = false;
  window.addEventListener('pointerup', function () { dragging = false; });

  function draw() {
    var p = pi() / 100, dd = d(), tc = t(), ts = tStar(), ta = tAcc();
    var lo = -3.2, hi = Math.max(5, dd + 3.2);
    tIn.max = hi.toFixed(2);
    document.getElementById('auc').textContent = 'AUC = ' + P.Phi(dd / Math.SQRT2).toFixed(3) + ' (0.5 is a coin flip, 1 is perfect).';

    // stats
    var app = (1 - p) * P.Phi(tc) + p * P.Phi(tc - dd);
    var badApp = p * P.Phi(tc - dd) / app;
    document.getElementById('s-app').textContent = (app * 100).toFixed(1) + '%';
    document.getElementById('s-app2').textContent = 'at the optimal cutoff: ' + (((1 - p) * P.Phi(ts) + p * P.Phi(ts - dd)) * 100).toFixed(1) + '%';
    document.getElementById('s-bad').textContent = (badApp * 100).toFixed(2) + '%';
    document.getElementById('s-bad2').textContent = 'against ' + (p * 100).toFixed(1) + '% of all applicants';
    var pc = profit(tc), ps = profit(ts);
    document.getElementById('s-pro').textContent = usd(pc);
    document.getElementById('s-pro2').textContent = ps - pc < 0.002 * Math.abs(ps) + 1 ? 'At the optimum.' : usd(ps - pc) + ' below the optimum of ' + usd(ps);

    // densities per 1,000 applicants
    var box = document.getElementById('c-dens');
    var good = [], bad = [];
    for (var x = lo; x <= hi + 1e-9; x += 0.04) {
      good.push([x, 1000 * (1 - p) * P.phi(x) * 0.1]);
      bad.push([x, 1000 * p * P.phi(x - dd) * 0.1]);
    }
    var yMax = Math.max(good.reduce(function (m, q) { return Math.max(m, q[1]); }, 0), bad.reduce(function (m, q) { return Math.max(m, q[1]); }, 0));
    var f = P.frame(box, { w: 640, h: 250, m: { t: 30, r: 18, b: 34, l: 46 }, x: [lo, hi], y: [0, Math.ceil(yMax / 5) * 5],
      xFmt: function (v) { return v.toFixed(0); }, xLabel: 'risk score (higher = riskier)',
      label: 'Score distributions of good customers and defaulters with the cutoff' });
    function area(pts, from, to, color) {
      var sub = pts.filter(function (q) { return q[0] >= from && q[0] <= to; });
      if (sub.length < 2) return;
      var pp = sub.map(function (q) { return [f.sx(q[0]), f.sy(q[1])]; });
      P.el('path', { d: P.path(pp) + 'L' + pp[pp.length - 1][0] + ' ' + f.sy(0) + 'L' + pp[0][0] + ' ' + f.sy(0) + 'Z', fill: color, opacity: 0.18 }, f.g);
    }
    area(bad, lo, tc, ROSE);
    area(good, tc, hi, BLUE);
    [[good, BLUE], [bad, ROSE]].forEach(function (s) {
      P.el('path', { d: P.path(s[0].map(function (q) { return [f.sx(q[0]), f.sy(q[1])]; })), fill: 'none', stroke: s[1], 'stroke-width': 2 }, f.g);
    });
    if (ts > lo && ts < hi) {
      P.el('line', { class: 'ref', x1: f.sx(ts), x2: f.sx(ts), y1: f.m.t, y2: f.h - f.m.b }, f.g);
      var lt = P.el('text', { x: f.sx(ts) + (ts > hi - 1.5 ? -6 : 6), y: f.m.t - 8, 'text-anchor': ts > hi - 1.5 ? 'end' : 'start', class: 'ref-t' }, f.g);
      lt.textContent = 'Optimal t* = ' + ts.toFixed(2);
    }
    P.el('line', { x1: f.sx(tc), x2: f.sx(tc), y1: f.m.t - 4, y2: f.h - f.m.b, stroke: PNP.C.ink, 'stroke-width': 2 }, f.g);
    var yt = P.el('text', { x: f.sx(tc) + (tc < lo + 1.6 ? 6 : -6), y: f.m.t + 10, 'text-anchor': tc < lo + 1.6 ? 'start' : 'end', fill: PNP.C.ink, 'font-weight': 600 }, f.g);
    yt.textContent = 'Your cutoff';
    P.hover(box, f, function (x, ev) {
      if (dragging || ev.type === 'pointerdown') { setT(x); return null; }
      if (x < lo || x > hi) return null;
      var g = (1 - p) * P.phi(x), b = p * P.phi(x - dd);
      return { html: 'Score ' + x.toFixed(2) + '<br>P(default | score) = <b>' + (b / (g + b) * 100).toFixed(1) + '%</b><br>Approve if below ' + (G() / (G() + L()) * 100).toFixed(1) + '%',
        x: f.sx(x), y: f.sy(Math.max(g, b) * 100) };
    });
    var hit = f.svg.lastChild;
    hit.addEventListener('pointerdown', function (ev) { dragging = true; hit.setPointerCapture(ev.pointerId); });
    hit.addEventListener('pointerup', function () { dragging = false; });
    hit.addEventListener('pointercancel', function () { dragging = false; });
    hit.style.cursor = 'ew-resize';

    // profit curve
    var pts = [];
    for (var y = lo; y <= hi + 1e-9; y += 0.04) pts.push([y, profit(y)]);
    var pmin = Math.min.apply(null, pts.map(function (q) { return q[1]; }));
    var pmax = Math.max.apply(null, pts.map(function (q) { return q[1]; }));
    var stepY = Math.pow(10, Math.floor(Math.log10(Math.max(1, pmax - pmin)))) / 2;
    var y0 = Math.floor(Math.min(0, pmin) / stepY) * stepY, y1 = Math.ceil(pmax / stepY) * stepY;
    var box2 = document.getElementById('c-profit');
    var f2 = P.frame(box2, { w: 640, h: 250, m: { t: 30, r: 18, b: 34, l: 64 }, x: [lo, hi], y: [y0, y1],
      xFmt: function (v) { return v.toFixed(0); }, yFmt: function (v) { return Math.abs(v) >= 1000 ? usd(v / 1000) + 'K' : usd(v); },
      xLabel: 'cutoff', label: 'Expected profit as a function of the cutoff' });
    if (y0 < 0) P.el('line', { class: 'base', x1: f2.m.l, x2: f2.w - f2.m.r, y1: f2.sy(0), y2: f2.sy(0) }, f2.g);
    P.el('path', { d: P.path(pts.map(function (q) { return [f2.sx(q[0]), f2.sy(q[1])]; })), fill: 'none', stroke: PNP.C.ink, 'stroke-width': 2 }, f2.g);
    if (ts > lo && ts < hi) P.refX(f2, ts, 'Max profit', ts > (lo + hi) / 2 ? 'left' : 'right');
    if (ta > lo && ta < hi && Math.abs(ta - ts) > 0.15) {
      P.el('line', { class: 'ref', x1: f2.sx(ta), x2: f2.sx(ta), y1: f2.m.t + 18, y2: f2.h - f2.m.b }, f2.g);
      var at = P.el('text', { x: f2.sx(ta) + (ta > ts ? 6 : -6), y: f2.m.t + 30, 'text-anchor': ta > ts ? 'start' : 'end', class: 'lab-t' }, f2.g);
      at.textContent = 'Max accuracy';
    }
    P.el('circle', { cx: f2.sx(tc), cy: f2.sy(profit(tc)), r: 6, fill: PNP.C.ink, stroke: '#fff', 'stroke-width': 2 }, f2.g);
    P.hover(box2, f2, function (x) {
      if (x < lo || x > hi) return null;
      return { html: 'Cutoff ' + x.toFixed(2) + ': <b>' + usd(profit(x)) + '</b>', x: f2.sx(x), y: f2.sy(profit(x)) };
    });
  }

  P.fit(document.querySelector('[data-live="credit"]'), draw);
  setT(2.4);
})();
