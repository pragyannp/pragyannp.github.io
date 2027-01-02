/* portfolio.js: the mathematics of one portfolio, the same as in the project (noise.py, optimise.py, models.py), but in the browser.
   spread     eigenvalues and directions of a correlation matrix (Jacobi)
   law        the correction that the law of Marchenko and Pastur gives to every direction
   frontier   the critical line algorithm of Markowitz, from the largest return down to the smallest risk
   futures    days drawn from Student's t, in which all shares have their bad day together */
(function () {
  'use strict';
  var D = window.PNP_PORTFOLIO_DATA; if (!D) return;
  var YEAR = 252, AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', N = D.shares.length, sum = function (x) { var s = 0; for (var i = 0; i < x.length; i++) s += x[i]; return s; }, dot = function (a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  var kept = {};
  function open(text) { if (!kept[text]) { var c = [], k = 0, i, j; for (i = 0; i < N; i++) { c.push(new Float64Array(N)); c[i][i] = 1; } for (i = 0; i < N; i++) for (j = i + 1; j < N; j++) { c[i][j] = c[j][i] = (AB.indexOf(text[k]) * 64 + AB.indexOf(text[k + 1])) / 2000 - 1; k += 2; } kept[text] = c; } return kept[text]; }
  function cut(c, who) { return who.map(function (i) { return Float64Array.from(who, function (j) { return c[i][j]; }); }); }
  function times(A, x) { return A.map(function (row) { return dot(row, x); }); }
  function scaled(c, sd) { return c.map(function (row, i) { return Float64Array.from(row, function (v, j) { return v * sd[i] * sd[j]; }); }); }
  function variance(C, w) { return dot(w, times(C, w)); }

  // Eigenvalues from the largest down, and the direction that belongs to each of them
  function spread(A) {
    var n = A.length, a = A.map(function (r) { return Float64Array.from(r); }), v = a.map(function (_, i) { var r = new Float64Array(n); r[i] = 1; return r; }), i, j, k, round;
    for (round = 0; round < 60; round++) {
      var off = 0; for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) off += a[i][j] * a[i][j]; if (off < 1e-24) break;
      for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
        if (Math.abs(a[i][j]) < 1e-300) continue; var th = (a[j][j] - a[i][i]) / (2 * a[i][j]), t = (th < 0 ? -1 : 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c, x, y;
        for (k = 0; k < n; k++) { x = a[k][i]; y = a[k][j]; a[k][i] = c * x - s * y; a[k][j] = s * x + c * y; }
        for (k = 0; k < n; k++) { x = a[i][k]; y = a[j][k]; a[i][k] = c * x - s * y; a[j][k] = s * x + c * y; }
        for (k = 0; k < n; k++) { x = v[k][i]; y = v[k][j]; v[k][i] = c * x - s * y; v[k][j] = s * x + c * y; }
      }
    }
    var order = a.map(function (_, q) { return q; }).sort(function (p, q) { return a[q][q] - a[p][p]; });
    return { values: order.map(function (q) { return a[q][q]; }), ways: order.map(function (q) { return v.map(function (r) { return r[q]; }); }) };
  }

  // complex numbers as [real, imaginary]
  var mul = function (a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }, over = function (a, b) { var d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }, add = function (a, b) { return [a[0] + b[0], a[1] + b[1]]; }, size2 = function (a) { return a[0] * a[0] + a[1] * a[1]; }, half = function (a) { var m = Math.hypot(a[0], a[1]), r = Math.sqrt((m + a[0]) / 2), i = Math.sqrt((m - a[0]) / 2); return [r, a[1] < 0 ? -i : i]; };
  function edges(q, size) { size = size || 1; return [size * Math.pow(1 - Math.sqrt(q), 2), size * Math.pow(1 + Math.sqrt(q), 2)]; }
  function density(x, q, size) { var e = edges(q, size); return x <= e[0] || x >= e[1] ? 0 : Math.sqrt((e[1] - x) * (x - e[0])) / (2 * Math.PI * size * q * x); }
  function noiseOf(values, q) { var size = 1, count = -1; for (var r = 0; r < 50; r++) { var top = edges(q, size)[1], found = values.filter(function (v) { return v > top; }).length; if (found === count) break; count = found; if (count < values.length) size = sum(values.slice(count)) / (values.length - count); } return { size: size, signals: count, low: edges(q, size)[0], edge: edges(q, size)[1] }; }
  function law(c, days) {
    var n = c.length, q = n / days, s = spread(c), l = s.values, rq = Math.sqrt(q), low = l[n - 1], size = low / Math.pow(1 - rq, 2), high = low * Math.pow((1 + rq) / (1 - rq), 2);
    var fixed = l.map(function (v, k) {
      var z = [v, -1 / Math.sqrt(n)], st = [0, 0]; l.forEach(function (o, j) { if (j !== k) st = add(st, over([1, 0], [z[0] - o, z[1]])); }); st = [st[0] / n, st[1] / n];
      var a = mul(z, st), first = v / size2([1 - q + q * a[0], q * a[1]]), root = mul(half([z[0] - low, z[1]]), half([z[0] - high, z[1]])), pure = over([z[0] + size * (q - 1) - root[0], z[1] - root[1]], [2 * q * size * z[0], 2 * q * size * z[1]]), b = mul(z, pure);
      return first * Math.max(1, size * size2([1 - q + q * b[0], q * b[1]]) / v);
    });
    var out = c.map(function () { return new Float64Array(n); }), i, j, k; for (k = 0; k < n; k++) for (i = 0; i < n; i++) for (j = 0; j < n; j++) out[i][j] += fixed[k] * s.ways[k][i] * s.ways[k][j];
    var sd = out.map(function (r, m) { return Math.sqrt(r[m]); }); for (i = 0; i < n; i++) for (j = 0; j < n; j++) out[i][j] /= sd[i] * sd[j];
    return { corr: out, values: l, ways: s.ways };
  }

  // Gauss with a change of rows. B has one list for each right side
  function solve(A, B) {
    var n = A.length, a = A.map(function (r) { return Array.from(r); }), b = B.map(function (c) { return Array.from(c); }), i, j, k;
    for (i = 0; i < n; i++) { var p = i; for (k = i + 1; k < n; k++) if (Math.abs(a[k][i]) > Math.abs(a[p][i])) p = k; if (p !== i) { var t = a[i]; a[i] = a[p]; a[p] = t; b.forEach(function (c) { var u = c[i]; c[i] = c[p]; c[p] = u; }); } for (k = i + 1; k < n; k++) { var f = a[k][i] / a[i][i]; if (!f) continue; for (j = i; j < n; j++) a[k][j] -= f * a[i][j]; b.forEach(function (c) { c[k] -= f * c[i]; }); } }
    b.forEach(function (c) { for (i = n - 1; i >= 0; i--) { for (k = i + 1; k < n; k++) c[i] -= a[i][k] * c[k]; c[i] /= a[i][i]; } }); return b;
  }
  function careful(mean, C, days) { // Jorion: averages of the past are moved towards the return of the calmest portfolio
    var n = mean.length, m = mean.map(function (v) { return v / YEAR; }), daily = C.map(function (r) { return Array.from(r, function (v) { return v / YEAR; }); }), one = m.map(function () { return 1; }), x = solve(daily, [m, one]), goal = sum(x[0]) / sum(x[1]), gap = m.map(function (v) { return v - goal; }), move = (n + 2) / (n + 2 + days * dot(gap, solve(daily, [gap])[0]));
    return m.map(function (v) { return ((1 - move) * v + move * goal) * YEAR; });
  }

  function frontier(mu, C, cap) {
    var n = mu.length, i, j; cap = Math.max((cap || 1) * (1 + 1e-6), 1 / n + 1e-9); var m = mu.map(function (v, k) { return v + 1e-12 * (n - 1 - k); }), w = new Array(n).fill(0), left = 1, free = -1;
    m.map(function (_, k) { return k; }).sort(function (a, b) { return m[b] - m[a]; }).some(function (k) { w[k] = Math.min(cap, left); left -= w[k]; free = k; return left <= 1e-12; });
    var state = w.map(function (v) { return v >= cap - 1e-12 ? 1 : -1; }); state[free] = 0; var corners = [w.slice()], prices = [Infinity], price = Infinity;
    for (var turn = 0; turn < 20 * n; turn++) {
      var f = [], b = []; state.forEach(function (s, k) { (s ? b : f).push(k); }); var fixed = state.map(function (s) { return s === 1 ? cap : 0; }), held = f.map(function (k) { return sum(b.map(function (o) { return C[k][o] * fixed[o]; })); });
      var x = solve(f.map(function (k) { return f.map(function (o) { return C[k][o]; }); }), [f.map(function (k) { return m[k]; }), f.map(function () { return 1; }), held]), one = sum(x[1]), g0 = (1 - sum(fixed) + sum(x[2])) / one, g1 = -sum(x[0]) / one, p = f.map(function (_, k) { return g0 * x[1][k] - x[2][k]; }), slope = f.map(function (_, k) { return x[0][k] + g1 * x[1][k]; }), best = 0, who = -1, to = 0, limit = isFinite(price) ? price * (1 - 1e-10) : Infinity;
      f.forEach(function (k, h) { if (Math.abs(slope[h]) > 1e-15) { var at = ((slope[h] > 0 ? 0 : cap) - p[h]) / slope[h]; if (best < at && at < limit) { best = at; who = k; to = slope[h] > 0 ? -1 : 1; } } });
      var most = 0, goes = -1; b.forEach(function (k) { var c0 = sum(f.map(function (o, h) { return C[k][o] * p[h]; })) + sum(b.map(function (o) { return C[k][o] * fixed[o]; })) - g0, c1 = sum(f.map(function (o, h) { return C[k][o] * slope[h]; })) - m[k] - g1, at = -c0 / c1; if ((state[k] === -1 ? c1 > 0 : c1 < 0) && at < limit && at > 0 && at > most) { most = at; goes = k; } });
      if (most > best) { best = most; who = goes; to = 0; }
      w = fixed.slice(); f.forEach(function (k, h) { w[k] = p[h] + best * slope[h]; }); corners.push(w.map(function (v) { return Math.max(0, Math.min(cap, v)); })); prices.push(best);
      if (who < 0) break; state[who] = to; price = best; if (state.indexOf(0) < 0) break;
    }
    return { corners: corners, prices: prices };
  }
  function tangent(f, mu, C, rf) {
    var last = f.corners[f.corners.length - 1]; if (mu.every(function (v) { return v <= rf; })) return last;
    var gain = f.corners.map(function (w) { return dot(w, mu); }), risk = f.corners.map(function (w) { return variance(C, w); });
    for (var i = 1; i < f.prices.length - 1; i++) { var high = f.prices[i], low = f.prices[i + 1], k = (gain[i] - gain[i + 1]) / (high - low), m = gain[i + 1] - k * low, s = risk[i + 1] - k * low * low, at = m > rf ? s / (m - rf) : Infinity; if (i === 1 && at >= high) return f.corners[1]; if (low <= at && at <= high) { var u = (high - at) / (high - low); return f.corners[i].map(function (v, j) { return (1 - u) * v + u * f.corners[i + 1][j]; }); } }
    var best = 0; gain.forEach(function (g, j) { if ((g - rf) / Math.sqrt(risk[j]) > (gain[best] - rf) / Math.sqrt(risk[best])) best = j; }); return f.corners[best];
  }
  function curve(f, mu, C, points) { var out = []; for (var i = 0; i < f.corners.length - 1; i++) for (var k = 0; k < points; k++) { var u = k / points, w = f.corners[i].map(function (v, j) { return (1 - u) * v + u * f.corners[i + 1][j]; }); out.push([Math.sqrt(variance(C, w)), dot(w, mu)]); } var l = f.corners[f.corners.length - 1]; out.push([Math.sqrt(variance(C, l)), dot(l, mu)]); return out; }
  function equalRisk(C) { var n = C.length, w = C.map(function (r, i) { return 1 / Math.sqrt(r[i]); }); for (var q = 0; q < 500; q++) { var far = 0; for (var i = 0; i < n; i++) { var o = dot(C[i], w) - C[i][i] * w[i], v = (-o + Math.sqrt(o * o + 4 * C[i][i] / n)) / (2 * C[i][i]); far = Math.max(far, Math.abs(v - w[i])); w[i] = v; } if (far < 1e-10) break; } var s = sum(w); return w.map(function (v) { return v / s; }); }
  function calmWithShorts(C) { var x = solve(C, [C.map(function () { return 1; })])[0], s = sum(x); return x.map(function (v) { return v / s; }); }
  // With short sales the best ratio is one line of algebra. It exists only when the calmest portfolio earns more than the riskless rate
  function bestWithShorts(mu, C, rf) { var x = solve(C, [mu.map(function (v) { return v - rf; })])[0], s = sum(x); return s > 1e-9 ? x.map(function (v) { return v / s; }) : calmWithShorts(C); }

  function dice(seed) { var a = seed >>> 0; return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function bell(u) { var keep = null; return function () { if (keep !== null) { var k = keep; keep = null; return k; } var r = Math.sqrt(-2 * Math.log(1 - u())), a = 2 * Math.PI * u(); keep = r * Math.sin(a); return r * Math.cos(a); }; }
  // What 100 rupees become. Gives back the value of every path after every week, and the end of the year
  function futures(mean, C, w, paths, seed) {
    var n = w.length, L = C.map(function () { return new Float64Array(n); }), i, j, k, u = dice(seed || 7), z = bell(u), out = []; for (i = 0; i < n; i++) for (j = 0; j <= i; j++) { var s = C[i][j] / YEAR; for (k = 0; k < j; k++) s -= L[i][k] * L[j][k]; L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-14)) : s / L[j][j]; }
    var m = mean.map(function (v) { return v / YEAR; }), e = new Float64Array(n); for (var p = 0; p < paths; p++) { var held = Float64Array.from(w), line = new Float32Array(53); line[0] = 1; for (var d = 1; d <= YEAR; d++) { var chi = 0, total = 0; for (k = 0; k < 4; k++) { var g = z(); chi += g * g; } var big = Math.sqrt(2 / chi); for (k = 0; k < n; k++) e[k] = z() * big; for (i = 0; i < n; i++) { var x = 0; for (k = 0; k <= i; k++) x += L[i][k] * e[k]; held[i] *= Math.max(1 + m[i] + x, 0.01); total += held[i]; } line[Math.round(d * 52 / YEAR)] = total; } out.push(line); }
    return out;
  }
  function limits(ends) { var x = Array.from(ends).sort(function (a, b) { return a - b; }), at = 0.05 * (x.length - 1), i = Math.floor(at), v = x[i] + (at - i) * (x[Math.min(x.length - 1, i + 1)] - x[i]), bad = x.filter(function (e) { return e <= v; }); return { border: v, mean: sum(bad) / bad.length, middle: x[x.length >> 1], lose: x.filter(function (e) { return e < 1; }).length / x.length, sorted: x }; }

  // Everything about one choice. ask = { evening, days, who, cap, shorts, clean, goal }
  function build(ask) {
    var e = D.evenings.filter(function (v) { return v.year === ask.evening; })[0], p = e.past[ask.days], who = ask.who, take = function (x) { return who.map(function (i) { return x[i]; }); }, sd = take(p.sd), seen = cut(open(p.corr), who), even = cut(open(p.even), who), plain = scaled(seen, sd), l = law(even, ask.days), good = scaled(l.corr, sd), level = sum(plain.map(sum)) / sum(good.map(sum)); good = good.map(function (r) { return r.map(function (v) { return v * level; }); });
    var cov = ask.clean ? good : plain, mean = careful(take(p.mean), cov, ask.days), f = frontier(mean, cov, ask.cap), w = ask.goal === 'equal shares' ? who.map(function () { return 1 / who.length; }) : ask.goal === 'equal risk' ? equalRisk(cov) : ask.goal === 'smallest risk' ? ask.shorts ? calmWithShorts(cov) : f.corners[f.corners.length - 1] : ask.shorts ? bestWithShorts(mean, cov, D.free) : tangent(f, mean, cov, D.free);
    var after = scaled(cut(open(e.next.corr), who), take(e.next.sd));
    return { ask: ask, evening: e, plain: plain, good: good, cov: cov, sd: sd, mean: mean, seen: take(p.mean), f: f, w: w, risk: Math.sqrt(variance(cov, w)), gain: dot(w, mean), came: Math.sqrt(variance(after, w)), after: after, grew: dot(w, take(e.next.grew)), law: l, next: cut(open(e.next.corr), who), noise: noiseOf(l.values, who.length / ask.days), raw: take(p.beta), error: take(p.error), market: p.market, parts: w.map(function (v, i) { return v * dot(cov[i], w) / variance(cov, w); }) };
  }
  window.PNP_PORTFOLIO = { D: D, build: build, spread: spread, law: law, cut: cut, open: open, scaled: scaled, frontier: frontier, tangent: tangent, curve: curve, equalRisk: equalRisk, calmWithShorts: calmWithShorts, bestWithShorts: bestWithShorts, careful: careful, variance: variance, edges: edges, density: density, noiseOf: noiseOf, futures: futures, limits: limits, dice: dice, bell: bell, sum: sum, dot: dot };
})();
