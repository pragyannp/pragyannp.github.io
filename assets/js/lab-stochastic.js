/* lab-stochastic.js: five ways to write down how data is generated, simulated week by week.
   For switching regimes it runs a Hamilton filter on the visible path, for a wandering trend
   a Kalman filter, using only what was known at each date. */
(function () {
  'use strict';
  var root = document.querySelector('[data-live="stochastic"]');
  if (!root) return;
  var P = window.PNP, BLUE = PNP.C.blueMark, RED = PNP.C.redMark, INK = PNP.C.ink, T = 260, dt = 1 / 52, MANY = 4000, seed = 11, kind = 'regime';
  var $ = function (i) { return document.getElementById(i); }, yr = function (v) { return (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v) + ' a year'; }, plain = function (v) { return String(v); }, years = function (v) { return v.toFixed(2).replace(/0$/, '') + ' years'; };
  var SET = {
    brown: [['Trend, μ', -10, 15, 1, 5, yr], ['Noise, σ', 2, 30, 1, 12, plain], null],
    ou: [['Level it returns to, θ', 60, 160, 5, 130, plain], ['Noise, σ', 2, 40, 1, 16, plain], ['Strength of the pull, κ', 0.1, 4, 0.1, 0.8, function (v) { return v.toFixed(1); }]],
    jump: [['Jumps a year, λ', 0, 3, 0.25, 0.5, plain], ['Noise, σ', 2, 30, 1, 8, plain], ['Average jump', -40, 20, 2, -22, plain]],
    regime: [['Calm spells last', 0.5, 5, 0.25, 2, years], ['Stress lasts', 0.1, 2, 0.1, 0.6, years], ['Noise in stress', 8, 50, 1, 28, plain]],
    drift: [['Trend today, μ₀', -10, 15, 1, 6, yr], ['Noise, σ', 2, 30, 1, 10, plain], ['How far the trend wanders, η', 0, 30, 1, 12, plain]]
  };
  var CALM = { mu: 8, sd: 8 }, STRESS = -25;

  // One path. Returns the level each week and the hidden state (regime or trend)
  function path(k, v, u) {
    var x = 100, X = [100], H = [], sq = Math.sqrt(dt), i;
    var s = k === 'regime' ? 0 : k === 'drift' ? v[0] : 0;
    for (i = 1; i <= T; i++) {
      if (k === 'brown') x += v[0] * dt + v[1] * sq * u.normal();
      else if (k === 'ou') { var e = Math.exp(-v[2] * dt); x = v[0] + (x - v[0]) * e + v[1] * Math.sqrt((1 - e * e) / (2 * v[2])) * u.normal(); }
      else if (k === 'jump') { x += 5 * dt + v[1] * sq * u.normal(); var n = 0, q = u(), p = Math.exp(-v[0] * dt), acc = p; while (q > acc && n < 9) { n += 1; p *= v[0] * dt / n; acc += p; } for (var j = 0; j < n; j++) x += v[2] + 5 * u.normal(); }
      else if (k === 'regime') { if (u() < 1 - Math.exp(-dt / (s ? v[1] : v[0]))) s = 1 - s; x += (s ? STRESS : CALM.mu) * dt + (s ? v[2] : CALM.sd) * sq * u.normal(); }
      else { s += v[2] * sq * u.normal(); x += s * dt + v[1] * sq * u.normal(); }
      X.push(x); H.push(s);
    }
    return { X: X, H: H };
  }
  function mean(k, v, t) { return k === 'brown' ? 100 + v[0] * t : k === 'ou' ? v[0] + (100 - v[0]) * Math.exp(-v[2] * t) : k === 'jump' ? 100 + (5 + v[0] * v[2]) * t : k === 'drift' ? 100 + v[0] * t : null; }

  function hamilton(X, v) { // chance of stress, given the path so far
    var a = 1 - Math.exp(-dt / v[0]), b = 1 - Math.exp(-dt / v[1]), p = 0, out = [], sq = Math.sqrt(dt);
    for (var i = 1; i < X.length; i++) {
      var r = X[i] - X[i - 1], pr = p * (1 - b) + (1 - p) * a;
      var f1 = P.phi((r - STRESS * dt) / (v[2] * sq)) / v[2], f0 = P.phi((r - CALM.mu * dt) / (CALM.sd * sq)) / CALM.sd;
      p = pr * f1 / (pr * f1 + (1 - pr) * f0); out.push(p);
    }
    return out;
  }
  function kalman(X, v) { // best estimate of the hidden trend, with its error
    var m = v[0], V = 0, out = [];
    for (var i = 1; i < X.length; i++) { V += v[2] * v[2] * dt; var r = X[i] - X[i - 1], S = V * dt * dt + v[1] * v[1] * dt, K = V * dt / S; m += K * (r - m * dt); V *= 1 - K * dt; out.push([m, Math.sqrt(V)]); }
    return out;
  }
  window.Stochastic = { path: path, mean: mean, hamilton: hamilton, kalman: kalman, T: T, dt: dt };

  var get = [1, 2, 3].map(function (i) { var x = $('sx-' + i); x.addEventListener('input', function () { label(i); cancelAnimationFrame(wait); wait = requestAnimationFrame(draw); }); return x; }), wait = 0;
  function label(i) { var s = SET[kind][i - 1]; if (s) document.querySelector('output[for="sx-' + i + '"]').textContent = s[5](+get[i - 1].value); }
  function setup() {
    root.dataset.kind = kind;
    SET[kind].forEach(function (s, i) { var x = get[i], box = x.parentNode; box.hidden = !s; if (!s) return; box.querySelector('label span').textContent = s[0]; x.min = s[1]; x.max = s[2]; x.step = s[3]; x.value = s[4]; label(i + 1); });
    root.querySelectorAll('[data-for]').forEach(function (n) { n.hidden = n.dataset.for !== kind; });
  }
  P.segmented(root.querySelector('.seg'), function (k) { kind = k; setup(); draw(); });
  $('sx-go').addEventListener('click', function () { seed = (seed * 48271) % 2147483647; draw(); });

  function draw() {
    var v = get.map(function (x) { return +x.value; }), u = P.rng(seed), mine = path(kind, v, u), cols = [], ends = [], show = [], i, j;
    if (kind === 'regime') for (i = 0; i < 40 && !(stressShare(mine) > 0.1 && stressShare(mine) < 0.6); i++) mine = path(kind, v, u); // show a path that visits both states
    for (j = 0; j <= 52; j++) cols.push([]);
    for (i = 0; i < MANY; i++) { var p = path(kind, v, u).X; if (i < 60) show.push(p); for (j = 0; j <= 52; j++) cols[j].push(p[j * 5]); ends.push(p[T]); }
    var band = cols.map(function (c) { c.sort(function (a, b) { return a - b; }); return [c[Math.floor(0.05 * (c.length - 1))], c[Math.ceil(0.95 * (c.length - 1))]]; });
    var lo = Math.min.apply(null, band.map(function (b) { return b[0]; }).concat(mine.X)), hi = Math.max.apply(null, band.map(function (b) { return b[1]; }).concat(mine.X)), pad = (hi - lo) * 0.12; lo = Math.floor((lo - pad) / 10) * 10; hi = Math.ceil((hi + pad) / 10) * 10;
    var box = $('sx-paths'), f = P.frame(box, { h: 330, x: [0, 5], y: [lo, hi], xFmt: function (t) { return t + 'y'; }, xLabel: 'years ahead', label: 'Simulated paths' });
    if (kind === 'regime') shade(f, mine.H);
    var clip = function (y) { return f.sy(Math.max(lo, Math.min(hi, y))); }, win = P.el('clipPath', { id: 'sx-win' }, f.svg), gp = P.el('g', { fill: 'none', stroke: INK, 'stroke-width': 0.8, opacity: 0.15, 'clip-path': 'url(#sx-win)' }, f.g);
    P.el('rect', { x: f.m.l, y: f.m.t, width: f.w - f.m.l - f.m.r, height: f.h - f.m.t - f.m.b }, win);
    show.forEach(function (p) { P.el('path', { d: P.path(p.filter(function (_, k) { return k % 2 === 0; }).map(function (y, k) { return [f.sx(k * 2 * dt), f.sy(y)]; })) }, gp); });
    var up = band.map(function (b, k) { return [f.sx(k * 5 * dt), clip(b[1])]; }), dn = band.map(function (b, k) { return [f.sx(k * 5 * dt), clip(b[0])]; });
    P.el('path', { d: P.path(up.concat(dn.slice().reverse())) + 'Z', fill: BLUE, opacity: 0.1 }, f.g);
    if (mean(kind, v, 1) !== null) { var M = []; for (i = 0; i <= 100; i++) M.push([f.sx(i / 20), clip(mean(kind, v, i / 20))]); P.el('path', { d: P.path(M), fill: 'none', stroke: INK, 'stroke-width': 2, 'stroke-dasharray': '6 4' }, f.g); }
    P.el('path', { d: P.path(mine.X.map(function (y, k) { return [f.sx(k * dt), clip(y)]; })), fill: 'none', stroke: BLUE, 'stroke-width': 2.4 }, f.g);
    P.hover(box, f, function (t) { var k = Math.max(0, Math.min(52, Math.round(t / dt / 5))), b = band[k]; return { html: 'Year ' + (k * 5 * dt).toFixed(1) + '<br>This path: <b>' + mine.X[k * 5].toFixed(0) + '</b><br>90% of paths: ' + b[0].toFixed(0) + ' to ' + b[1].toFixed(0), x: f.sx(k * 5 * dt), y: clip(mine.X[k * 5]) }; });

    hidden(v, mine); histogram(ends, v);
  }
  var stressShare = function (p) { return p.H.reduce(function (a, b) { return a + b; }, 0) / p.H.length; };
  function shade(f, H) { for (var i = 0; i < H.length; i++) if (H[i] === 1) { var s = i; while (i < H.length && H[i] === 1) i++; P.el('rect', { x: f.sx(s * dt), y: f.m.t, width: f.sx(i * dt) - f.sx(s * dt), height: f.h - f.m.b - f.m.t, fill: RED, opacity: 0.16 }, f.g); } }

  function hidden(v, mine) {
    var on = kind === 'regime' || kind === 'drift'; $('sx-filter-box').hidden = !on; if (!on) return;
    var t = mine.H.map(function (_, i) { return (i + 1) * dt; }), f, box = $('sx-filter');
    if (kind === 'regime') {
      $('sx-filter-h').textContent = 'What a model could have known, week by week'; $('sx-filter-p').textContent = 'Red bands are the stress periods, which nobody can see. The line is the chance of stress worked out from the blue path up to that week, by a Hamilton filter.';
      var p = hamilton(mine.X, v); f = P.frame(box, { h: 210, x: [0, 5], y: [0, 1], yTicks: [0, 0.5, 1], xFmt: function (q) { return q + 'y'; }, yFmt: function (q) { return Math.round(q * 100) + '%'; }, xLabel: 'years', label: 'Filtered chance of stress' });
      shade(f, mine.H); P.el('path', { d: P.path(p.map(function (q, i) { return [f.sx(t[i]), f.sy(q)]; })), fill: 'none', stroke: INK, 'stroke-width': 2 }, f.g);
      P.hover(box, f, function (x) { var i = Math.max(0, Math.min(T - 1, Math.round(x / dt) - 1)); return { html: 'Year ' + t[i].toFixed(1) + '<br>Chance of stress: <b>' + Math.round(p[i] * 100) + '%</b><br>In truth: ' + (mine.H[i] ? 'stress' : 'calm'), x: f.sx(t[i]), y: f.sy(p[i]) }; });
    } else {
      $('sx-filter-h').textContent = 'Finding a trend that moves'; $('sx-filter-p').textContent = 'The black line is the true trend, which nobody can see. The blue line is the best estimate from the path so far, by a Kalman filter, with its 90% band.';
      var k = kalman(mine.X, v), ys = mine.H.concat(k.map(function (q) { return q[0] + 1.645 * q[1]; }), k.map(function (q) { return q[0] - 1.645 * q[1]; })), lo = Math.floor(Math.min.apply(null, ys) / 10) * 10, hi = Math.ceil(Math.max.apply(null, ys) / 10) * 10; if (hi === lo) hi += 10;
      f = P.frame(box, { h: 240, x: [0, 5], y: [lo, hi], xFmt: function (q) { return q + 'y'; }, xLabel: 'years', yn: 4, label: 'True trend and its estimate' });
      var L = function (g) { return k.map(function (q, i) { return [f.sx(t[i]), f.sy(g(q))]; }); };
      P.el('path', { d: P.path(L(function (q) { return q[0] + 1.645 * q[1]; }).concat(L(function (q) { return q[0] - 1.645 * q[1]; }).reverse())) + 'Z', fill: BLUE, opacity: 0.14 }, f.g);
      P.el('path', { d: P.path(L(function (q) { return q[0]; })), fill: 'none', stroke: BLUE, 'stroke-width': 2.4 }, f.g); P.el('path', { d: P.path(mine.H.map(function (q, i) { return [f.sx(t[i]), f.sy(q)]; })), fill: 'none', stroke: INK, 'stroke-width': 2 }, f.g);
    }
  }
  function histogram(ends, v) {
    var n = ends.length, m = ends.reduce(function (a, b) { return a + b; }, 0) / n, sd = Math.sqrt(ends.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / n), sk = ends.reduce(function (a, b) { return a + Math.pow((b - m) / sd, 3); }, 0) / n;
    var lo = m - 4 * sd, hi = m + 4 * sd, B = 48, w = (hi - lo) / B, c = new Array(B).fill(0), i; ends.forEach(function (e) { var j = Math.floor((e - lo) / w); if (j >= 0 && j < B) c[j] += 1 / n * 100; });
    var bell = function (x) { return 100 * w * P.phi((x - m) / sd) / sd; }, f = P.frame($('sx-end'), { h: 230, x: [lo, hi], y: [0, Math.max(Math.max.apply(null, c), bell(m)) * 1.12], yn: 4, xFmt: function (q) { return q.toFixed(0); }, yFmt: function (q) { return q + '%'; }, xLabel: 'index after five years', label: 'Distribution after five years' });
    c.forEach(function (q, j) { if (q) P.el('rect', { x: f.sx(lo + j * w) + 0.75, width: Math.max(1, f.sx(lo + w) - f.sx(lo) - 1.5), y: f.sy(q), height: f.sy(0) - f.sy(q), fill: BLUE, opacity: 0.75 }, f.g); });
    var g = []; for (i = 0; i <= 120; i++) { var x = lo + (hi - lo) * i / 120; g.push([f.sx(x), f.sy(bell(x))]); } P.el('path', { d: P.path(g), fill: 'none', stroke: INK, 'stroke-width': 2, 'stroke-dasharray': '5 4' }, f.g);
    var low = ends.filter(function (e) { return e < 80; }).length / n, chance = low < 0.005 ? 'under 1%' : Math.round(low * 100) + '%';
    var SAY = {
      brown: 'The rules never change, and the uncertainty grows with the square root of time.',
      ou: 'Shocks fade. Half of any gap to ' + v[0] + ' closes in ' + (Math.LN2 / v[2]).toFixed(1) + ' years, so the far future is easier to bound than under a trend.',
      jump: 'Most weeks look ordinary. The rare week does the damage, and a bell curve fitted to the quiet weeks would never see it coming.',
      regime: 'Two worlds take turns, and the data doesn’t say which one you are in. The best you can have is a probability that updates every week.',
      drift: 'The rule itself is moving. A model fitted once, on all the history, would average over trends that no longer exist.'
    };
    root.querySelector('.c-words').innerHTML = SAY[kind] + ' The chance of ending below 80 is <b>' + chance + '</b>' + (Math.abs(sk) > 0.25 ? ', and the losses have the longer tail' .replace('losses', sk < 0 ? 'losses' : 'gains') : '') + '.';
  }
  setup(); P.fit(root, draw);
})();
