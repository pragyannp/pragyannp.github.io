/* lab-decision.js: statistical decision theory with a yes/no test.
   x ~ Binomial(n, t). Risk is the expected squared error of a rule, as a function of the truth t.
   The launch pays v per point above break-even; the value of a test is exact (beta-binomial). */
(function () {
  'use strict';
  var root = document.querySelector('[data-live="decision"]');
  if (!root) return;
  var P = window.PNP, BLUE = PNP.C.blueMark, RED = PNP.C.redMark, INK = PNP.C.ink;
  var pct = function (v) { return v + '%'; }, money = function (v) { return (v < 0 ? '\u2212$' : '$') + P.fmt(Math.abs(Math.round(v / 100) * 100)); };
  var n = P.slider('de-n', String, draw), m = P.slider('de-m', pct, draw), s = P.slider('de-s', String, draw);
  var b = P.slider('de-b', pct, draw), v = P.slider('de-v', function (x) { return '$' + x + ',000'; }, draw), c = P.slider('de-c', function (x) { return '$' + x; }, draw);

  function lgamma(x) { // Lanczos
    var g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    var y = x, t = x + 5.5, q = 1.000000000190015; t -= (x + 0.5) * Math.log(t);
    for (var j = 0; j < 6; j++) q += g[j] / ++y;
    return -t + Math.log(2.5066282746310005 * q / x);
  }
  var lbeta = function (a, d) { return lgamma(a) + lgamma(d) - lgamma(a + d); };
  var rules = {
    sample: function (t, N) { return t * (1 - t) / N; },
    bayes: function (t, N, al, S) { var bias = al - S * t; return (N * t * (1 - t) + bias * bias) / ((N + S) * (N + S)); },
    minimax: function (t, N) { var r = Math.sqrt(N); return N / (4 * (N + r) * (N + r)); }
  };
  // What a test of N customers adds to the launch decision, before its cost
  function testValue(N, al, be, b0, worth) {
    var S = al + be, gain = 0, l0 = lbeta(al, be), lnN = lgamma(N + 1);
    for (var x = 0; x <= N; x++) {
      var p = Math.exp(lnN - lgamma(x + 1) - lgamma(N - x + 1) + lbeta(x + al, N - x + be) - l0);
      gain += p * Math.max(0, worth * ((al + x) / (S + N) - b0));
    }
    return Math.max(0, gain - Math.max(0, worth * (al / S - b0)));
  }
  function perfect(al, be, b0, worth) {
    var l0 = lbeta(al, be), K = 4000, w = (1 - b0) / K, sum = 0;
    for (var i = 0; i < K; i++) { var t = b0 + (i + 0.5) * w; sum += Math.exp((al - 1) * Math.log(t) + (be - 1) * Math.log(1 - t) - l0) * (t - b0) * w; }
    return Math.max(0, worth * (sum - Math.max(0, al / (al + be) - b0)));
  }
  window.DecisionLab = { rules: rules, testValue: testValue, perfect: perfect };

  function draw() {
    var N = n(), S = s(), al = S * m() / 100, be = S - al, worth = v() * 1000 * 100, b0 = b() / 100, T = [], i;
    for (i = 0; i <= 200; i++) T.push(i / 200);
    var err = function (name) { return T.map(function (t) { return 100 * Math.sqrt(rules[name](t, N, al, S)); }); };
    var A = err('sample'), B = err('bayes'), C = err('minimax');
    var k = al * be / (S * (S + 1)), avg = { sample: 100 * Math.sqrt(k / N), bayes: 100 * Math.sqrt(k / (N + S)), minimax: C[0] };
    var worst = { sample: 50 / Math.sqrt(N), bayes: Math.max.apply(null, B), minimax: C[0] };

    var top = Math.max(worst.bayes, worst.sample) * 1.08, box = document.getElementById('de-risk');
    var f = P.frame(box, { h: 320, m: { l: 52 }, x: [0, 100], y: [0, top], xFmt: pct, yFmt: function (x) { return x + ' pts'; }, xLabel: 'the true share who say yes', label: 'Typical error of three rules against the true share' });
    var l0 = lbeta(al, be), dens = T.map(function (t) { var q = Math.min(0.9975, Math.max(0.0025, t)); return Math.exp((al - 1) * Math.log(q) + (be - 1) * Math.log(1 - q) - l0); });
    var peak = Math.max.apply(null, dens.slice(4, 197)), hill = T.map(function (t, j) { return [f.sx(t * 100), f.sy(Math.min(1, dens[j] / peak) * top * 0.34)]; });
    P.el('path', { d: P.path([[f.sx(0), f.sy(0)]].concat(hill, [[f.sx(100), f.sy(0)]])) + 'Z', fill: BLUE, opacity: 0.1 }, f.g);
    var line = function (Y, colour) { P.el('path', { d: P.path(T.map(function (t, j) { return [f.sx(t * 100), f.sy(Math.min(top, Y[j]))]; })), fill: 'none', stroke: colour, 'stroke-width': 2.6 }, f.g); };
    line(A, INK); line(C, RED); line(B, BLUE);
    P.hover(box, f, function (x) { var j = Math.round(x * 2); if (j < 0 || j > 200) return null; return { html: 'If the truth is ' + (j / 2) + '%<br>Sample: <b>' + A[j].toFixed(1) + '</b> points<br>Bayes: <b>' + B[j].toFixed(1) + '</b><br>Minimax: <b>' + C[j].toFixed(1) + '</b>', x: f.sx(j / 2), y: f.sy(Math.min(top, Math.max(A[j], B[j], C[j]))) }; });
    var row = function (name, key) { return '<tr><td>' + name + '</td><td>' + avg[key].toFixed(1) + ' points</td><td>' + worst[key].toFixed(1) + ' points</td></tr>'; };
    document.getElementById('de-table').innerHTML = '<tr><th>Rule</th><th>Typical error, if my belief is right</th><th>Typical error, in the worst case</th></tr>' + row('Trust the sample', 'sample') + row('Bayes', 'bayes') + row('Minimax', 'minimax');

    // value of testing
    var V = [], best = [0, 0], cost = c(), pv = perfect(al, be, b0, worth);
    for (i = 0; i <= 400; i += i < 40 ? 2 : 10) { var g = i ? testValue(i, al, be, b0, worth) : 0, net = g - cost * i; V.push([i, g, net]); if (net > best[1] + 1e-6) best = [i, net]; }
    var hi = Math.max(pv * 1.08, 100), lo = Math.max(Math.min.apply(null, V.map(function (q) { return q[2]; })), -hi * 0.6), box2 = document.getElementById('de-voi');
    var f2 = P.frame(box2, { h: 270, m: { l: 74 }, x: [0, 400], y: [Math.min(0, lo), hi], yFmt: money, xLabel: 'customers asked', label: 'Value of a test by its size' });
    P.el('line', { class: 'ref', x1: f2.m.l, x2: f2.w - f2.m.r, y1: f2.sy(pv), y2: f2.sy(pv) }, f2.g);
    var tx = P.el('text', { x: f2.w - f2.m.r, y: f2.sy(pv) + 18, 'text-anchor': 'end', class: 'ref-t' }, f2.g); tx.textContent = 'knowing the truth: ' + money(pv);
    P.el('line', { x1: f2.m.l, x2: f2.w - f2.m.r, y1: f2.sy(0), y2: f2.sy(0), stroke: INK, opacity: 0.4 }, f2.g);
    P.el('path', { d: P.path(V.filter(function (q) { return q[2] >= lo - 1; }).map(function (q) { return [f2.sx(q[0]), f2.sy(q[2])]; })), fill: 'none', stroke: BLUE, 'stroke-width': 2.8 }, f2.g);
    if (best[0]) { P.el('circle', { cx: f2.sx(best[0]), cy: f2.sy(best[1]), r: 6.5, fill: RED, stroke: '#fff', 'stroke-width': 2 }, f2.g); var t2 = P.el('text', { x: f2.sx(best[0]), y: f2.sy(best[1]) + 24, 'text-anchor': best[0] < 60 ? 'start' : 'middle', class: 'ref-t' }, f2.g); t2.textContent = 'ask ' + best[0]; }
    P.hover(box2, f2, function (x) { var q = V.reduce(function (a, d) { return Math.abs(d[0] - x) < Math.abs(a[0] - x) ? d : a; }); return { html: 'Asking ' + q[0] + '<br>Adds ' + money(q[1]) + ', costs ' + money(cost * q[0]) + '<br>Net <b>' + money(q[2]) + '</b>', x: f2.sx(q[0]), y: f2.sy(Math.max(Math.min(0, lo), q[2])) }; });

    var now = worth * (al / S - b0);
    root.querySelector('.c-words').innerHTML = 'On my belief alone I would <b>' + (now > 0 ? 'launch' : 'not launch') + '</b>' + (now > 0 ? ', expecting ' + money(now) : '') + '. ' +
      (best[0] ? 'Asking <b class="t-blue">' + best[0] + ' customers</b> first is worth ' + money(best[1]) + ' after its cost, because some answers would change my mind.' : 'A test isn’t worth paying for here: ' + (pv < cost * 2 ? 'no likely answer would change my mind.' : 'each answer costs more than it can teach.'));
  }
  P.fit(root, draw);
})();
