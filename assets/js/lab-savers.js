/* lab-savers.js: the income-fluctuation problem (Bewley, Huggett, Aiyagari) in partial equilibrium.
   max E sum b^t c^(1-g)/(1-g)  s.t.  a' = (1+r)a + y - c,  a' >= -limit, g = 2
   Solved by the endogenous grid method (Carroll 2006) on five income states (Rouwenhorst),
   then the stationary distribution is found by pushing mass forward on the same grid.
   Units: average yearly income = 1. */
(function () {
  'use strict';
  var root = document.querySelector('[data-live="savers"]');
  if (!root) return;
  var P = window.PNP, BLUE = PNP.C.blueMark, RED = PNP.C.redMark, INK = PNP.C.ink, G = 2, NA = 160, NY = 5, RHO = 0.9, AMAX = 60, INCOME = 50000;
  var $ = function (i) { return document.getElementById(i); }, pc = function (v) { return Math.round(v * 100) + '%'; };
  var sdI = P.slider('sv-s', pc, later), bI = P.slider('sv-b', function (v) { return v.toFixed(3); }, later), lI = P.slider('sv-l', function (v) { return v ? '$' + P.fmt(v * INCOME) : 'nothing'; }, later), rI = P.slider('sv-r', function (v) { return v + '%'; }, later), pI = P.slider('sv-p', function (v) { return '$' + P.fmt(v / 100 * INCOME); }, later);
  var wait = 0; function later() { cancelAnimationFrame(wait); wait = requestAnimationFrame(draw); }

  function income(sd) { // Rouwenhorst chain for log income with yearly persistence RHO
    var p = (1 + RHO) / 2, T = [[p, 1 - p], [1 - p, p]], n, i, j;
    for (n = 3; n <= NY; n++) { var Q = []; for (i = 0; i < n; i++) Q.push(new Array(n).fill(0)); for (i = 0; i < n - 1; i++) for (j = 0; j < n - 1; j++) { Q[i][j] += p * T[i][j]; Q[i][j + 1] += (1 - p) * T[i][j]; Q[i + 1][j] += (1 - p) * T[i][j]; Q[i + 1][j + 1] += p * T[i][j]; } for (i = 1; i < n - 1; i++) for (j = 0; j < n; j++) Q[i][j] /= 2; T = Q; }
    var spread = sd * Math.sqrt(NY - 1), y = [], w = [1, 4, 6, 4, 1].map(function (k) { return k / 16; }); for (i = 0; i < NY; i++) y.push(Math.exp(-spread + 2 * spread * i / (NY - 1)));
    var m = y.reduce(function (s, v, k) { return s + v * w[k]; }, 0); return { T: T, y: y.map(function (v) { return v / m; }), w: w };
  }
  function interp(X, Y, x) { var n = X.length; if (x <= X[0]) return Y[0] + (x - X[0]) * (Y[1] - Y[0]) / (X[1] - X[0]); var lo = 0, hi = n - 1; if (x >= X[hi]) return Y[hi] + (x - X[hi]) * (Y[hi] - Y[hi - 1]) / (X[hi] - X[hi - 1]); while (hi - lo > 1) { var m = (lo + hi) >> 1; if (X[m] <= x) lo = m; else hi = m; } return Y[lo] + (x - X[lo]) * (Y[hi] - Y[lo]) / (X[hi] - X[lo]); }

  function solve(p) {
    var I = income(p.sd), y = I.y, T = I.T, R = 1 + p.r, i, s, k, limit = -Math.min(p.limit, p.r > 0 ? 0.95 * y[0] / p.r : 1e9), a = [];
    for (i = 0; i < NA; i++) a.push(limit + (AMAX - limit) * Math.pow(i / (NA - 1), 3));
    var c = y.map(function (v) { return a.map(function (x) { return Math.max(1e-3, p.r * x + v); }); }), gap = 1, it = 0;
    while (gap > 1e-7 && it < 3000) { // Euler equation backwards from next year's plan
      it += 1; gap = 0; var nc = [];
      for (s = 0; s < NY; s++) {
        var A = [], C = []; for (i = 0; i < NA; i++) { var e = 0; for (k = 0; k < NY; k++) e += T[s][k] * Math.pow(c[k][i], -G); var ct = Math.pow(p.beta * R * e, -1 / G); C.push(ct); A.push((ct + a[i] - y[s]) / R); }
        var row = a.map(function (x) { return x < A[0] ? R * x + y[s] - limit : interp(A, C, x); }); for (i = 0; i < NA; i++) gap = Math.max(gap, Math.abs(row[i] - c[s][i])); nc.push(row);
      } c = nc;
    }
    // the same plan as a function of money in hand, on the points where the Euler equation holds exactly
    var plan = y.map(function (_, q) { var M = [], C = []; for (var n = 0; n < NA; n++) { var e = 0; for (var z = 0; z < NY; z++) e += T[q][z] * Math.pow(c[z][n], -G); var ct = Math.pow(p.beta * R * e, -1 / G); C.push(ct); M.push(ct + a[n]); } return { M: M, C: C }; });
    // where people end up: split each household's saving between its two nearest grid points
    var go = [], D = I.w.map(function (w) { var v = new Float64Array(NA); v[0] = w; return v; });
    for (s = 0; s < NY; s++) go.push(a.map(function (x, n) { var next = Math.max(limit, Math.min(AMAX, R * x + y[s] - c[s][n])), j = Math.min(NA - 2, Math.max(0, Math.floor((NA - 1) * Math.cbrt((next - limit) / (AMAX - limit))))); while (j > 0 && a[j] > next) j--; while (j < NA - 2 && a[j + 1] <= next) j++; return [j, (a[j + 1] - next) / (a[j + 1] - a[j])]; }));
    for (var t = 0; t < 6000; t++) {
      var E = I.w.map(function () { return new Float64Array(NA); }), diff = 0; for (s = 0; s < NY; s++) for (i = 0; i < NA; i++) { var m = D[s][i]; if (m < 1e-14) continue; var g = go[s][i]; for (k = 0; k < NY; k++) { var q = m * T[s][k]; E[k][g[0]] += q * g[1]; E[k][g[0] + 1] += q * (1 - g[1]); } }
      for (s = 0; s < NY; s++) for (i = 0; i < NA; i++) diff += Math.abs(E[s][i] - D[s][i]); D = E; if (diff < 1e-8) break;
    }
    return { a: a, c: c, y: y, w: I.w, T: T, D: D, R: R, limit: limit, plan: plan, its: it, steps: t };
  }
  // money = (1+r)a + y, before any borrowing
  function spendWith(m, s, money) { var q = m.plan[s]; return money <= q.M[0] ? money - m.limit : interp(q.M, q.C, money); }
  function spendAt(m, s, x) { return Math.min(m.R * x + m.y[s] - m.limit, interp(m.a, m.c[s], x)); }
  function shareSpent(m, s, x, pay) { return (spendAt(m, s, x + pay / m.R) - spendAt(m, s, x)) / pay; }
  function summary(m, p) {
    var L = [], s, i, mass = 0, A = 0, mpc = 0, hand = 0, bottom = 0; for (s = 0; s < NY; s++) for (i = 0; i < NA; i++) if (m.D[s][i] > 1e-13) { var w = m.D[s][i], q = shareSpent(m, s, m.a[i], p.pay); L.push({ a: m.a[i], w: w, q: q }); mass += w; A += w * m.a[i]; mpc += w * q; if (m.a[i] - m.limit < 2 / 52) hand += w; if (i === NA - 1) bottom += w; }
    L.sort(function (x, y) { return x.a - y.a; }); var cum = 0, acc = 0, gini = 0, groups = [0, 0, 0, 0, 0], top10 = 0;
    L.forEach(function (h) { var l0 = acc; acc += h.w * (h.a - m.limit); gini += h.w * (l0 + acc); var left = h.w, at = cum; while (left > 1e-15) { var g = Math.min(4, Math.floor(at * 5 + 1e-12)), room = g === 4 ? left : Math.min(left, (g + 1) / 5 - at); if (room <= 0) room = left; groups[g] += room * h.q * 5; at += room; left -= room; } var over = Math.max(0, cum + h.w - 0.9) - Math.max(0, cum - 0.9); top10 += over * (h.a - m.limit); cum += h.w; });
    // a single household with average wealth and certain income keeps spending growing at (bR)^(1/g)
    var rep = 1 - Math.pow(p.beta * m.R, 1 / G) / m.R;
    return { mass: mass, A: A, mpc: mpc, hand: hand, gini: acc > 0 ? 1 - gini / acc : 0, groups: groups, top10: acc > 0 ? top10 / acc : 0, rep: rep, edge: bottom };
  }
  window.SaversLab = { solve: solve, summary: summary, spendAt: spendAt, spendWith: spendWith };

  function draw() {
    var p = { sd: sdI(), beta: bI(), limit: lI(), r: rI() / 100, pay: pI() / 100 }, m = solve(p), S = summary(m, p), usd = function (v) { return (v < 0 ? '\u2212$' : '$') + P.fmt(Math.abs(Math.round(v * INCOME / 100) * 100)); }, k = function (v) { return (v < 0 ? '\u2212' : '') + '$' + Math.round(Math.abs(v) * INCOME / 1000) + 'k'; };
    $('sv-mpc').textContent = pc(S.mpc); $('sv-rep').textContent = pc(S.rep); $('sv-hand').textContent = pc(S.hand); $('sv-gini').textContent = S.gini.toFixed(2); $('sv-top').textContent = 'richest tenth hold ' + pc(S.top10);
    var x0 = Math.min(0, m.limit), box = $('sv-policy'), f = P.frame(box, { h: 290, m: { l: 58 }, x: [0, 4], y: [0, 2.4], xFmt: k, yFmt: k, yn: 5, xLabel: 'money in hand: savings, credit and this year’s income', label: 'Spending against money in hand' });
    P.el('path', { d: P.path([[f.sx(0), f.sy(0)], [f.sx(2.4), f.sy(2.4)]]), stroke: INK, 'stroke-width': 1.6, 'stroke-dasharray': '6 4', opacity: 0.6, fill: 'none' }, f.g);
    var at = function (s, cash) { return spendWith(m, s, cash + m.limit); }; // money in hand here counts unused credit
    [[0, RED], [2, INK], [4, BLUE]].forEach(function (q) { var L = []; for (var i = 1; i <= 160; i++) { var cash = i / 40; L.push([f.sx(cash), f.sy(Math.min(2.4, at(q[0], cash)))]); } P.el('path', { d: P.path(L), fill: 'none', stroke: q[1], 'stroke-width': 2.8 }, f.g); });
    P.hover(box, f, function (x) { var c = Math.max(0.05, Math.min(4, x)); return { html: 'With ' + usd(c) + ' in hand they spend<br>Bad year: <b>' + usd(at(0, c)) + '</b><br>Normal: <b>' + usd(at(2, c)) + '</b><br>Good: <b>' + usd(at(4, c)) + '</b>', x: f.sx(c), y: f.sy(Math.min(2.4, at(0, c))) }; });

    var names = ['Least wealthy', 'Second', 'Middle', 'Fourth', 'Wealthiest'], w = $('sv-who').clientWidth, f2 = P.frame($('sv-who'), { h: 250, x: [0, 5], y: [0, Math.max(0.2, Math.min(1, Math.max.apply(null, S.groups) * 1.2))], xTicks: [0.5, 1.5, 2.5, 3.5, 4.5], xFmt: function (v) { var n = names[Math.floor(v)]; return w < 520 ? ['Least', '2nd', 'Middle', '4th', 'Most'][Math.floor(v)] : n; }, yFmt: pc, yn: 4, label: 'Share of the payment spent, by wealth group' });
    S.groups.forEach(function (v, i) { var x = f2.sx(i + 0.16); P.el('rect', { x: x, width: f2.sx(i + 0.84) - x, y: f2.sy(v), height: f2.sy(0) - f2.sy(v), fill: BLUE }, f2.g); var t = P.el('text', { x: f2.sx(i + 0.5), y: f2.sy(v) - 8, 'text-anchor': 'middle', class: 'ref-t' }, f2.g); t.textContent = pc(v); });
    P.el('line', { class: 'ref', x1: f2.m.l, x2: f2.w - f2.m.r, y1: f2.sy(S.rep), y2: f2.sy(S.rep) }, f2.g);
    root.querySelector('.c-words').innerHTML = 'Give everyone ' + usd(p.pay) + ' and the crowd spends <b class="t-blue">' + pc(S.mpc) + '</b> of it within a year. A model with one average household says <b>' + pc(S.rep) + '</b>. ' + (S.mpc > S.rep * 1.5 ? 'The gap comes from people close to their limit and from everyone else saving in fear of a bad year. The average household has neither problem.' : 'With this little risk the two nearly agree, and the shortcut is safe.');
  }
  P.fit(root, draw);
})();
