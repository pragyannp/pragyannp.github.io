/* lending.js: a small copy of the credit project's lending desk, which runs in the visitor's own browser.
   three forests     each has a small pupil that learnt to give its score from 13 questions, and together they speak with one voice
   the bent line     turns the score into a chance of payment difficulties
   two clocks        the default (a Cox process with the weather of Cox, Ingersoll and Ross) and the early end (learnt from earlier loans)
   the price         the interest at which the lender neither wins nor loses, and the highest risk that a loan at the cap still pays for
   the reasons       exact Shapley values of the trees, added up by topic
   The live figure (lending-live.js) and the moving pictures of the slides use it. Everything it has learnt is in lending-data.js, which
   the project wrote with scripts/export_for_website.py. Nothing a visitor types leaves the page. */
(function () {
  'use strict';
  var D = window.PNP_LENDDATA; if (!D) return;
  var N = D.columns.length, NAMES = D.pupils.map(function (p) { return p.name; }), col = {}; D.columns.forEach(function (c, i) { col[c] = i; });
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; }, sigmoid = function (z) { return 1 / (1 + Math.exp(-z)); };
  var between = function (list, at, x) { var i = 0; x = clamp(x, at[0], at[at.length - 1]); while (i < at.length - 2 && x > at[i + 1]) i++; return list[i] + (list[i + 1] - list[i]) * (x - at[i]) / (at[i + 1] - at[i]); };

  // ---------- the loan, and the answers in the words of the model ----------
  function rateOf(months) { return between(D.asked, D.months, months); } // a month, as the old lender asked for loans of this length
  function pay(credit, r, n) { return r > 1e-9 ? credit * r / (1 - Math.pow(1 + r, -n)) : credit / n; }
  function row(a) {
    var x = new Float64Array(N), A = pay(a.credit, rateOf(a.months), a.months), s = [a.s1, a.s2, a.s3].map(function (v) { return v === null || v === undefined ? NaN : v; }), known = s.filter(function (v) { return !isNaN(v); }), all = a.refused + a.loans;
    var set = { credit: a.credit, instalment: A, credit_to_instalment: a.credit / A, goods_to_credit: a.goods, income: a.income, credit_to_income: a.credit / a.income, instalment_to_income: A / a.income, burden: (A + a.running) / a.income, instalments_running: a.running, score_1: s[0], score_2: s[1], score_3: s[2],
      score_mean: known.length ? known.reduce(function (u, v) { return u + v; }, 0) / known.length : NaN, score_low: known.length ? Math.min.apply(null, known) : NaN, score_high: known.length ? Math.max.apply(null, known) : NaN, years_in_job: a.job, years_same_id: a.id, enquiries_year: a.asked, earlier_refused: a.refused, refused_share: all ? a.refused / all : NaN, earlier_approved: a.loans };
    D.columns.forEach(function (c, i) { x[i] = Math.fround(set[c]); }); return x;
  }

  // ---------- trees: [column, limit, below it, the others, 1 if a missing answer goes left, share that goes left], leaves in ten-thousandths ----------
  function left(t, x) { var v = x[t[0]]; return isNaN(v) ? !!t[4] : v < t[1]; }
  function drop(t, x) { while (typeof t !== 'number') t = left(t, x) ? t[2] : t[3]; return t; }
  function sum(trees, x, to) { var s = 0; for (var i = 0, n = to === undefined ? trees.length : to; i < n; i++) s += drop(trees[i], x); return s / 1e4; }
  function line(b, v) { return sigmoid(b[0] + b[2] * v + (b[1] - b[2]) * Math.min(v + 1, 0) + (b[3] - b[2]) * Math.max(v - 1, 0)); }
  function risk(x) {
    var s = D.pupils.map(function (p) { return sum(p.trees, x); }), v = 0; D.pupils.forEach(function (p, j) { v += p.voice * s[j]; });
    var z = (v - D.voice[0]) / D.voice[1]; return { score: z, pd: line(D.line, z), each: D.pupils.map(function (p, j) { return line(p.line, (s[j] - p.middle) / p.wide); }) };
  }

  // ---------- Shapley values of a tree, exact (Lundberg's TreeSHAP) ----------
  function shap(t, x, out, scale) {
    function walk(n, m, zero, one, f) {
      m = m.map(function (q) { return [q[0], q[1], q[2], q[3]]; }); var l = m.length, i; m.push([f, zero, one, l ? 0 : 1]);
      for (i = l - 1; i >= 0; i--) { m[i + 1][3] += one * m[i][3] * (i + 1) / (l + 1); m[i][3] = zero * m[i][3] * (l - i) / (l + 1); }
      if (typeof n === 'number') { for (i = 1; i < m.length; i++) { var w = less(m, i).reduce(function (a, q) { return a + q[3]; }, 0); out[m[i][0]] += scale * w * (m[i][2] - m[i][1]) * n; } return; }
      var go = left(n, x), iz = 1, io = 1, k = -1; for (i = 1; i < m.length; i++) if (m[i][0] === n[0]) k = i; if (k > 0) { iz = m[k][1]; io = m[k][2]; m = less(m, k); }
      walk(n[2], m, iz * n[5], go ? io : 0, n[0]); walk(n[3], m, iz * (1 - n[5]), go ? 0 : io, n[0]);
    }
    function less(m, i) { // the path without its step i
      var q = m.map(function (e) { return e.slice(); }), l = q.length - 1, n = q[l][3], o = q[i][2], z = q[i][1], j, t; for (j = l - 1; j >= 0; j--) { if (o) { t = q[j][3]; q[j][3] = n * (l + 1) / ((j + 1) * o); n = t - q[j][3] * z * (l - j) / (l + 1); } else q[j][3] = q[j][3] * (l + 1) / (z * (l - j)); }
      for (j = i; j < l; j++) { q[j][0] = q[j + 1][0]; q[j][1] = q[j + 1][1]; q[j][2] = q[j + 1][2]; } q.pop(); return q;
    }
    walk(t, [], 1, 1, -1);
  }
  function push(x) { var out = new Float64Array(N); D.pupils.forEach(function (p) { p.trees.forEach(function (t) { if (typeof t !== 'number') shap(t, x, out, p.voice / D.voice[1] / 1e4); }); }); return out; }
  function reasons(x) { // topic by topic, compared with the usual customer who got a yes. The strongest first
    var v = push(x); return Object.keys(D.topics).map(function (t) { return [t, D.topics[t].reduce(function (a, i) { return a + v[i] - D.approved[i]; }, 0)]; }).sort(function (a, b) { return b[1] - a[1]; });
  }

  // ---------- two clocks and the price ----------
  function early(credit, months) { // the chance to end in each month, from a grid of lengths and amounts
    var at = D.months, i = 0; while (i < at.length - 2 && months > at[i + 1]) i++; var u = clamp((months - at[i]) / (at[i + 1] - at[i]), 0, 1), out = new Float64Array(months), m = function (k, t) { var g = D.clock[k]; return between(g.map(function (r) { return r[Math.min(t, r.length - 1)]; }), D.credits, credit); };
    for (var t = 0; t < months - 1; t++) out[t] = u === 0 ? m(i, t) : u === 1 ? m(i + 1, t) : (1 - u) * m(i, t) + u * m(i + 1, t); return out;
  }
  function clear(rate, t) { var k = D.weather[0], s = D.weather[1], g = Math.sqrt(k * k + 2 * s * s * rate), e = Math.expm1(g * t), low = (g + k) * e + 2 * g; return Math.pow(2 * g * Math.exp((g + k) * t / 2) / low, 2 * k / (s * s)) * Math.exp(-2 * rate * e / low); }
  function stays(pd, months) { // the chance that nothing has gone wrong until month k, in the shared weather: the closed form of the CIR model
    var goal = Math.log(1 - Math.min(pd, 1 - 1e-9)), rate = -12 * goal / D.window, out = new Float64Array(months + 1), i;
    if (goal < -1e-8) for (i = 0; i < 12; i++) rate *= goal / Math.log(clear(rate, D.window / 12)); // a little faster, so that 13% stays 13% whatever the years are like
    for (i = 0; i <= months; i++) out[i] = clear(rate, i / 12); return out;
  }
  function worth(pd, credit, r, months, e) { // what a loan at the interest r is worth to the lender
    var A = pay(credit, r, months), q = stays(pd, months), owed = credit, alive = 1, v = Math.pow(1 + D.funding, -1 / 12), w = v, total = -credit, time = 0, lost = 0;
    for (var k = 1; k <= months; k++) { var d = 1 - q[k] / q[k - 1], rest = Math.max(owed * (1 + r) - A, 0); total += w * alive * ((1 - d) * (A + e[k - 1] * rest) + d * (1 - D.loss) * owed); lost += alive * d * D.loss * owed; time += alive; alive *= (1 - d) * (1 - e[k - 1]); owed = rest; w *= v; }
    return { value: total, months: time, lost: lost };
  }
  function search(f, high, steps) { var low = 0; for (var i = 0; i < steps; i++) { var m = (low + high) / 2; if (f(m)) low = m; else high = m; } return (low + high) / 2; }
  function limit(credit, months, e, cap) { return search(function (p) { return worth(p, credit, cap / 12, months, e).value > 0; }, 0.95, 14); }
  function fairRate(pd, credit, months, e) { return 12 * search(function (r) { return !(worth(pd, credit, Math.max(r, 1e-7), months, e).value > 0); }, 0.25, 17); }

  function decide(a, cap) {
    var x = row(a), r = risk(x), e = early(a.credit, a.months), c = cap || D.cap, l = limit(a.credit, a.months, e, c), votes = r.each.filter(function (p) { return p <= l; }).length, rate = rateOf(a.months);
    return { x: x, pd: r.pd, score: r.score, each: r.each, limit: l, votes: votes, verdict: votes === 3 ? 'yes' : votes ? 'look' : 'no', fair: fairRate(r.pd, a.credit, a.months, e), cap: c, rate: 12 * rate, instalment: pay(a.credit, rate, a.months), early: e, stays: stays(r.pd, a.months), run: worth(r.pd, a.credit, c / 12, a.months, e) };
  }
  function moved(a, key, v) { var b = Object.assign({}, a); if (key === 'scores') ['s1', 's2', 's3'].forEach(function (n) { if (b[n] !== null && b[n] !== undefined) b[n] = v; }); else b[key] = v; if (key === 'scores' && [b.s1, b.s2, b.s3].every(function (q) { return q === null || q === undefined; })) b.s2 = v; return b; }
  function map(a, kx, ky, xs, ys, cap) { // two answers of one person at once. z: the risk at every place, over: the risk less what the loan can carry there, so that 0 is where a yes becomes a no
    var z = [], over = [], kept = {}, whole = function (n) { return Math.max(6, Math.round(n / 6) * 6); };
    ys.forEach(function (y) { xs.forEach(function (x) { var b = moved(moved(a, kx, x), ky, y), r = risk(row(b)).pd, n = whole(b.months), k = n + '|' + Math.round(b.credit / 1e5); if (kept[k] === undefined) kept[k] = limit(b.credit, n, early(b.credit, n), cap || D.cap); z.push(r); over.push(r - kept[k]); }); }); return { nx: xs.length, ny: ys.length, z: z, over: over };
  }
  function others(rows, kin, n, i) { // how often one group hears yes against everybody else of its kind. i: 3 all people, 4 only those who would have paid
    var a = 0, b = 0; kin.forEach(function (m) { if (m === n) return; var r = rows[m], w = r[6] * (i === 4 ? 1 - r[5] : 1); a += w * r[i]; b += w; }); return rows[n][i] / (a / b);
  }
  function own(a, key, at) { return at.map(function (v) { return risk(row(moved(a, key, v))).pd; }); } // the line of one person (ICE)

  window.PNP_LEND = { D: D, NAMES: NAMES, row: row, risk: risk, sum: sum, drop: drop, left: left, push: push, reasons: reasons, early: early, stays: stays, worth: worth, limit: limit, fairRate: fairRate, decide: decide, own: own, moved: moved, map: map, others: others, pay: pay, rateOf: rateOf, line: line, usual: function () { return Object.assign({}, D.usual); } };
})();
