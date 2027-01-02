/* cascade.js: the model of the project in the browser, the same mathematics as in model.py, margins.py and copulas.py.
   evening(k)          one of three evenings, made ready (quantile functions, correlations, variances)
   press(e, hits, n)   n possible weeks after the securities in hits have moved by so many percent
   days(...)           one path for each row of random numbers: the copula for a day, the network for the variances of the next one
   pair                two securities and one of three copulas: density, conditional chance and conditional quantile */
(function () {
  'use strict';
  var D = window.PNP_CASCADE_DATA; if (!D) return;
  var log = Math.log, exp = Math.exp, sqrt = Math.sqrt, abs = Math.abs;

  // ---------- distributions ----------
  var G = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  function gammaln(x) { if (x < 0.5) return log(Math.PI / abs(Math.sin(Math.PI * x))) - gammaln(1 - x); x -= 1; var a = 0.99999999999980993, t = x + 7.5, i; for (i = 0; i < 8; i++) a += G[i] / (x + i + 1); return 0.5 * log(2 * Math.PI) + (x + 0.5) * log(t) - t + log(a); }
  // the incomplete beta function by Lentz's continued fraction
  function beta(a, b, x) {
    if (x <= 0) return 0; if (x >= 1) return 1; if (x > (a + 1) / (a + b + 2)) return 1 - beta(b, a, 1 - x);
    var tiny = 1e-300, c = 1, d = 1 - (a + b) * x / (a + 1), h, m, k, step; d = 1 / (abs(d) < tiny ? tiny : d); h = d;
    for (m = 1; m < 400; m++) { k = m * (b - m) * x / ((a + 2 * m - 1) * (a + 2 * m)); d = 1 + k * d; d = 1 / (abs(d) < tiny ? tiny : d); c = 1 + k / c; if (abs(c) < tiny) c = tiny; h *= d * c; k = -(a + m) * (a + b + m) * x / ((a + 2 * m) * (a + 2 * m + 1)); d = 1 + k * d; d = 1 / (abs(d) < tiny ? tiny : d); c = 1 + k / c; if (abs(c) < tiny) c = tiny; step = d * c; h *= step; if (abs(step - 1) < 1e-15) break; }
    return exp(gammaln(a + b) - gammaln(a) - gammaln(b) + a * log(x) + b * log(1 - x)) * h / a;
  }
  function tcdf(x, nu) { var p = 0.5 * beta(nu / 2, 0.5, nu / (nu + x * x)); return x < 0 ? p : 1 - p; }
  function phi(x) { return 0.3989422804014327 * exp(-x * x / 2); }
  function low(x) { // P(Z < -x) for x >= 0
    if (x < 3) { var t = x, s = x, k = 1; while (abs(t) > 1e-17 * abs(s) && k < 200) { k += 2; t *= x * x / k; s += t; } return 0.5 - phi(x) * s; }
    var f = 0, i; for (i = 60; i > 0; i--) f = i / (x + f); return phi(x) / (x + f);
  }
  function cdf(x) { return x < 0 ? low(-x) : 1 - low(x); }
  // the start is Acklam's, and two steps of Halley make it exact
  function ppf(p) {
    if (p > 0.5) return -ppf(1 - p); var q, r, x, i, e, u;
    if (p < 0.02425) { q = sqrt(-2 * log(p)); x = (((((-0.007784894002430293 * q - 0.3223964580411365) * q - 2.400758277161838) * q - 2.549732539343734) * q + 4.374664141464968) * q + 2.938163982698783) / ((((0.007784695709041462 * q + 0.3224671290700398) * q + 2.445134137142996) * q + 3.754408661907416) * q + 1); }
    else { q = p - 0.5; r = q * q; x = (((((-39.69683028665376 * r + 220.9460984245205) * r - 275.9285104469687) * r + 138.357751867269) * r - 30.66479806614716) * r + 2.506628277459239) * q / (((((-54.47609879822406 * r + 161.5858368580409) * r - 155.6989798598866) * r + 66.80131188771972) * r - 13.28068155288572) * r + 1); }
    for (i = 0; i < 2; i++) { e = cdf(x) - p; u = e / phi(x); x -= u / (1 + x * u / 2); } return x;
  }
  function find(a, x) { var l = 0, h = a.length - 1, m; if (x <= a[0]) return 0; if (x >= a[h]) return h - 1; while (h - l > 1) { m = (l + h) >> 1; if (a[m] > x) h = m; else l = m; } return l; }
  function interp(x, a, b) { if (x <= a[0]) return b[0]; var n = a.length - 1; if (x >= a[n]) return b[n]; var i = find(a, x), w = a[i + 1] - a[i]; return w > 0 ? b[i] + (b[i + 1] - b[i]) * (x - a[i]) / w : b[i + 1]; }
  // Student's quantile, read backwards from a table and then made exact
  var tables = {};
  function tppf(p, nu) {
    var T = tables[nu]; if (!T) { T = tables[nu] = { x: [], y: [] }; for (var s = -9; s <= 9.0001; s += 0.03) { var v = Math.sinh(s); T.x.push(v); var c = tcdf(v, nu); T.y.push(log(c) - log(tcdf(-v, nu))); } }
    var x = interp(log(p) - log(1 - p), T.y, T.x), k = exp(gammaln((nu + 1) / 2) - gammaln(nu / 2)) / sqrt(nu * Math.PI), i; for (i = 0; i < 3; i++) { var f = k * Math.pow(1 + x * x / nu, -(nu + 1) / 2), e = x < 0 ? tcdf(x, nu) - p : (1 - p) - tcdf(-x, nu); if (!(f > 1e-280)) break; x -= e / f; } return x;
  }

  // ---------- the quantile function of a security: four numbers, sorted so that it can only rise ----------
  var LOGIT = [], GRID = [], W = [], LOW = log(1e-8) - log(1 - 1e-8); (function () { for (var i = 0; i <= 4000; i++) { var l = LOW * (1 - i / 2000), u = 1 / (1 + exp(-l)); LOGIT.push(l); GRID.push(u); W.push(i > 2000 ? 0 : ppf(u)); } for (i = 2001; i <= 4000; i++) W[i] = -W[4000 - i]; })();
  function margin(c) {
    var q = W.map(function (w) { return c[0] + c[1] * w + c[2] * (w * w - 1) + c[3] * (w * w * w - 3 * w); }), n = q.length, order = q.map(function (v, i) { return i; }).sort(function (a, b) { return q[a] - q[b] || a - b; }), rising = order.every(function (o, i) { return o === i; });
    if (!rising) { var mass = GRID.map(function (u, i) { return (i < n - 1 ? (u + GRID[i + 1]) / 2 : 1) - (i ? (GRID[i - 1] + u) / 2 : 0); }), sum = 0, place = [], sorted = []; order.forEach(function (o) { sum += mass[o]; place.push(sum - mass[o] / 2); sorted.push(q[o]); }); var top = -Infinity; q = GRID.map(function (u) { return (top = Math.max(top, interp(u, place, sorted))); }); }
    return { q: q, ppf: function (u) { u = Math.min(1 - 1e-8, Math.max(1e-8, u)); return interp(log(u) - log(1 - u), LOGIT, q); }, cdf: function (x) { return Math.min(1 - 1e-8, Math.max(1e-8, 1 / (1 + exp(-interp(x, q, LOGIT))))); } };
  }

  // ---------- an evening ----------
  var N = D.names.length, TOP = Math.asinh(2e3), CELLS = 6000, STEP = 2 * TOP / CELLS, ready = [], shared = {};
  function square(rows) { var A = new Float64Array(N * N); rows.forEach(function (r, i) { r.forEach(function (v, j) { A[i * N + j] = A[j * N + i] = v; }); }); return A; }
  function evening(k) {
    if (ready[k]) return ready[k]; var e = D.evenings[k], o = { raw: e, Q: square(e.Q), Qbar: square(e.Qbar), h: Float64Array.from(e.h) }, i, key = e.nu + '|' + e.margins.join();
    if (!shared[key]) { var us = [], table = new Float64Array((CELLS + 1) * N), laws = e.margins.map(margin); for (i = 0; i <= CELLS; i++) us.push(tcdf(Math.sinh(-TOP + i * STEP), e.nu)); laws.forEach(function (m, j) { us.forEach(function (u, a) { table[a * N + j] = m.ppf(u); }); }); shared[key] = { laws: laws, table: table }; }
    o.laws = shared[key].laws; o.table = shared[key].table; o.R = correlation(o.Q);
    return (ready[k] = o);
  }
  function correlation(Q) { var R = new Float64Array(N * N); for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) R[i * N + j] = Q[i * N + j] / sqrt(Q[i * N + i] * Q[j * N + j]); return R; }
  function chol(A, n, L) { for (var i = 0; i < n; i++) for (var j = 0; j <= i; j++) { var s = A[i * n + j]; for (var k = 0; k < j; k++) s -= L[i * n + k] * L[j * n + k]; L[i * n + j] = i === j ? sqrt(Math.max(s, 1e-12)) : s / L[j * n + j]; } return L; }
  function score(e, i, move) { var r = e.raw, z = (100 * Math.log1p(move / 100) - r.mean[i]) / r.scale[i] / sqrt(e.h[i]); return tppf(e.laws[i].cdf(z), r.nu); }
  // what one would say about the others, if it weren't for the tails: the middle and the matrix of the conditional copula
  function given(e, hits) {
    var S = Object.keys(hits).map(Number), rest = [], i, j, m = S.length, R = e.R, nu = e.raw.nu; for (i = 0; i < N; i++) if (S.indexOf(i) < 0) rest.push(i);
    var I = m === 0 ? [] : m === 1 ? [1] : (function () { var c = R[S[0] * N + S[1]], d = 1 - c * c; return [1 / d, -c / d, -c / d, 1 / d]; })(), x = S.map(function (s) { return hits[s]; }), B = rest.map(function (r) { return S.map(function (_, a) { return S.reduce(function (sum, s, b) { return sum + R[r * N + s] * I[b * m + a]; }, 0); }); }), q = 0;
    for (i = 0; i < m; i++) for (j = 0; j < m; j++) q += x[i] * I[i * m + j] * x[j];
    var n = rest.length, C = new Float64Array(n * n); rest.forEach(function (r, a) { rest.forEach(function (t, b) { C[a * n + b] = R[r * N + t] - B[a].reduce(function (s, v, k) { return s + v * R[S[k] * N + t]; }, 0) + (a === b ? 1e-10 : 0); }); });
    return { S: S, x: x, rest: rest, mid: B.map(function (b) { return b.reduce(function (s, v, k) { return s + v * x[k]; }, 0); }), L: chol(C, n, new Float64Array(n * n)), wide: nu + q, free: nu + m };
  }

  // ---------- chance ----------
  function dice(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function bells(u) { var kept = null; return function () { if (kept !== null) { var k = kept; kept = null; return k; } var r = sqrt(-2 * log(1 - u())), a = 2 * Math.PI * u(); kept = r * Math.sin(a); return r * Math.cos(a); }; }
  function chi(nu, u, z) { var d = nu / 2 - 1 / 3, c = 1 / sqrt(9 * d), x, v, w; for (;;) { do { x = z(); v = 1 + c * x; } while (v <= 0); v = v * v * v; w = u(); if (log(1 - w) < 0.5 * x * x + d - d * v + d * log(v)) return 2 * d * v; } }

  // One path: scores of the first day, normal numbers and mixing numbers of the days after. Gives the returns in percent, day by day
  var wL = new Float64Array(N * N), wR = new Float64Array(N * N), wQ = new Float64Array(N * N), wh = new Float64Array(N), wn = new Float64Array(N), wx = new Float64Array(N), wd = new Float64Array(N), root = new Float64Array(N);
  function days(e, x0, normal, mix, many, out, from) {
    var n = N, r = e.raw, flat = e.flat || (e.flat = ready2(r)), table = e.table, Qbar = e.Qbar, L = wL, R = wR, Q = wQ, h = wh, next = wn, x = wx, d = wd, shrink = (r.nu - 2) / r.nu, keep = 1 - r.a - r.b, ra = r.a * shrink, rb = r.b, t, i, j, k, s, at, v, row;
    h.set(e.h); Q.set(e.Q); x.set(x0);
    for (t = 0; t < many; t++) {
      if (t > 0) { for (i = 0; i < n; i++) root[i] = 1 / sqrt(Q[i * n + i]); for (i = 0; i < n; i++) { row = i * n; for (j = 0; j <= i; j++) R[row + j] = Q[row + j] * root[i] * root[j]; } chol(R, n, L); for (i = 0; i < n; i++) { s = 0; row = i * n; for (k = 0; k <= i; k++) s += L[row + k] * normal[(t - 1) * n + k]; x[i] = s * mix[t - 1]; } }
      for (i = 0; i < n; i++) { v = x[i]; at = ((v < 0 ? -log(-v + sqrt(v * v + 1)) : log(v + sqrt(v * v + 1))) + TOP) / STEP; k = at | 0; k = k < 0 ? 0 : k > CELLS - 1 ? CELLS - 1 : k; s = table[k * n + i]; d[i] = (s + (at - k) * (table[k * n + n + i] - s)) * sqrt(h[i]); out[from + t * n + i] = 100 * (exp((flat.mean[i] + flat.scale[i] * d[i]) / 100) - 1); }
      if (t < many - 1) {
        for (i = 0; i < n; i++) next[i] = flat.w[i] + flat.beta[i] * h[i] + (flat.own[i] + (d[i] < 0 ? flat.fall[i] : 0)) * d[i] * d[i];
        for (k = 0; k < flat.to.length; k++) { v = d[flat.by[k]]; if (v < 0) next[flat.to[k]] += flat.pull[k] * v * v; } h.set(next);
        for (i = 0; i < n; i++) { row = i * n; for (j = 0; j <= i; j++) Q[row + j] = keep * Qbar[row + j] + ra * x[i] * x[j] + rb * Q[row + j]; }
      }
    }
  }
  function ready2(r) { var o = {}; ['mean', 'scale', 'w', 'own', 'fall', 'beta'].forEach(function (k) { o[k] = Float64Array.from(r[k]); }); o.to = Int32Array.from(r.arrows.map(function (a) { return a[0]; })); o.by = Int32Array.from(r.arrows.map(function (a) { return a[1]; })); o.pull = Float64Array.from(r.arrows.map(function (a) { return a[2]; })); return o; }
  function press(e, moves, n, seed) {
    var u = dice(seed || 7), z = bells(u), nu = e.raw.nu, hits = {}, many = 5, out = new Float64Array(n * many * N), normal = new Float64Array((many - 1) * N), mix = new Float64Array(many - 1); Object.keys(moves).forEach(function (i) { hits[i] = score(e, +i, moves[i]); });
    var g = given(e, hits), m = g.rest.length, p, i, k;
    for (p = 0; p < n; p++) {
      var x = new Float64Array(N), v = [], f = sqrt(g.wide / chi(g.free, u, z)); g.S.forEach(function (s, a) { x[s] = g.x[a]; }); for (i = 0; i < m; i++) v.push(z()); for (i = 0; i < m; i++) { var s = 0; for (k = 0; k <= i; k++) s += g.L[i * m + k] * v[k]; x[g.rest[i]] = g.mid[i] + s * f; }
      for (i = 0; i < normal.length; i++) normal[i] = z(); for (i = 0; i < mix.length; i++) mix[i] = sqrt(nu / chi(nu, u, z)); days(e, x, normal, mix, many, out, p * many * N);
    }
    return { n: n, days: many, r: out };
  }
  var quantile = function (v, p) { v.sort(); var at = p * (v.length - 1), i = Math.floor(at); return v[i] + (at - i) * ((v[i + 1] === undefined ? v[i] : v[i + 1]) - v[i]); };
  // what a book of equal parts loses, and every security in it, grown over the days
  function sum(w, book) {
    var n = w.n, T = w.days, B = [], each = [], t, p, i; for (t = 0; t < T; t++) { B.push(new Float64Array(n)); each.push(D.names.map(function () { return new Float64Array(n); })); }
    for (p = 0; p < n; p++) { var g = new Float64Array(N).fill(1); for (t = 0; t < T; t++) { var s = 0; for (i = 0; i < N; i++) { g[i] *= 1 + w.r[(p * T + t) * N + i] / 100; each[t][i][p] = 100 * (g[i] - 1); } for (i = 0; i < book.length; i++) s += each[t][book[i]][p]; B[t][p] = s / book.length; } }
    return { typical: B.map(function (b) { return quantile(b, 0.5); }), limit: B.map(function (b) { return quantile(b, 0.05); }), each: each.map(function (d) { return d.map(function (v) { return quantile(v, 0.5); }); }) };
  }

  // ---------- two securities and a copula ----------
  function strength(family, tau) { return family === 'clayton' ? 2 * tau / (1 - tau) : Math.sin(Math.PI * tau / 2); }
  function pair(family, tau, nu) {
    var c = strength(family, tau), o = { par: c }, k = sqrt(1 - c * c), kept = new Map(), score = function (u) { var x = kept.get(u); if (x === undefined) kept.set(u, x = family === 'student' ? tppf(u, nu) : ppf(u)); return x; };
    if (family === 'gaussian') { o.given = function (v, u) { return cdf((score(v) - c * score(u)) / k); }; o.inverse = function (p, u) { return cdf(c * score(u) + k * ppf(p)); }; o.density = function (u, v) { var x = score(u), y = score(v); return exp(-(c * c * (x * x + y * y) - 2 * c * x * y) / (2 * k * k)) / k; }; }
    else if (family === 'student') { var a = gammaln(nu / 2 + 1) + gammaln(nu / 2) - 2 * gammaln((nu + 1) / 2) - log(k); o.given = function (v, u) { var x = score(u), y = score(v); return tcdf((y - c * x) * sqrt((nu + 1) / ((nu + x * x) * k * k)), nu + 1); }; o.inverse = function (p, u) { var x = score(u); return tcdf(c * x + sqrt((nu + x * x) * k * k / (nu + 1)) * tppf(p, nu + 1), nu); }; o.density = function (u, v) { var x = score(u), y = score(v); return exp(a - (nu + 2) / 2 * Math.log1p((x * x + y * y - 2 * c * x * y) / (k * k) / nu) + (nu + 1) / 2 * (Math.log1p(x * x / nu) + Math.log1p(y * y / nu))); }; }
    else { o.given = function (v, u) { return Math.pow(u, -c - 1) * Math.pow(Math.pow(u, -c) + Math.pow(v, -c) - 1, -1 - 1 / c); }; o.inverse = function (p, u) { return Math.pow(Math.pow(u, -c) * (Math.pow(p, -c / (1 + c)) - 1) + 1, -1 / c); }; o.density = function (u, v) { return exp(Math.log1p(c) - (1 + c) * log(u * v) - (2 + 1 / c) * log(Math.pow(u, -c) + Math.pow(v, -c) - 1)); }; }
    o.both = function (a, n) { var s = 0; n = n || 400; for (var i = 0; i < n; i++) s += o.given(a, a * (i + 0.5) / n); return s / n; }; // if the first is among its worst a, how often is the second too?
    return o;
  }

  window.PNP_CASCADE = { evening: evening, press: press, days: days, sum: sum, score: score, pair: pair, dice: dice, bells: bells, cdf: cdf, ppf: ppf, tcdf: tcdf, tppf: tppf, margin: margin, N: N };
})();
