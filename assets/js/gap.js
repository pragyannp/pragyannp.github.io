/* gap.js: the mathematics of a gap between two twins, the same as in the project (spring.py and service.py), but in the browser.
   band       where to open and to close when the gap is a spring (Bertram 2010), and what a year brings
   look       how wide the gap can get in the next month, from the nine slopes that the web service uses
   pair       an invented pair of twins: a walk, a spring and the accident of the closing price */
(function () {
  'use strict';
  var D = window.PNP_GAP_DATA; if (!D) return;

  // erfi(x) = 2/sqrt(pi) * sum of x^(2n+1) / (n! (2n+1)). All terms are positive, so nothing cancels
  function erfi(x) { var a = Math.abs(x), t = a, sum = a, n = 0; while (t > sum * 1e-17 && n < 400) { n++; t *= a * a / n; sum += t / (2 * n + 1); } return (x < 0 ? -1 : 1) * 1.1283791670955126 * sum; }
  function round(a, pull, noise) { return Math.PI / pull * 2 * erfi(a * Math.sqrt(pull) / noise); } // years from -a to a and back
  function band(half, stretch, cost) {
    var pull = 12 * Math.LN2 / half, noise = stretch * Math.sqrt(2 * pull), low = cost / 2, earn = function (a) { return (2 * a - cost) / round(a, pull, noise); }, best = 0, step = 4 * stretch / 400, i;
    for (i = 1; i <= 400; i++) if (!best || earn(low + i * step) > earn(best)) best = low + i * step;
    var a = Math.max(low + 1e-6 * stretch, best - step), b = best + step, g = 0.6180339887498949;
    for (i = 0; i < 80; i++) { var c = b - g * (b - a), d = a + g * (b - a); if (earn(c) > earn(d)) b = d; else a = c; }
    a = (a + b) / 2; return { open: a, year: 2 * earn(a), sharpe: Math.sqrt(pull / 2), rounds: 1 / round(a, pull, noise), pull: pull, noise: noise };
  }

  var KIND = ['close twins', 'middling twins', 'distant twins'], mean = function (x) { return x.reduce(function (s, v) { return s + Math.abs(v); }, 0) / x.length; };
  var kindOf = function (tight) { return KIND[(tight >= D.edges[0]) + (tight >= D.edges[1])]; };
  // lately: the mean size of the last gap, of three and of twelve, against the usual distance. mood: the same for the whole market
  function half(tight, lately, mood, lastDay, wilder, market) {
    tight = Math.max(tight, 1e-3); var m = Math.log(mood + 0.05), x = [Math.log(tight)].concat(lately.map(function (v) { return Math.log(v + 0.05); }), [m, m, m, Math.log(Math.abs(lastDay) / tight + 0.05), Math.log(wilder)]);
    return Math.exp(x.reduce(function (s, v, i) { return s + v * D.slopes[i]; }, D.constant)) * tight * (D.factor[market] || D.factor.other);
  }
  function look(gaps, lastDay, market, mood, wilder) {
    var n = gaps.length, mid = gaps.reduce(function (a, b) { return a + b; }, 0) / n, tight = Math.max(1e-3, Math.sqrt(gaps.reduce(function (a, b) { return a + (b - mid) * (b - mid); }, 0) / (n - 1))), kind = kindOf(tight), noise = D.back[kind] * lastDay;
    var h = half(tight, [1, 3, 12].map(function (k) { return mean(gaps.slice(-k)) / tight; }), mood, lastDay, wilder, market); return { kind: kind, tight: tight, noise: noise, low: -h - noise, high: h - noise };
  }

  // Now and then a payout or a tax arrives on another day than for the twin, so the walk has more large steps than a bell curve
  function normal(u) { return Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u()); }
  function heavy(u) { var s = 0; for (var i = 0; i < 4; i++) { var z = normal(u); s += z * z; } return normal(u) / Math.sqrt(s / 4) / Math.SQRT2; } // Student's t with four degrees, variance 1
  function pair(u, months) {
    var c = D.close, level = 0, s = c.stretch * normal(u), e = c.accident * normal(u), before = 0, at = [0], gaps = [], last = 0;
    for (var i = 0; i < months; i++) { level += c.wander * heavy(u); s = s * c.stays + c.stretch * Math.sqrt(1 - c.stays * c.stays) * normal(u); var the = c.accident * normal(u), now = level + s + the; gaps.push(now - (i ? before : s + e)); last = i === months - 2 ? the - c.accident * normal(u) : last; before = now; at.push(now); }
    return { gaps: gaps, lastDay: last };
  }
  window.PNP_GAP = { D: D, band: band, look: look, half: half, pair: pair, kindOf: kindOf, normal: normal, erfi: erfi };
})();
