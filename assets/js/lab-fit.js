/* lab-fit.js: fitting a model and then simulating from it, the frequentist and the Bayesian way.
   Data: customers are offered a fee f at random and sign up with probability s(a - b f/10), s the
   logistic function. Truth a = 1.6, b = 0.20.
   Frequentist: maximum likelihood by Newton's method, standard errors from the inverse information,
   and a parametric bootstrap (new data from the fitted model, fitted again) for the spread of b.
   Bayesian: prior a ~ N(1.5, 3^2), b ~ N(0.30, tau^2); random-walk Metropolis on (a, b).
   Forward: sign-ups next quarter ~ Binomial(10,000, p(f)), profit = sign-ups (f + 60 - 45) - 400,000. */
(function () {
  'use strict';
  var root = document.querySelector('[data-live="fit"]');
  if (!root) return;
  var P = window.PNP, C = P.C, $ = function (i) { return document.getElementById(i); };
  var A = 1.6, B = 0.20, FEES = [0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200], SIZES = [44, 88, 165, 330, 660, 1320, 2640, 5500], TAUS = [0.6, 0.2, 0.08, 0.035, 0.015], SURE = ['hardly', 'a little', 'fairly', 'very', 'almost certain'];
  var MARGIN = 15, FIXED = 400000, NEXT = 10000, seed = 5, sig = function (x) { return 1 / (1 + Math.exp(-x)); };
  function later(f) { var t = 0; return function () { clearTimeout(t); t = setTimeout(f, 60); }; }
  var size = P.slider('ft-n', function (v) { return P.fmt(SIZES[v]); }, later(all)), sure = P.slider('ft-p', function (v) { return SURE[v]; }, later(all)), fee = P.slider('ft-f', function (v) { return '$' + v; }, later(forward)), runs = P.slider('ft-s', function (v) { return P.fmt(Math.round(Math.pow(10, v))); }, later(forward));
  $('ft-new').addEventListener('click', function () { seed += 1; all(); });

  function collect(n, u, a, b) { var each = n / FEES.length; return FEES.map(function (f) { var p = sig(a - b * f / 10), k = 0; for (var i = 0; i < each; i++) if (u() < p) k += 1; return { f: f, x: f / 10, n: each, k: k }; }); }
  /* Newton's method for the mode of likelihood x prior. prior: [mean a, precision a, mean b, precision b] */
  function mode(d, prior) {
    var a = 0, b = 0, q = prior || [0, 1e-6, 0, 1e-6], H = null;
    for (var t = 0; t < 60; t++) {
      var ga = -q[1] * (a - q[0]), gb = -q[3] * (b - q[2]), haa = q[1], hab = 0, hbb = q[3];
      d.forEach(function (c) { var p = sig(a - b * c.x), w = c.n * p * (1 - p), e = c.k - c.n * p; ga += e; gb -= e * c.x; haa += w; hab -= w * c.x; hbb += w * c.x * c.x; });
      var det = haa * hbb - hab * hab, da = (hbb * ga - hab * gb) / det, db = (haa * gb - hab * ga) / det, cap = Math.min(1, 2 / Math.max(Math.abs(da), Math.abs(db), 1e-12)); a += cap * da; b += cap * db; H = [hbb / det, -hab / det, haa / det];
      if (Math.abs(da) + Math.abs(db) < 1e-10) break;
    }
    return { a: a, b: b, V: H }; // V: var a, cov ab, var b
  }
  var logPost = function (d, q, a, b) { var s = -0.5 * q[1] * (a - q[0]) * (a - q[0]) - 0.5 * q[3] * (b - q[2]) * (b - q[2]); for (var i = 0; i < d.length; i++) { var e = a - b * d[i].x; s += d[i].k * e - d[i].n * Math.log(1 + Math.exp(e)); } return s; };
  function metropolis(d, q, many, u) {
    var m = mode(d, q), k = 2.4 / Math.SQRT2, l11 = Math.sqrt(m.V[0]), l21 = m.V[1] / l11, l22 = Math.sqrt(Math.max(1e-12, m.V[2] - l21 * l21)), a = m.a, b = m.b, lp = logPost(d, q, a, b), out = [], took = 0;
    for (var i = -500; i < many; i++) { var z1 = u.normal(), z2 = u.normal(), a2 = a + k * l11 * z1, b2 = b + k * (l21 * z1 + l22 * z2), l2 = logPost(d, q, a2, b2); if (Math.log(u()) < l2 - lp) { a = a2; b = b2; lp = l2; took += 1; } if (i >= 0) out.push([a, b]); }
    out.rate = took / (many + 500); return out;
  }
  function bootstrap(m, n, many, u) { var out = []; for (var r = 0; r < many; r++) { var z = mode(collectFast(n, u, m.a, m.b)); out.push([z.a, z.b]); } return out; }
  function binomial(n, p, u) { if (n <= 60) { var k = 0; for (var i = 0; i < n; i++) if (u() < p) k += 1; return k; } return Math.max(0, Math.min(n, Math.round(n * p + Math.sqrt(n * p * (1 - p)) * u.normal()))); }
  function collectFast(n, u, a, b) { var each = n / FEES.length; return FEES.map(function (f) { return { x: f / 10, n: each, k: binomial(each, sig(a - b * f / 10), u) }; }); }
  var profit = function (f, p, u) { return (u ? binomial(NEXT, p, u) : NEXT * p) * (f + MARGIN) - FIXED; };

  var S = null, up = function (x, y) { return x - y; }, q = function (v, p) { return v[Math.max(0, Math.min(v.length - 1, Math.floor(p * v.length)))]; };
  function all() {
    var n = SIZES[size()], tau = TAUS[sure()], prior = [1.5, 1 / 9, 0.30, 1 / (tau * tau)], d = collect(n, P.rng(seed * 101 + 3), A, B), ml = mode(d), post = metropolis(d, prior, 10000, P.rng(91)), boot = bootstrap(ml, n, 600, P.rng(17));
    S = { n: n, tau: tau, prior: prior, d: d, ml: ml, post: post, boot: boot, se: Math.sqrt(ml.V[2]) }; S.pb = post.map(function (t) { return t[1]; }).sort(up);
    data(); theta(); forward();
  }

  function data() {
    var bx = $('ft-data'), f = P.frame(bx, { h: 270, x: [0, 200], y: [0, 1], yTicks: [0, 0.25, 0.5, 0.75, 1], m: { t: 34, l: 44 }, xLabel: 'annual fee', yLabel: 'share who sign up', xFmt: function (v) { return '$' + v; }, yFmt: function (v) { return Math.round(v * 100) + '%'; }, label: 'Share who sign up at each fee, with the fitted curve' });
    var X = []; for (var i = 0; i <= 100; i++) X.push(i * 2);
    var band = function (z) { return X.map(function (x) { var t = x / 10, m = S.ml.a - S.ml.b * t, s = Math.sqrt(Math.max(0, S.ml.V[0] - 2 * t * S.ml.V[1] + t * t * S.ml.V[2])); return [f.sx(x), f.sy(sig(m + z * s))]; }); }, line = function (a, b) { return X.map(function (x) { return [f.sx(x), f.sy(sig(a - b * x / 10))]; }); };
    P.el('path', { d: P.path(band(1.96).concat(band(-1.96).reverse())) + 'Z', fill: C.blueMark, opacity: 0.16 }, f.g);
    var mean = [0, 0]; S.post.forEach(function (t) { mean[0] += t[0] / S.post.length; mean[1] += t[1] / S.post.length; }); S.mean = mean;
    P.el('path', { d: P.path(line(A, B)), fill: 'none', stroke: C.ink, 'stroke-width': 1.8, 'stroke-dasharray': '1.5 5', 'stroke-linecap': 'round' }, f.g);
    P.el('path', { d: P.path(line(mean[0], mean[1])), fill: 'none', stroke: C.redMark, 'stroke-width': 2.5 }, f.g); P.el('path', { d: P.path(line(S.ml.a, S.ml.b)), fill: 'none', stroke: C.blueMark, 'stroke-width': 2.5 }, f.g);
    S.d.forEach(function (c) { P.el('circle', { cx: f.sx(c.f), cy: f.sy(c.k / c.n), r: 5, fill: '#fff', stroke: C.ink, 'stroke-width': 2 }, f.g); });
    P.hover(bx, f, function (x) { var c = S.d[Math.max(0, Math.min(10, Math.round(x / 20)))], p = sig(S.ml.a - S.ml.b * c.x); return { html: '$' + c.f + ': ' + c.k + ' of ' + c.n + ' signed up<br><i class="c-blue"></i>Fitted ' + Math.round(p * 100) + '%', x: f.sx(c.f), y: f.sy(Math.max(p, c.k / c.n)) }; });
  }

  function density(v, lo, hi, n, h) { var out = []; for (var i = 0; i <= n; i++) { var x = lo + (hi - lo) * i / n, s = 0; for (var j = 0; j < v.length; j++) { var z = (x - v[j]) / h; if (z * z < 25) s += Math.exp(-0.5 * z * z); } out.push([x, s / (v.length * h * 2.5066283)]); } return out; }
  function theta() {
    var bx = $('ft-theta'), thin = S.post.filter(function (_, i) { return i % 10 === 0; }).map(function (t) { return t[1]; }), bb = S.boot.map(function (t) { return t[1]; }), w = 0.42 * S.se + 1e-4;
    var sd = function (v) { var m = v.reduce(function (a, x) { return a + x; }, 0) / v.length; return Math.sqrt(v.reduce(function (a, x) { return a + (x - m) * (x - m); }, 0) / v.length); }, lo = Math.min(0.1, B - 4 * S.se, S.ml.b - 4 * S.se), hi = Math.max(0.36, B + 4 * S.se, S.ml.b + 4 * S.se); lo = Math.max(-0.1, lo); hi = Math.min(0.9, hi);
    var D1 = density(bb, lo, hi, 160, Math.max(1e-3, 0.35 * sd(bb))), D2 = density(thin, lo, hi, 160, Math.max(1e-3, 0.35 * sd(thin))), D0 = D1.map(function (p) { return [p[0], P.phi((p[0] - 0.30) / S.tau) / S.tau]; }), top = Math.max.apply(null, D1.concat(D2).map(function (p) { return p[1]; })) * 1.12; w = top;
    var f = P.frame(bx, { h: 270, x: [lo, hi], y: [0, w], yTicks: [], m: { t: 22, l: 14 }, xLabel: 'price sensitivity b, per $10', xFmt: function (v) { return v.toFixed(2); }, label: 'Distributions of the price sensitivity' }), xy = function (D) { return D.map(function (p) { return [f.sx(p[0]), f.sy(Math.min(w, p[1]))]; }); };
    P.el('path', { d: P.path(xy(D0)), fill: 'none', stroke: C.ink, 'stroke-width': 2, opacity: 0.3 }, f.g);
    [[D1, C.blueMark], [D2, C.redMark]].forEach(function (z) { var p = xy(z[0]); P.el('path', { d: P.path(p) + 'L' + f.sx(hi) + ' ' + f.sy(0) + 'L' + f.sx(lo) + ' ' + f.sy(0) + 'Z', fill: z[1], opacity: 0.16 }, f.g); P.el('path', { d: P.path(p), fill: 'none', stroke: z[1], 'stroke-width': 2.5 }, f.g); });
    P.el('line', { x1: f.sx(B), x2: f.sx(B), y1: f.m.t, y2: f.h - f.m.b, stroke: C.ink, 'stroke-width': 1.8, 'stroke-dasharray': '1.5 5', 'stroke-linecap': 'round' }, f.g); var t = P.el('text', { x: f.sx(B) + 6, y: f.m.t + 4, class: 'ref-t' }, f.g); t.textContent = 'truth';
  }

  function forward() {
    if (!S) return; var fe = fee(), n = Math.round(Math.pow(10, runs())), u = P.rng(333), t = fe / 10, i, full = [], plug = [], one = sig(S.ml.a - S.ml.b * t);
    for (i = 0; i < n; i++) { var th = S.post[Math.floor(i * S.post.length / n)]; full.push(profit(fe, sig(th[0] - th[1] * t), u)); } // spread evenly over the chain, so even a short run covers all of it
    for (i = n - 1; i > 0; i--) { var j = Math.floor(u() * (i + 1)), x = full[i]; full[i] = full[j]; full[j] = x; }
    for (i = 0; i < n; i++) plug.push(profit(fe, one, u));
    var sf = full.slice().sort(up), sp = plug.slice().sort(up), mean = full.reduce(function (a, v) { return a + v; }, 0) / n, loss = full.filter(function (v) { return v < 0; }).length / n, lossP = plug.filter(function (v) { return v < 0; }).length / n, k = function (v) { var t = Math.round(v / 1000); return t === 0 ? '$0' : (t < 0 ? '−$' : '$') + P.fmt(Math.abs(t)) + 'k'; };
    var bx = $('ft-profit'), lo = Math.min(sf[0], sp[0], -20000), hi = Math.max(sf[n - 1], sp[n - 1], 20000), pad = 0.04 * (hi - lo); lo -= pad; hi += pad; var bins = 44, w = (hi - lo) / bins, hist = function (v) { var h = new Array(bins).fill(0); v.forEach(function (x) { h[Math.max(0, Math.min(bins - 1, Math.floor((x - lo) / w)))] += 1 / n; }); return h; }, h1 = hist(full), top = Math.max.apply(null, h1) * 1.3;
    var f = P.frame(bx, { h: 270, x: [lo, hi], y: [0, top], yTicks: [], m: { t: 22, l: 14 }, xn: 5, xLabel: 'profit next quarter', xFmt: k, label: 'Simulated profit next quarter' });
    h1.forEach(function (v, b) { if (v) P.el('rect', { x: f.sx(lo + b * w) + 0.5, y: f.sy(v), width: Math.max(0.5, f.sx(lo + w) - f.sx(lo) - 1), height: f.sy(0) - f.sy(v), fill: lo + (b + 0.5) * w < 0 ? C.redInk : C.redMark, opacity: lo + (b + 0.5) * w < 0 ? 0.85 : 0.5 }, f.g); });
    // above the bars: the middle 90% of futures, with and without doubt about a and b
    [[sp, C.blueMark, 0.955], [sf, C.redMark, 0.885]].forEach(function (z) { var y = f.sy(top * z[2]), x0 = f.sx(q(z[0], 0.05)), x1 = f.sx(q(z[0], 0.95)); P.el('path', { d: 'M' + x0 + ' ' + (y - 5) + 'V' + (y + 5) + 'M' + x0 + ' ' + y + 'H' + x1 + 'M' + x1 + ' ' + (y - 5) + 'V' + (y + 5), fill: 'none', stroke: z[1], 'stroke-width': 3 }, f.g); });
    P.el('line', { x1: f.sx(0), x2: f.sx(0), y1: f.m.t, y2: f.h - f.m.b, stroke: C.ink, 'stroke-width': 1.5 }, f.g);
    P.hover(bx, f, function (x) { var b = Math.max(0, Math.min(bins - 1, Math.floor((x - lo) / w))); return { html: k(lo + b * w) + ' to ' + k(lo + (b + 1) * w) + '<br>' + (h1[b] * 100).toFixed(1) + '% of futures', x: f.sx(lo + (b + 0.5) * w), y: f.sy(h1[b]) }; });

    var by = $('ft-mc'), pts = [], s = 0, s2 = 0, e = 1, xmax = Math.max(1.5, Math.log10(n)); for (i = 0; i < n; i++) { s += full[i]; s2 += full[i] * full[i]; if (i + 1 >= 5 && (Math.log10(i + 1) >= e * 0.02 + 0.69 || i === n - 1)) { var m = s / (i + 1), v = Math.sqrt(Math.max(0, s2 / (i + 1) - m * m) * (i + 1) / i); pts.push([Math.log10(i + 1), m, 1.96 * v / Math.sqrt(i + 1)]); while (Math.log10(i + 1) >= e * 0.02 + 0.69) e += 1; } }
    var far = Math.max.apply(null, pts.map(function (p) { return Math.abs(p[1] - mean) + p[2]; })) * 1.05 || 1, g = P.frame(by, { h: 270, x: [0.69, xmax], y: [mean - far, mean + far], m: { t: 34, l: 58 }, yn: 4, xTicks: [1, 2, 3, 4].filter(function (v) { return v <= xmax; }), xFmt: function (v) { return P.fmt(Math.pow(10, v)); }, yFmt: k, xLabel: 'futures simulated so far', yLabel: 'average profit', label: 'Running average of simulated profit' }), G = function (z) { return pts.map(function (p) { return [g.sx(p[0]), g.sy(p[1] + z * p[2])]; }); };
    P.el('path', { d: P.path(G(1).concat(G(-1).reverse())) + 'Z', fill: C.redMark, opacity: 0.18 }, g.g); P.el('path', { d: P.path(G(0)), fill: 'none', stroke: C.redMark, 'stroke-width': 2.5 }, g.g);

    S.out = { mean: mean, err: 1.96 * Math.sqrt(full.reduce(function (a, v) { return a + (v - mean) * (v - mean); }, 0) / (n - 1) / n), loss: loss, lossP: lossP, lo: q(sf, 0.05), hi: q(sf, 0.95), plo: q(sp, 0.05), phi: q(sp, 0.95), plugMean: profit(fe, one) };
    words(fe, k);
  }

  function words(fe, k) {
    var o = S.out, pc = function (v) { return v > 0 && v < 0.005 ? 'under 1%' : Math.round(v * 100) + '%'; }, b1 = S.ml.b, lo = b1 - 1.96 * S.se, hi = b1 + 1.96 * S.se, m = S.mean[1], pull = Math.abs(m - b1) > 0.35 * S.se;
    root.querySelector('.c-words').innerHTML = 'From ' + P.fmt(S.n) + ' customers, each extra $10 of fee cuts the odds of signing up by about <b class="t-blue">' + Math.round((1 - Math.exp(-b1)) * 100) + '%</b> (frequentist) or <b class="t-red">' + Math.round((1 - Math.exp(-m)) * 100) + '%</b> (Bayesian' + (pull ? ', pulled towards last year’s belief' : '') + '). At $' + fe + ', the campaign loses money in <b class="t-red">' + pc(o.loss) + '</b> of simulated futures. Treat the estimate as if it were exact and you would say ' + pc(o.lossP) + '.';
    $('ft-table').innerHTML = '<tr><th></th><th>Estimate of b</th><th>95% range</th><th>What the range means</th><th>Profit at $' + fe + ', middle 90%</th></tr>' +
      '<tr><td>Frequentist</td><td>' + b1.toFixed(3) + '</td><td>' + lo.toFixed(3) + ' to ' + hi.toFixed(3) + '</td><td>95% of ranges built this way contain the truth</td><td>' + k(o.plo) + ' to ' + k(o.phi) + ' with b held at its estimate</td></tr>' +
      '<tr><td>Bayesian</td><td>' + m.toFixed(3) + '</td><td>' + q(S.pb, 0.025).toFixed(3) + ' to ' + q(S.pb, 0.975).toFixed(3) + '</td><td>given the prior and the data, b is in here with 95% probability</td><td>' + k(o.lo) + ' to ' + k(o.hi) + ' with b drawn from its posterior</td></tr>';
  }
  window.FitLab = { mode: mode, metropolis: metropolis, bootstrap: bootstrap, collect: collect, logPost: logPost, state: function () { return S; }, truth: [A, B], profit: profit, sig: sig };
  P.fit(root, all);
})();
