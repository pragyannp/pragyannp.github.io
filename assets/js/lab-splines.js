/* lab-splines.js: four ways to draw a curve when nobody knows its shape.
   Data:   electricity a home uses by hour of the day (kW), noisy. For the surface, by hour and by how cold it is.
   ruler   natural cubic spline through a few points: the curve of least bending, from a tridiagonal system
   bumps   B-splines by the Cox-de Boor recursion, fitted by least squares
   price   smoothing spline (Reinsch, 1967): min sum (y - f)^2 + L int f''^2, L chosen by generalised cross-validation,
           with the Bayesian band of Wahba (1983)
   surface T-spline (Sederberg and others, 2003): a cubic B-spline surface whose grid lines may stop halfway. Each control
           point reads its own five knots off the mesh. Blends are divided by their sum, then fitted by least squares. */
(function () {
  'use strict';
  var P = window.PNP, K = window.PNP_K, hill = function (x, c, w) { var z = (x - c) / w; return Math.exp(-0.5 * z * z); };
  var truth = function (x) { return 0.35 + 1.05 * hill(x, 7.4, 0.95) + 0.3 * hill(x, 12.8, 1.5) + 1.75 * hill(x, 19.2, 1.7) + 0.25 * hill(x, 23, 0.9); }, NOISE = 0.24;
  function sample(n, seed) { var u = P.rng(seed), x = [], y = []; for (var i = 0; i < n; i++) x.push(24 * (i + 0.15 + 0.7 * u()) / n); x.forEach(function (v) { y.push(truth(v) + NOISE * u.normal()); }); return { x: x, y: y, n: n }; }

  /* Natural cubic spline through points: M holds the second derivatives at the points */
  function natural(x, y) {
    var n = x.length, M = new Float64Array(n), a = [], b = [], c = [], d = [], i, h = []; for (i = 0; i < n - 1; i++) h.push(x[i + 1] - x[i]); for (i = 1; i < n - 1; i++) { a.push(h[i - 1]); b.push(2 * (h[i - 1] + h[i])); c.push(h[i]); d.push(6 * ((y[i + 1] - y[i]) / h[i] - (y[i] - y[i - 1]) / h[i - 1])); }
    for (i = 1; i < b.length; i++) { var w = a[i] / b[i - 1]; b[i] -= w * c[i - 1]; d[i] -= w * d[i - 1]; } for (i = b.length - 1; i >= 0; i--) M[i + 1] = (d[i] - (i < b.length - 1 ? c[i] * M[i + 2] : 0)) / b[i];
    var f = function (t) { if (t <= x[0]) return y[0] + ((y[1] - y[0]) / h[0] - h[0] * (2 * M[0] + M[1]) / 6) * (t - x[0]); if (t >= x[n - 1]) return y[n - 1] + ((y[n - 1] - y[n - 2]) / h[n - 2] + h[n - 2] * (M[n - 2] + 2 * M[n - 1]) / 6) * (t - x[n - 1]); var i = 0; while (t > x[i + 1]) i++; var A = (x[i + 1] - t) / h[i], B = 1 - A; return A * y[i] + B * y[i + 1] + ((A * A * A - A) * M[i] + (B * B * B - B) * M[i + 1]) * h[i] * h[i] / 6; };
    f.bend = function (t) { if (t <= x[0] || t >= x[n - 1]) return 0; var i = 0; while (t > x[i + 1]) i++; var B = (t - x[i]) / h[i]; return (1 - B) * M[i] + B * M[i + 1]; }; f.energy = 0; for (i = 0; i < n - 1; i++) f.energy += h[i] * (M[i] * M[i] + M[i] * M[i + 1] + M[i + 1] * M[i + 1]) / 3; return f;
  }
  function poly(x, y) { return function (t) { var s = 0; for (var i = 0; i < x.length; i++) { var p = y[i]; for (var j = 0; j < x.length; j++) if (j !== i) p *= (t - x[j]) / (x[i] - x[j]); s += p; } return s; }; }
  function least(basis, m, d, ridge) { var A = new Float64Array(m * m), b = new Float64Array(m), r = new Float64Array(m); for (var i = 0; i < d.n; i++) { basis(i, r); for (var j = 0; j < m; j++) { if (!r[j]) continue; b[j] += r[j] * d.y[i]; for (var k = 0; k <= j; k++) A[j * m + k] += r[j] * r[k]; } } for (j = 0; j < m; j++) { A[j * m + j] += ridge; for (k = 0; k < j; k++) A[k * m + j] = A[j * m + k]; } return K.solve(A, b, m); }
  /* Heights of the weights on the ruler that bring it closest to the data */
  function ducks(x, d) { var m = x.length, F = x.map(function (_, j) { return natural(x, x.map(function (_, i) { return i === j ? 1 : 0; })); }); return Array.from(least(function (i, r) { for (var j = 0; j < m; j++) r[j] = F[j](d.x[i]); }, m, d, 1e-9)); }

  /* B-splines of degree p on equal pieces of [0, 24] */
  function knots(pieces, p) { var t = []; for (var i = -p; i <= pieces + p; i++) t.push(24 * i / pieces); return t; }
  function bumps(t, p, x, out) { // all basis functions at x
    var m = t.length - p - 1, N = new Float64Array(t.length - 1), i, q; x = K.clamp(x, 0, 24 - 1e-9); for (i = 0; i < t.length - 1; i++) N[i] = x >= t[i] && x < t[i + 1] ? 1 : 0;
    for (q = 1; q <= p; q++) for (i = 0; i + q < t.length - 1; i++) N[i] = (x - t[i]) / (t[i + q] - t[i]) * N[i] + (t[i + q + 1] - x) / (t[i + q + 1] - t[i + 1]) * N[i + 1]; out = out || new Float64Array(m); for (i = 0; i < m; i++) out[i] = N[i]; return out;
  }
  function bfit(d, pieces, p) { var t = knots(pieces, p), m = pieces + p, c = Array.from(least(function (i, r) { bumps(t, p, d.x[i], r); }, m, d, 1e-9)); return { t: t, p: p, m: m, c: c, at: function (x) { var r = bumps(t, p, x), s = 0; for (var j = 0; j < m; j++) s += r[j] * c[j]; return s; } }; }

  /* Smoothing spline. Gives the fit at the data, how much of itself each point uses (H), and the cross-validation score */
  function smooth(d, L) {
    var n = d.n, k = n - 2, h = [], i, j; for (i = 0; i < n - 1; i++) h.push(d.x[i + 1] - d.x[i]); var q = function (j) { return [1 / h[j], -1 / h[j] - 1 / h[j + 1], 1 / h[j + 1]]; }, A0 = new Float64Array(k), A1 = new Float64Array(k), A2 = new Float64Array(k), b = new Float64Array(k);
    for (j = 0; j < k; j++) { var a = q(j); b[j] = a[0] * d.y[j] + a[1] * d.y[j + 1] + a[2] * d.y[j + 2]; A0[j] = (h[j] + h[j + 1]) / 3 + L * (a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); if (j + 1 < k) { var e = q(j + 1); A1[j + 1] = h[j + 1] / 6 + L * (a[1] * e[0] + a[2] * e[1]); } if (j + 2 < k) A2[j + 2] = L * a[2] * q(j + 2)[0]; }
    // Cholesky with two bands below the diagonal
    var D0 = new Float64Array(k), D1 = new Float64Array(k), D2 = new Float64Array(k); for (i = 0; i < k; i++) { D2[i] = i > 1 ? A2[i] / D0[i - 2] : 0; D1[i] = i > 0 ? (A1[i] - D2[i] * D1[i - 1]) / D0[i - 1] : 0; D0[i] = Math.sqrt(A0[i] - D1[i] * D1[i] - D2[i] * D2[i]); }
    var solve = function (r) { var x = Float64Array.from(r), i; for (i = 0; i < k; i++) x[i] = (x[i] - (i > 0 ? D1[i] * x[i - 1] : 0) - (i > 1 ? D2[i] * x[i - 2] : 0)) / D0[i]; for (i = k - 1; i >= 0; i--) x[i] = (x[i] - (i + 1 < k ? D1[i + 1] * x[i + 1] : 0) - (i + 2 < k ? D2[i + 2] * x[i + 2] : 0)) / D0[i]; return x; };
    var gam = solve(b), f = Float64Array.from(d.y), M = new Float64Array(n); for (j = 0; j < k; j++) { var c = q(j); M[j + 1] = gam[j]; f[j] -= L * c[0] * gam[j]; f[j + 1] -= L * c[1] * gam[j]; f[j + 2] -= L * c[2] * gam[j]; }
    var H = new Float64Array(n), r = new Float64Array(k), tr = 0; for (i = 0; i < n; i++) { r.fill(0); for (j = Math.max(0, i - 2); j <= Math.min(k - 1, i); j++) r[j] = q(j)[i - j]; var z = solve(r), s = 0; for (j = Math.max(0, i - 2); j <= Math.min(k - 1, i); j++) s += r[j] * z[j]; H[i] = 1 - L * s; tr += H[i]; }
    var rss = 0, bend = 0; for (i = 0; i < n; i++) rss += (d.y[i] - f[i]) * (d.y[i] - f[i]); for (i = 0; i < n - 1; i++) bend += h[i] * (M[i] * M[i] + M[i] * M[i + 1] + M[i + 1] * M[i + 1]) / 3;
    return { f: f, H: H, edf: tr, rss: rss, bend: bend, gcv: n * rss / (n - tr) / (n - tr), s2: rss / (n - tr), at: natural(d.x, Array.from(f)), L: L };
  }
  var off = function (f) { var s = 0; for (var i = 0; i < 240; i++) { var x = 0.05 + i * 0.1, e = f(x) - truth(x); s += e * e / 240; } return s; };

  // ---------- T-splines on the unit square ----------
  var surface = function (u, v) { return 0.5 + 0.35 * v + 0.35 * (0.6 + 0.4 * v) * hill(u, 0.33, 0.13) + 2.3 * hill(u, 0.79, 0.05) * hill(v, 0.86, 0.1) + 0.3 * hill(u, 0.8, 0.14); }, SD = 0.15, RES = 73920;
  function cloud(n, seed) { var w = P.rng(seed), d = { u: [], v: [], y: [], n: n }; for (var i = 0; i < n; i++) { var a = w(), b = w(); d.u.push(a); d.v.push(b); d.y.push(surface(a, b) + SD * w.normal()); } return d; }
  /* Every line keeps a list of the stretches where it exists. The mesh starts as n by n cells, with two spare lines outside */
  function Mesh(n) {
    var h = 1 / n, me = { n: n, cells: [], up: {}, side: {} }, add = function (S, at, a, b) { var k = Math.round(at * RES); (S[k] = S[k] || []).push([a, b]); }, i, j;
    for (i = -2; i <= n + 2; i++) { add(me.up, i * h, -2 * h, 1 + 2 * h); add(me.side, i * h, -2 * h, 1 + 2 * h); } for (i = 0; i < n; i++) for (j = 0; j < n; j++) me.cells.push([i * h, (i + 1) * h, j * h, (j + 1) * h]);
    me.cut = function (c) { var q = me.cells[c], a = (q[0] + q[1]) / 2, b = (q[2] + q[3]) / 2; if (q[1] - q[0] < 1 / 30) return false; add(me.up, a, q[2], q[3]); add(me.side, b, q[0], q[1]); me.cells.splice(c, 1, [q[0], a, q[2], b], [a, q[1], q[2], b], [q[0], a, b, q[3]], [a, q[1], b, q[3]]); return true; };
    var on = function (S, k, at) { return S[k].some(function (s) { return at >= s[0] - 1e-9 && at <= s[1] + 1e-9; }); }, cross = function (S, at) { return Object.keys(S).filter(function (k) { return on(S, k, at); }).map(function (k) { return k / RES; }).sort(function (a, b) { return a - b; }); };
    var five = function (L, x) { var i = 0, out = []; while (Math.abs(L[i] - x) > 1e-9) i++; for (var k = i - 2; k <= i + 2; k++) out.push(k < 0 ? L[0] + h * k : k >= L.length ? L[L.length - 1] + h * (k - L.length + 1) : L[k]); return out; };
    me.points = function () { var out = []; Object.keys(me.side).forEach(function (kv) { var v = kv / RES; if (v < -h - 1e-9 || v > 1 + h + 1e-9) return; Object.keys(me.up).forEach(function (ku) { var u = ku / RES; if (u < -h - 1e-9 || u > 1 + h + 1e-9 || !on(me.up, ku, v) || !on(me.side, kv, u)) return; out.push({ u: u, v: v, ku: five(cross(me.up, v), u), kv: five(cross(me.side, u), v) }); }); }); return out; };
    return me;
  }
  function one(t, x) { // one cubic B-spline from its own five knots
    if (x <= t[0] || x >= t[4]) return 0; var N = [0, 0, 0, 0], i, q; for (i = 0; i < 4; i++) N[i] = x >= t[i] && x < t[i + 1] ? 1 : 0; for (q = 1; q < 4; q++) for (i = 0; i + q < 4; i++) N[i] = (x - t[i]) / (t[i + q] - t[i]) * N[i] + (t[i + q + 1] - x) / (t[i + q + 1] - t[i + 1]) * N[i + 1]; return N[0];
  }
  function tfit(mesh, d) {
    var pts = mesh.points(), m = pts.length, A = new Float64Array(m * m), b = new Float64Array(m), i, j, k, rows = [];
    var row = function (u, v) { var id = [], w = [], s = 0; for (var i = 0; i < m; i++) { var p = pts[i]; if (u <= p.ku[0] || u >= p.ku[4] || v <= p.kv[0] || v >= p.kv[4]) continue; var x = one(p.ku, u) * one(p.kv, v); if (x > 0) { id.push(i); w.push(x); s += x; } } for (i = 0; i < w.length; i++) w[i] /= s; return [id, w]; };
    for (i = 0; i < d.n; i++) { var r = row(d.u[i], d.v[i]); rows.push(r); for (j = 0; j < r[0].length; j++) { b[r[0][j]] += r[1][j] * d.y[i]; for (k = 0; k < r[0].length; k++) A[r[0][j] * m + r[0][k]] += r[1][j] * r[1][k]; } } for (j = 0; j < m; j++) A[j * m + j] += 2e-3;
    var c = K.solve(A, b, m), at = function (u, v) { var r = row(K.clamp(u, 1e-6, 1 - 1e-6), K.clamp(v, 1e-6, 1 - 1e-6)), s = 0; for (var i = 0; i < r[0].length; i++) s += r[1][i] * c[r[0][i]]; return s; };
    var res = rows.map(function (r, i) { var s = d.y[i]; for (var k = 0; k < r[0].length; k++) s -= r[1][k] * c[r[0][k]]; return s; }), miss = 0, g = 30; for (i = 0; i < g; i++) for (j = 0; j < g; j++) { var e = at((i + 0.5) / g, (j + 0.5) / g) - surface((i + 0.5) / g, (j + 0.5) / g); miss += e * e / g / g; }
    return { pts: pts, m: m, c: c, at: at, res: res, miss: Math.sqrt(miss), row: row };
  }
  /* How much more than noise is left in each cell */
  function worst(mesh, fit, d) { var score = mesh.cells.map(function () { return 0; }); for (var i = 0; i < d.n; i++) for (var c = 0; c < mesh.cells.length; c++) { var q = mesh.cells[c]; if (d.u[i] >= q[0] && d.u[i] < q[1] && d.v[i] >= q[2] && d.v[i] < q[3]) { score[c] += fit.res[i] * fit.res[i] - SD * SD; break; } } return score; }
  var small = function (q) { return q[1] - q[0] < 1 / 30; };
  window.PNP_SPLINES = { truth: truth, sample: sample, natural: natural, ducks: ducks, knots: knots, bumps: bumps, bfit: bfit, smooth: smooth, off: off, NOISE: NOISE, surface: surface, cloud: cloud, Mesh: Mesh, one: one, tfit: tfit, worst: worst, small: small };

  // ---------- the figure ----------
  var root = document.querySelector('[data-live="splines"]'); if (!root) return;
  var C = P.C, $ = function (i) { return document.getElementById(i); }, say = root.querySelector('.c-words'), mode = 'ruler', day = 4, data = sample(72, day), hold = -1, hot = -1, swing = 0, B = null, S = null, sweep = [], box = null;
  var ruler = { x: [0.6, 4.6, 7.4, 10.4, 15, 19.2, 23.4], y: [0.9, 0.5, 1.0, 1.3, 0.6, 1.5, 1.2] }, TINT = [C.blueMark, C.redMark, C.greenMark, '#9a7fd1', '#c98a1b'];
  var pieces = P.slider('sp-k', function (v) { return v + (v === 1 ? ' piece' : ' pieces'); }, refit), degree = P.slider('sp-d', function (v) { return ['steps', 'straight lines', 'parabolas', 'cubics'][v]; }, refit), lam = P.slider('sp-l', function (v) { return v < -2.4 ? 'almost free' : v < -0.4 ? 'cheap' : v < 1.4 ? 'fair' : v < 3 ? 'dear' : 'out of reach'; }, function () { S = smooth(data, Math.pow(10, lam())); draw(); });
  P.segmented(root.querySelector('.kind'), function (v) { mode = v; start(); });
  var setL = function (v) { $('sp-l').value = v; $('sp-l').dispatchEvent(new Event('input')); }, cheapest = function () { return sweep.reduce(function (a, s) { return s.gcv < a.gcv ? s : a; }); };
  $('sp-l').addEventListener('pointerdown', function () { swing = 0; });
  $('sp-fit').addEventListener('click', function () { swing = 0; if (mode === 'ruler') glide(ducks(ruler.x, data), ruler.y); else if (mode === 'bumps') glide(bfit(data, pieces(), degree()).c, B.c); else setL(Math.log10(cheapest().L)); });
  $('sp-swing').addEventListener('click', function () { if (K.calm) setL(4); else { $('sp-l').value = -4; swing = 1e-6; } });
  $('sp-new').addEventListener('click', function () { day += 1; data = sample(72, day); D2 = cloud(1100, 40 + day); sweep = []; mesh = full = null; start(); });
  function glide(to, list) { var from = list.slice(), t0 = performance.now(); (function f() { var t = K.calm ? 1 : K.ease((performance.now() - t0) / 900); if (hold >= 0) return; to.forEach(function (v, i) { list[i] = from[i] + (v - from[i]) * t; }); draw(); if (t < 1) requestAnimationFrame(f); })(); }
  function refit() { B = bfit(data, pieces(), degree()); draw(); }
  function start() {
    swing = 0; hold = hot = -1; root.querySelectorAll('[data-for]').forEach(function (e) { e.hidden = e.dataset.for.split(' ').indexOf(mode) < 0; }); if (!sweep.length) for (var v = -4; v <= 5.01; v += 0.25) { var s = smooth(data, Math.pow(10, v)); s.miss = off(s.at); sweep.push(s); }
    $('sp-fit').textContent = mode === 'price' ? 'Let cross-validation choose' : 'Let least squares do it'; if (mode === 'surface') { if (!mesh) reset(); top3.size(); flat.size(); boards(); } else { plot.size(); B = bfit(data, pieces(), degree()); S = smooth(data, Math.pow(10, lam())); draw(); }
  }

  var LOW = -0.5, TOP = 3.05, plot = K.board($('sp-plot'), function (ctx, W, H) {
    if (mode === 'surface') return; var L = 42, R = 12, Bo = H - 40, X = function (x) { return L + (W - L - R) * x / 24; }, Y = function (y) { return 10 + (Bo - 10) * (1 - (y - LOW) / (TOP - LOW)); }, i, j, x;
    var curve = function (f, w, c, d) { ctx.beginPath(); for (var i = 0; i <= 480; i++) ctx[i ? 'lineTo' : 'moveTo'](X(i / 20), Y(K.clamp(f(i / 20), -9, 9))); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.setLineDash(d || []); ctx.stroke(); ctx.setLineDash([]); }; box = { X: X, Y: Y, inv: function (p) { return [(p[0] - L) / (W - L - R) * 24, TOP - (p[1] - 10) / (Bo - 10) * (TOP - LOW)]; } };
    [0, 1, 2, 3].forEach(function (v) { ctx.fillStyle = v ? '#24244a18' : C.ink; ctx.fillRect(L, Y(v), W - L - R, v ? 1 : 1.5); K.text(ctx, v + (v === 3 ? ' kW' : ''), L - 8, Y(v) + 4, { align: 'right' }); }); (W < 460 ? [0, 6, 12, 18] : [0, 3, 6, 9, 12, 15, 18, 21]).forEach(function (v) { K.text(ctx, v === 0 ? 'midnight' : v === 12 ? 'noon' : v < 12 ? v + ' am' : v - 12 + ' pm', X(v), H - 20, { align: v ? 'center' : 'left' }); }); K.text(ctx, 'electricity a home uses', L + 4, 34, {});
    ctx.save(); ctx.beginPath(); ctx.rect(L, 0, W - L - R, Bo + 4); ctx.clip();
    if (mode === 'price') { var sd = function (x) { var j = 0; while (j < data.n - 2 && data.x[j + 1] < x) j++; var t = K.clamp((x - data.x[j]) / (data.x[j + 1] - data.x[j]), 0, 1); return 1.96 * Math.sqrt(S.s2 * ((1 - t) * S.H[j] + t * S.H[j + 1])); }; ctx.beginPath(); for (i = 0; i <= 240; i++) ctx[i ? 'lineTo' : 'moveTo'](X(i / 10), Y(S.at(i / 10) + sd(i / 10))); for (i = 240; i >= 0; i--) ctx.lineTo(X(i / 10), Y(S.at(i / 10) - sd(i / 10))); ctx.fillStyle = 'rgba(224,106,80,0.18)'; ctx.fill(); }
    data.x.forEach(function (x, i) { K.dot(ctx, X(x), Y(data.y[i]), 3.4, 'rgba(100,116,229,0.62)'); }); curve(truth, 1.8, C.ink, [1.5, 6]);
    if (mode === 'ruler') {
      var f = natural(ruler.x, ruler.y); curve(poly(ruler.x, ruler.y), 1.8, C.blueMark, [7, 5]); // the comb: one tooth as long as the bend at that place
      for (i = 1; i < 130; i++) { x = ruler.x[0] + (ruler.x[6] - ruler.x[0]) * i / 130; var s = (f(x + 0.01) - f(x - 0.01)) / 0.02, tx = X(1) - X(0), ty = -s * (Y(0) - Y(1)), n = Math.hypot(tx, ty), len = K.clamp(f.bend(x) * 130, -90, 90); ctx.beginPath(); ctx.moveTo(X(x), Y(f(x))); ctx.lineTo(X(x) + ty / n * len, Y(f(x)) - tx / n * len); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(43,155,136,0.6)'; ctx.stroke(); }
      curve(f, 8, '#e2b04a'); curve(f, 5, C.sun); ruler.x.forEach(function (x, i) { duck(ctx, X(x), Y(ruler.y[i]), i === hold || i === hot); });
    } else if (mode === 'bumps') {
      var G = [], r = new Float64Array(B.m), act = hold >= 0 ? hold : hot; for (i = 0; i <= 480; i++) G.push(Array.from(bumps(B.t, B.p, i / 20, r))); if (act >= 0) { var a0 = X(Math.max(0, B.t[act])); ctx.fillStyle = 'rgba(255,213,126,0.3)'; ctx.fillRect(a0, 0, X(Math.min(24, B.t[act + B.p + 1])) - a0, Bo); }
      for (j = 0; j < B.m; j++) { ctx.beginPath(); ctx.moveTo(X(0), Y(0)); for (i = 0; i <= 480; i++) ctx.lineTo(X(i / 20), Y(G[i][j] * B.c[j])); ctx.lineTo(X(24), Y(0)); ctx.fillStyle = TINT[j % 5] + (act === j ? '66' : '2b'); ctx.fill(); ctx.lineWidth = act === j ? 2.2 : 1.3; ctx.strokeStyle = TINT[j % 5]; ctx.stroke(); }
      curve(function (x) { var g = G[Math.round(x * 20)], s = 0; for (var j = 0; j < B.m; j++) s += g[j] * B.c[j]; return s; }, 3.6, C.ink); var at = handles(); ctx.beginPath(); at.forEach(function (q, j) { ctx[j ? 'lineTo' : 'moveTo'](X(q), Y(B.c[j])); }); ctx.lineWidth = 1; ctx.strokeStyle = '#24244a55'; ctx.stroke(); at.forEach(function (q, j) { K.dot(ctx, X(q), Y(B.c[j]), B.m > 18 ? 5 : 7, j === act ? C.sun : TINT[j % 5], j === act ? C.ink : '#fff', 2); });
    } else curve(S.at, 3.6, C.redMark);
    ctx.restore();
  });
  // a draftsman's lead weight, known as a duck, holding the ruler down
  function duck(ctx, x, y, on) { ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.moveTo(0, 5); ctx.quadraticCurveTo(-4, 16, -13, 20); ctx.quadraticCurveTo(-17, 34, 0, 34); ctx.quadraticCurveTo(17, 34, 13, 20); ctx.quadraticCurveTo(4, 16, 0, 5); ctx.fillStyle = on ? C.redMark : C.ink; ctx.fill(); ctx.restore(); K.dot(ctx, x, y, 6, '#fff', on ? C.redMark : C.ink, 3); }
  function handles() { var out = []; for (var j = 0; j < B.m; j++) { var s = 0; if (!B.p) s = (B.t[j] + B.t[j + 1]) / 2; for (var q = 1; q <= B.p; q++) s += B.t[j + q] / B.p; out.push(K.clamp(s, 0, 24)); } return out; }
  function nearest(e) { if (mode === 'price' || !box) return -1; var p = K.at($('sp-plot'), e), best = e.pointerType === 'touch' ? 34 : 22, hit = -1, isR = mode === 'ruler'; (isR ? ruler.x : handles()).forEach(function (x, j) { var y = isR ? ruler.y[j] : B.c[j], d = Math.hypot(box.X(x) - p[0], box.Y(y) - p[1]); if (isR) d = Math.min(d, Math.hypot(box.X(x) - p[0], box.Y(y) + 22 - p[1])); if (d < best) { best = d; hit = j; } }); return hit; }
  var pad = $('sp-plot'); pad.style.touchAction = 'pan-y'; pad.addEventListener('pointerdown', function (e) { hold = nearest(e); if (hold >= 0) { this.setPointerCapture(e.pointerId); plot.soon(); } });
  pad.addEventListener('touchstart', function (e) { var t = e.touches[0]; if (nearest({ clientX: t.clientX, clientY: t.clientY, pointerType: 'touch' }) >= 0) e.preventDefault(); }, { passive: false }); // a finger on a handle moves it, anywhere else it scrolls
  pad.addEventListener('pointermove', function (e) { if (hold < 0) { var h = nearest(e); this.style.cursor = h >= 0 ? 'grab' : 'default'; if (h !== hot) { hot = h; plot.soon(); } return; } var q = box.inv(K.at(this, e)), y = K.clamp(q[1], LOW + 0.1, TOP - 0.1); if (mode === 'ruler') { ruler.y[hold] = y; ruler.x[hold] = K.clamp(q[0], hold ? ruler.x[hold - 1] + 0.7 : 0.1, hold < 6 ? ruler.x[hold + 1] - 0.7 : 23.9); } else B.c[hold] = y; draw(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { pad.addEventListener(n, function () { if (n === 'pointerleave' && hold >= 0) return; hold = hot = -1; plot.soon(); }); });

  var kw = function (v) { return Math.sqrt(v).toFixed(2) + ' kW'; }, misfit = function (f) { var s = 0; data.x.forEach(function (x, i) { s += (data.y[i] - f(x)) * (data.y[i] - f(x)) / data.n; }); return s; };
  function draw() {
    plot.draw(); var f, t; if (mode === 'ruler') { f = natural(ruler.x, ruler.y); var pol = poly(ruler.x, ruler.y), wild = 0; for (var i = 0; i <= 240; i++) wild = Math.max(wild, Math.abs(pol(i / 10) - truth(i / 10))); t = 'A thin wooden ruler held by seven weights settles into the shape that bends least. That shape is the <strong>cubic spline</strong>. This one is <strong>' + kw(off(f)) + '</strong> from the truth. ' + (wild > 1.5 ? 'A single polynomial through the same seven points (dashed) strays by as much as ' + (wild > 20 ? 'twenty' : wild.toFixed(1)) + ' kW.' : 'Drag the weights, or let least squares place them.'); }
    else if (mode === 'bumps') { f = function (x) { return B.at(x); }; t = 'The curve is nothing but <strong>' + B.m + (B.m === 1 ? ' bump' : ' bumps added up') + '</strong>, each stretched by one number. Drag a handle and only the yellow part of the curve moves. It is ' + kw(misfit(f)) + ' from the data and <strong>' + kw(off(f)) + '</strong> from the truth. ' + (B.m < 8 ? 'So few bumps can’t follow the day.' : B.m > 20 ? 'So many bumps start to follow the noise.' : ''); }
    else { f = S.at; var gap = Math.log10(S.L / cheapest().L); t = 'Every bend costs money. At this price the curve behaves as if it had <strong>' + S.edf.toFixed(1) + '</strong> free numbers. It is ' + kw(S.rss / data.n) + ' from the data and <strong>' + kw(off(f)) + '</strong> from the truth. ' + (gap < -1 ? 'Bending is too cheap, so it chases the noise.' : gap > 1 ? 'Bending is too dear, so it flattens the evening.' : 'Cross-validation would choose a price close to this one, without knowing the truth.'); }
    say.innerHTML = t; chart(f); root.dataset.ready = '1';
  }
  var memo = {}; function chart(f) { // too stiff on the left, too loose on the right
    var free = [], seen = [], fresh = [], now, NE = NOISE * NOISE, top = 0.65, wide = mode === 'price' ? 50 : 33; if (mode === 'price') { sweep.forEach(function (s) { if (s.edf > wide) return; free.push(s.edf); seen.push(s.rss / data.n); fresh.push(s.miss + NE); }); now = [S.edf, off(f) + NE]; }
    else { var p = mode === 'bumps' ? degree() : 3, key = p + '/' + day, q = memo[key]; if (!q) { q = memo[key] = [[], [], []]; for (var k = 1; k <= 30; k += k < 12 ? 1 : 2) { var b = bfit(data, k, p); q[0].push(b.m); q[1].push(misfit(b.at)); q[2].push(off(b.at) + NE); } } free = q[0]; seen = q[1]; fresh = q[2]; now = [mode === 'bumps' ? B.m : 7, off(f) + NE]; }
    var F = P.frame($('sp-curve'), { h: 250, x: [1, wide], y: [0, top], yn: 4, yFmt: function (v) { return v.toFixed(1); }, xTicks: wide > 40 ? [2, 10, 20, 30, 40, 50] : [2, 5, 10, 15, 20, 25, 30], xLabel: 'free numbers in the curve', yLabel: 'typical miss, kW', m: { l: 38, t: 28, r: 8 }, label: 'Miss on the data and on new days by the flexibility of the curve' }), line = function (v, c) { P.el('path', { d: P.path(v.map(function (y, i) { return [F.sx(free[i]), F.sy(Math.min(top, Math.sqrt(y)))]; })), fill: 'none', stroke: c, 'stroke-width': 2.6, 'stroke-linejoin': 'round' }, F.g); };
    line(seen, C.blueMark); line(fresh, C.redMark); P.el('line', { x1: F.m.l, x2: F.w - F.m.r, y1: F.sy(NOISE), y2: F.sy(NOISE), stroke: C.ink, 'stroke-width': 1.7, 'stroke-dasharray': '1.5 5', 'stroke-linecap': 'round' }, F.g); P.el('circle', { cx: F.sx(Math.min(wide, now[0])), cy: F.sy(Math.min(top, Math.sqrt(now[1]))), r: 7, fill: C.sun, stroke: C.ink, 'stroke-width': 2 }, F.g);
  }

  // ---------- the surface ----------
  var D2 = cloud(1100, 44), mesh = null, fit = null, log = [], full = null, GN = 37, Zed = [], cell = -1, cam = K.camera({ az: 0.62, el: 0.5, zoom: 0.94, mid: 0.24 }), shade = K.ramp(['#8f9df0', '#c0a8ea', '#f5b1c4', '#ffc49f', '#ffe9b0']);
  function reset() { mesh = Mesh(4); solve(); log = [[fit.m, fit.miss]]; if (!full) full = [4, 6, 8, 11, 14].map(function (n) { var f = tfit(Mesh(n), D2); return [f.m, f.miss]; }); }
  function solve() { fit = tfit(mesh, D2); fit.score = worst(mesh, fit, D2); Zed = []; for (var j = 0; j < GN; j++) for (var i = 0; i < GN; i++) Zed.push(fit.at(i / (GN - 1), j / (GN - 1))); }
  function cutAt(c) { if (!mesh.cut(c)) return false; solve(); log.push([fit.m, fit.miss]); boards(); return true; }
  function cutWorst() { var s = fit.score.map(function (v, c) { return small(mesh.cells[c]) ? -1e9 : v; }); return cutAt(s.indexOf(Math.max.apply(null, s))); }
  $('sp-cut').addEventListener('click', cutWorst); $('sp-cut5').addEventListener('click', function () { var n = 5; (function f() { if (!n-- || mode !== 'surface') return; cutWorst(); setTimeout(f, K.calm ? 0 : 280); })(); }); $('sp-again').addEventListener('click', function () { reset(); boards(); });
  var top3 = K.board($('sp-top'), function (ctx, W, H) {
    if (mode !== 'surface' || !fit) return; var see = K.view(cam, W, H), pts = [], i, j, high = function (z) { return 0.34 * z; }; mesh.cells.forEach(function (q) { ctx.beginPath(); [[q[0], q[2]], [q[1], q[2]], [q[1], q[3]], [q[0], q[3]]].forEach(function (p, i) { var s = see(2 * p[0] - 1, 2 * p[1] - 1, -0.2); ctx[i ? 'lineTo' : 'moveTo'](s[0], s[1]); }); ctx.closePath(); ctx.fillStyle = C.pink; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = C.ink; ctx.stroke(); });
    [['midnight', -0.9, -1.18], ['noon', 0, -1.18], ['midnight', 0.9, -1.18], ['mild', 1.2, -0.75], ['freezing', 1.24, 0.8]].forEach(function (l) { var p = see(l[1], l[2], -0.2); K.text(ctx, l[0], p[0], p[1] + 6, { align: 'center', size: 12 }); });
    for (j = 0; j < GN; j++) for (i = 0; i < GN; i++) pts.push(see(2 * i / (GN - 1) - 1, 2 * j / (GN - 1) - 1, high(Zed[j * GN + i]))); K.mesh(ctx, pts, GN, GN, function (q) { return K.css(shade(0.06 + 0.3 * (Zed[q[0]] + Zed[q[2]]) / 2), 0.93); }, 'rgba(36,36,74,0.16)');
    fit.pts.forEach(function (p, i) { if (p.u < -0.01 || p.u > 1.01 || p.v < -0.01 || p.v > 1.01) return; var a = see(2 * p.u - 1, 2 * p.v - 1, high(fit.c[i])); K.dot(ctx, a[0], a[1], 2.8, C.ink, '#fff', 0.8); });
  }); K.turn($('sp-top'), cam, function () { top3.draw(); });
  var flat = K.board($('sp-mesh'), function (ctx, W, H) {
    if (mode !== 'surface' || !fit) return; var Z = Math.min(W - 24, H - 24), X = function (u) { return 22 + u * Z; }, Y = function (v) { return (1 - v) * Z + 2; }, s = fit.score, big = Math.max(0.4, Math.max.apply(null, s)); flat.S = Z;
    mesh.cells.forEach(function (q, c) { var w = (q[1] - q[0]) * Z, h = (q[3] - q[2]) * Z; ctx.fillStyle = K.css(K.mix([250, 247, 247], P.rgb('#f0937a'), Math.pow(K.clamp(s[c] / big, 0, 1), 0.6))); ctx.fillRect(X(q[0]), Y(q[3]), w, h); if (c === cell && !small(q)) { ctx.fillStyle = 'rgba(255,213,126,0.75)'; ctx.fillRect(X(q[0]), Y(q[3]), w, h); } ctx.lineWidth = 1.4; ctx.strokeStyle = C.ink; ctx.strokeRect(X(q[0]), Y(q[3]), w, h); });
    tees().forEach(function (p) { K.dot(ctx, X(p.u), Y(p.v), 4.4, C.sun, C.ink, 1.5); }); K.text(ctx, 'hour of the day', X(1), Z + 18, { align: 'right' }); ctx.save(); ctx.translate(13, 0); ctx.rotate(-Math.PI / 2); K.text(ctx, 'colder outside', -4, 0, { align: 'right' }); ctx.restore();
  });
  function tees() { var eq = function (a, b) { return Math.abs(a - b) < 1e-9; }; return fit.pts.filter(function (p) { return mesh.cells.some(function (q) { return (eq(p.u, q[0]) || eq(p.u, q[1])) && p.v > q[2] + 1e-9 && p.v < q[3] - 1e-9 || (eq(p.v, q[2]) || eq(p.v, q[3])) && p.u > q[0] + 1e-9 && p.u < q[1] - 1e-9; }); }); }
  var under = function (e) { var p = K.at($('sp-mesh'), e), u = (p[0] - 22) / flat.S, v = 1 - (p[1] - 2) / flat.S; return mesh ? mesh.cells.findIndex(function (q) { return u >= q[0] && u < q[1] && v >= q[2] && v < q[3]; }) : -1; };
  $('sp-mesh').addEventListener('pointermove', function (e) { var c = under(e); if (c !== cell) { cell = c; flat.soon(); } }); $('sp-mesh').addEventListener('pointerleave', function () { cell = -1; flat.soon(); }); $('sp-mesh').addEventListener('click', function (e) { var c = under(e); if (c >= 0) cutAt(c); });
  function boards() {
    top3.draw(); flat.draw(); var t = tees().length, same = full.filter(function (q) { return q[1] <= fit.miss * 1.02; })[0]; say.innerHTML = 'Use jumps on freezing evenings and is smooth elsewhere. ' + (t ? 'Lines that stop halfway leave <strong style="white-space:nowrap">' + t + ' T-junctions</strong>, so the detail goes where the data asks for it. ' : 'An ordinary grid spends its detail evenly. Cut the cells where the surface fits badly, the coral ones. ') + 'With <strong>' + fit.m + '</strong> control points it is <strong>' + fit.miss.toFixed(3) + ' kW</strong> from the truth. ' + (t < 3 ? '' : same && same[0] > fit.m ? 'A full grid needs ' + same[0] + ' to do as well.' : same ? 'A full grid would do as well here.' : 'No full grid on the chart gets that close.');
    var F = P.frame($('sp-cost'), { h: 250, x: [40, 300], y: [0, 0.05 * Math.ceil(Math.max(full[0][1], log[0][1]) * 20 + 0.2)], yn: 4, yFmt: function (v) { return v.toFixed(2); }, xLabel: 'control points', yLabel: 'miss, kW', m: { l: 44, t: 28, r: 10 }, label: 'Miss by number of control points, for the T-spline and for full grids' }), path = function (L, c) { P.el('path', { d: P.path(L.map(function (q) { return [F.sx(q[0]), F.sy(q[1])]; })), fill: 'none', stroke: c, 'stroke-width': 2.6, 'stroke-linejoin': 'round' }, F.g); }, L = log.filter(function (q) { return q[0] <= 300; }), z = L[L.length - 1];
    path(full, C.blueMark); full.forEach(function (q) { P.el('circle', { cx: F.sx(q[0]), cy: F.sy(q[1]), r: 4.5, fill: C.blueMark, stroke: '#fff', 'stroke-width': 1.5 }, F.g); }); path(L, C.redMark); P.el('circle', { cx: F.sx(z[0]), cy: F.sy(z[1]), r: 7, fill: C.sun, stroke: C.ink, 'stroke-width': 2 }, F.g); root.dataset.ready = '1';
  }
  K.player(root, null, function (dt) { if (swing) { var s = swing + dt / 7; if (s >= 1) { swing = 0; setL(Math.log10(cheapest().L)); } else { setL(-4 + 9 * s); swing = s; } } if (mode === 'surface' && performance.now() - (cam.touched || 0) > 5000) { cam.az += dt * 0.07; top3.draw(); } });
  start(); P.fit(root, function () { if (mode === 'surface') boards(); else draw(); });
})();
