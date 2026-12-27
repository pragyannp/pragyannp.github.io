/* insurance.js: a small copy of the insurance project's underwriting desk, which runs in the visitor's own browser.
   boosted forest     how often somebody like this claims, for four kinds of claims
   Bayes              moves that by the person's own past
   claims process     a closed form for the cost of a year, seen through an aversion to risk
   utility            six criteria for five terms, added up with the weights
   Bayesian network   fills the questions that somebody leaves open, and follows any evidence
   The live figure (insurance-live.js) and the moving pictures of the slides use it. Everything it has learnt is in
   insurance-data.js, which the project wrote with scripts/export_for_website.py. Nothing a visitor types leaves the page. */
(function () {
  'use strict';
  var D = window.PNP_RISKDATA; if (!D) return;
  var S = D.settings, KINDS = D.kinds, NAMES = Object.keys(D.criteria), ACTIONS = ['reward', 'accept', 'charge more', 'add an excess', 'decline'];
  var PRICE = [1 - S.reward, 1, 1 + S.surcharge, 1, 1], EXCESS = 3, DECLINE = 4, T = S.tolerance, col = {}; D.columns.forEach(function (c, i) { col[c] = i; });
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  // ---------- trees: [column, limit, below it, not below it], or a leaf in hundred-thousandths ----------
  function drop(t, x) { while (typeof t !== 'number') t = x[t[0]] < t[1] ? t[2] : t[3]; return t; }
  function sum(trees, x, to) { var s = 0; for (var i = 0, n = to === undefined ? trees.length : to; i < n; i++) s += drop(trees[i], x); return s / 1e5; }
  function row(d) {
    var x = new Float64Array(D.columns.length); x[col.driver_age] = d.age; x[col.years_driving] = d.years; x[col.licence_age] = d.age - d.years; x[col.vehicle_value] = d.value; x[col.kg_per_hp] = d.power; x[col.price] = d.price || 0;
    ['cover=' + d.cover, 'payment=' + d.payment, 'area=' + d.area].forEach(function (c) { if (c in col) x[col[c]] = 1; }); return x;
  }
  var full = function (d) { return d.cover === 'COMP_E' || d.cover === 'COMP_N'; };
  function usualPrice(d) { return Math.exp(D.tariff.level + sum(D.tariff.trees, row(d))); }
  function rates(d, rounds) { var x = row(d); return KINDS.map(function (k) { return k === 'own' && !full(d) ? 0 : Math.exp(D.level[k] + sum(D.forest[k], x, rounds === undefined ? undefined : 4 * rounds)); }); }

  // ---------- one driver: what is known before the decision ----------
  function know(d, past) { // past: [claims for others, claims for the own car] in the last years, or nothing
    var usual = usualPrice(d), price = d.price || usual * (d.times || 1); if (!d.price) d = Object.assign({}, d, { price: price });
    var x = row(d), plain = rates(d), k = { price: price, usual: usual, plain: plain, rate: plain, spread: Math.exp(D.spread.level + sum(D.spread.trees, x)), scale: clamp(Math.pow(d.value / D.own.value, D.own.slope), 0.5, 2.5) };
    if (past) { var y = Math.min(S.years, d.years), u = update(past, [(plain[0] + plain[1]) * y, (plain[2] + plain[3]) * y]); k.moved = u; k.rate = [plain[0] * u[0], plain[1] * u[0], plain[2] * u[1], plain[3] * u[1]]; }
    var q = [1, clamp(Math.log(price / usual), -0.8, 0.8), 0, d.payment === 'A' ? 0 : 1, d.age / 10 - 4.5, 0, Math.log(usual) - 6], s = 0; q.forEach(function (v, i) { s += v * D.reaction.b[i]; }); k.leaves = Math.exp(s); return k;
  }
  // Bayes: the proneness starts at 1 with a certainty of so many expected claims, and every past claim moves it
  function update(n, m) { var p = D.past; return [(p.strength_liability + n[0] + p.from_own * n[1]) / (p.strength_liability + m[0] + p.from_own * m[1]), (p.strength_own + n[1] + p.from_liability * n[0]) / (p.strength_own + m[1] + p.from_liability * m[0])]; }

  // ---------- the cost of a year ----------
  function own(list, scale) { var a = D.own.scales, t = clamp((scale - a[0]) / (a[1] - a[0]) * (a[2] - 1), 0, a[2] - 1), i = Math.min(a[2] - 2, Math.floor(t)); return list[i] + (list[i + 1] - list[i]) * (t - i); }
  function each(what, less, scale) { var m = D.amounts[what + (less ? ' less' : '')]; return [m.others, m.injury, own(m.own, scale), m.rest]; }
  function total(r, a) { return r[0] * a[0] + r[1] * a[1] + r[2] * a[2] + r[3] * a[3]; }
  function sides(r, a, f) { return f(r[0] * a[0] + r[1] * a[1], D.past.spread_liability) + f(r[2] * a[2] + r[3] * a[3], D.past.spread_own); }
  function year(k, less) {
    return { mean: total(k.rate, each('mean', less, k.scale)), log: sides(k.rate, each('up', less, k.scale), function (v, a) { return -a * Math.log(Math.max(1 - v / a, 1e-9)); }), bad: 1 - Math.exp(sides(k.rate, each('above', less, k.scale), function (v, a) { return -a * Math.log(1 + v / a); })) };
  }

  // ---------- six criteria ----------
  function utility(y, worst, best, c) { var z = clamp((y - worst) / (best - worst), 0, 1); return Math.abs(c) < 1e-9 ? z : Math.expm1(-c * z) / Math.expm1(-c); }
  function weights(scores) { var s = NAMES.map(function (n) { return scores && scores[n] !== undefined ? scores[n] : D.scores[n]; }), t = s.reduce(function (a, b) { return a + b; }, 0); return s.map(function (v) { return v / t; }); }
  function judge(k) { // for each of the five terms: what comes of it, and the six utilities
    var a = year(k, false), b = year(k, true), kept = a.mean - b.mean, fair = (a.mean + D.fee) / (1 - S.expenses), pa = D.past.spread_liability, hurt = 1 - Math.pow(1 + k.rate[1] / pa, -pa);
    return ACTIONS.map(function (_, j) {
      var y = j === EXCESS ? b : a, paid = k.price * PRICE[j] + (j === EXCESS ? kept : 0), stay = j === DECLINE ? 0 : Math.exp(-k.leaves * Math.pow(paid / k.price, D.reaction.slope)), income = k.price * (PRICE[j] - S.expenses) - D.fee, sure = income - T * (j === DECLINE ? 0 : y.log);
      var v = { margin: sure, loyalty: stay, fairness: j === DECLINE ? D.criteria.fairness[0] : Math.exp(Math.abs(Math.log(paid / fair))), 'bad year': j === DECLINE ? 0 : y.bad, injuries: j === DECLINE ? 0 : hurt, certainty: j === DECLINE ? 0 : k.spread };
      var u = NAMES.map(function (n) {
        var c = D.criteria[n], curve = n === 'margin' ? (c[1] - c[0]) / T : c[2], g = utility(v[n], c[0], c[1], curve);
        return n === 'loyalty' || n === 'fairness' ? g : n === 'margin' ? stay * g + (1 - stay) * utility(0, c[0], c[1], curve) : stay * g + (1 - stay);
      });
      return { u: u, paid: paid, stay: stay, sure: sure, expected: income - y.mean, bad: v['bad year'], hurt: v.injuries, cost: a.mean, fair: fair };
    });
  }
  var value = function (u, w) { var s = 0; for (var i = 0; i < w.length; i++) s += u[i] * w[i]; return s; };
  var best = function (v) { return v.indexOf(Math.max.apply(null, v)); };
  var euros = function (w) { return (D.criteria.margin[1] - D.criteria.margin[0]) / w[0]; };

  // ---------- what an answer is worth before one has heard it ----------
  function counts(m, shape, n) { var out = [], p = shape / (shape + m), f = Math.pow(p, shape), left = 1; for (var i = 0; i < n - 1; i++) { out.push(f); left -= f; f *= (shape + i) / (i + 1) * (1 - p); } out.push(Math.max(left, 0)); return out; }
  function asking(k, w) {
    var m = [(k.plain[0] + k.plain[1]) * S.years, (k.plain[2] + k.plain[3]) * S.years], a = counts(m[0], D.past.strength_liability, 5), b = counts(m[1], D.past.strength_own, 9), all = 0, mean = [0, 0, 0, 0, 0], mass = 0, then = [];
    a.forEach(function (pa, i) { b.forEach(function (pb, j) { var u = update([i, j], m), v = judge(Object.assign({}, k, { rate: [k.plain[0] * u[0], k.plain[1] * u[0], k.plain[2] * u[1], k.plain[3] * u[1]] })).map(function (x) { return value(x.u, w); }), p = pa * pb; all += p * Math.max.apply(null, v); mass += p; v.forEach(function (x, n) { mean[n] += p * x; }); then.push([p, best(v)]); }); });
    var now = best(mean), other = 0; then.forEach(function (t) { if (t[1] !== now) other += t[0]; }); return { worth: Math.max(all - Math.max.apply(null, mean), 0) / mass * euros(w), changes: other / mass };
  }

  // ---------- the Bayesian network: variable elimination ----------
  var NET = D.net, NODES = Object.keys(NET), size = {}; NODES.forEach(function (n) { size[n] = NET[n].states.length; });
  function factor(names, v) { return { n: names, v: v }; }
  function joined(a, b) { // the product of two tables
    var names = a.n.concat(b.n.filter(function (x) { return a.n.indexOf(x) < 0; })), len = names.reduce(function (s, x) { return s * size[x]; }, 1), out = new Float64Array(len), at = names.map(function () { return 0; }), step = function (f) { var s = {}, k = 1; for (var i = f.n.length - 1; i >= 0; i--) { s[f.n[i]] = k; k *= size[f.n[i]]; } return names.map(function (x) { return s[x] || 0; }); }, sa = step(a), sb = step(b), i = 0, j = 0;
    for (var o = 0; o < len; o++) { out[o] = a.v[i] * b.v[j]; for (var d = names.length - 1; d >= 0; d--) { at[d]++; i += sa[d]; j += sb[d]; if (at[d] < size[names[d]]) break; i -= sa[d] * at[d]; j -= sb[d] * at[d]; at[d] = 0; } } return factor(names, out);
  }
  function less(f, name, pick) { // sums a node out of a table, or keeps one of its states
    var k = f.n.indexOf(name), inner = 1, i; if (k < 0) return f; for (i = k + 1; i < f.n.length; i++) inner *= size[f.n[i]]; var r = size[name], out = new Float64Array(f.v.length / r);
    for (i = 0; i < out.length; i++) { var lo = i % inner, hi = (i - lo) * r; if (pick !== undefined) out[i] = f.v[hi + pick * inner + lo]; else for (var s = 0; s < r; s++) out[i] += f.v[hi + s * inner + lo]; } return factor(f.n.filter(function (x) { return x !== name; }), out);
  }
  function ask(target, told) {
    if (target in told) return NET[target].states.map(function (_, i) { return i === told[target] ? 1 : 0; });
    var fs = NODES.map(function (n) { var f = factor(NET[n].parents.concat(n), NET[n].table); Object.keys(told).forEach(function (t) { f = less(f, t, told[t]); }); return f; }), rest = NODES.filter(function (n) { return n !== target && !(n in told); });
    while (rest.length) {
      var pick = 0, low = Infinity; rest.forEach(function (n, i) { var near = {}; fs.forEach(function (f) { if (f.n.indexOf(n) >= 0) f.n.forEach(function (x) { near[x] = 1; }); }); var w = Object.keys(near).reduce(function (s, x) { return s * size[x]; }, 1); if (w < low) { low = w; pick = i; } });
      var n = rest.splice(pick, 1)[0], mine = fs.filter(function (f) { return f.n.indexOf(n) >= 0; }); fs = fs.filter(function (f) { return f.n.indexOf(n) < 0; }); fs.push(less(mine.reduce(joined), n));
    }
    var v = fs.reduce(joined).v, s = 0, out = []; for (var i = 0; i < v.length; i++) s += v[i]; for (i = 0; i < v.length; i++) out.push(v[i] / s); return out;
  }

  // ---------- questions that somebody leaves open: all likely people, and how likely each of them is ----------
  var KEYS = ['age', 'experience', 'area', 'power', 'car value', 'cover', 'payment'], FIELD = { age: 'age', experience: 'years', area: 'area', power: 'power', 'car value': 'value', cover: 'cover', payment: 'payment' }, among = function (v, at) { var i = 0; while (i < at.length && v >= at[i]) i++; return i; };
  var CODE = { age: function (v) { return among(v, [30, 40, 50, 65]); }, experience: function (v) { return among(v, [5, 15, 30]); }, area: function (v) { return v === 'U' ? 0 : 1; }, power: function (v) { return 2 - among(v, [10.5, 13.5]); }, 'car value': function (v) { return among(v, [20000, 30000]); }, cover: function (v) { return { TP: 0, TPG: 1, CC: 1, COMP_E: 2, COMP_N: 3 }[v]; }, payment: function (v) { return v === 'A' ? 0 : 1; }, price: function (v) { return among(v, [250, 400]); } };
  function people(d) {
    var told = {}, out = [], order = NODES.filter(function (n) { return KEYS.indexOf(n) >= 0; }), known = function (n) { return d[FIELD[n]] !== undefined && d[FIELD[n]] !== null; };
    KEYS.forEach(function (n) { if (known(n)) told[n] = CODE[n](d[FIELD[n]]); }); order.sort(function (a, b) { return depth(a) - depth(b); });
    var chance = function (n, at) { var t = NET[n], i = 0; t.parents.forEach(function (p) { i = i * size[p] + at[p]; }); return t.table[i * size[n] + at[n]]; };
    (function go(i, at, p) {
      if (i === order.length) { if (d.price) p *= chance('price', Object.assign({ price: CODE.price(d.price) }, at)); out.push([p, Object.assign({}, at)]); return; }
      var n = order[i], from = n in told ? told[n] : 0, to = n in told ? told[n] : size[n] - 1; for (var s = from; s <= to; s++) { at[n] = s; go(i + 1, at, p * chance(n, at)); }
    })(0, {}, 1);
    var sumAll = out.reduce(function (s, o) { return s + o[0]; }, 0), taken = sumAll; if (out.length > 400) { var up = 0, next = sumAll / 800, some = []; out.forEach(function (o) { up += o[0]; var k = 0; while (next < up) { k++; next += sumAll / 400; } if (k) some.push([k, o[1]]); }); out = some; taken = 400; } // out of thousands, 400 evenly spaced ones stand for all
    return out.map(function (o) { var p = { price: d.price, times: d.times }; KEYS.forEach(function (n) { p[FIELD[n]] = known(n) ? d[FIELD[n]] : D.middle[n][o[1][n]]; }); p.years = Math.min(p.years, p.age - 18); p.share = o[0] / taken; return p; });
  }
  var deep = {}; function depth(n) { return deep[n] !== undefined ? deep[n] : (deep[n] = NET[n].parents.reduce(function (m, p) { return Math.max(m, depth(p) + 1); }, 0)); }

  /* Everything about one driver. d holds what was answered, past the claims of the last three years, or nothing. */
  function assess(d, past) {
    var who = people(d), all = who.map(function (p) { return know(p, past); }), judged = all.map(judge), mean = function (f) { return all.reduce(function (s, k, i) { return s + who[i].share * f(k, judged[i]); }, 0); }, out = { people: who.length, one: who.length === 1 ? all[0] : null, known: all, who: who };
    out.rate = KINDS.map(function (_, j) { return mean(function (k) { return k.rate[j]; }); }); out.plain = KINDS.map(function (_, j) { return mean(function (k) { return k.plain[j]; }); }); out.price = mean(function (k) { return k.price; }); out.usual = mean(function (k) { return k.usual; }); out.moved = past ? [mean(function (k) { return k.moved[0]; }), mean(function (k) { return k.moved[1]; })] : null;
    out.terms = ACTIONS.map(function (a, j) { var o = { name: a, u: NAMES.map(function (_, n) { return mean(function (k, v) { return v[j].u[n]; }); }) }; ['paid', 'stay', 'sure', 'expected', 'bad', 'hurt', 'cost', 'fair'].forEach(function (x) { o[x] = mean(function (k, v) { return v[j][x]; }); }); return o; });
    var pa = D.past.spread_liability, pb = D.past.spread_own, zero = function (r, a) { return Math.pow(1 + r / a, -a); }; // a hundred possible years of this driver
    out.years = [mean(function (k) { return 1 - zero(k.rate[1], pa); }), mean(function (k) { return zero(k.rate[1], pa) - zero(k.rate[0] + k.rate[1], pa); }), mean(function (k) { return zero(k.rate[0] + k.rate[1], pa) * (1 - zero(k.rate[2] + k.rate[3], pb)); })]; out.years.push(1 - out.years[0] - out.years[1] - out.years[2]);
    out.place = D.cost.filter(function (c) { return c < out.terms[1].cost; }).length / D.cost.length;
    out.scored = function (w) { return out.terms.map(function (t) { return value(t.u, w); }); };
    out.asking = function (w) { var s = 0, c = 0; all.forEach(function (k, i) { var a = asking(k, w); s += who[i].share * a.worth; c += who[i].share * a.changes; }); return { worth: s, changes: c }; };
    return out;
  }
  // The card with three questions. It knows nothing of the past, as the counter doesn't either.
  function card(d, price) {
    var t = D.card, path = [], yes = function (q) { var m; if (/without an excess/.test(q)) return d.cover === 'COMP_N'; if (/^Full cover/.test(q)) return full(d); if ((m = q.match(/price.*€(\d+)/i))) return price < Number(m[1]); if ((m = q.match(/less than (\d+) years/))) return d.years < Number(m[1]); return null; };
    while (Array.isArray(t)) { var a = yes(t[0]); if (a === null) return null; path.push([t[0], a]); t = a ? t[1] : t[2]; } return { path: path, action: t.action };
  }
  // ---------- the influence diagram, drawn from one result. The live figure and the first slide use it ----------
  var TONE = { margin: '#6474e5', loyalty: '#2b9b88', fairness: '#d99a1e', 'bad year': '#a45bb0', injuries: '#e06a50', certainty: '#a3a3b9' };
  var PLACE = { // [column, row] on a wide sheet, and [column, row] on a narrow one, as shares of width and height
    driver: [0.1, 0.18, 0.17, 0.07], past: [0.1, 0.51, 0.5, 0.07], terms: [0.1, 0.86, 0.83, 0.07], much: [0.31, 0.1, 0.17, 0.25], often: [0.31, 0.42, 0.5, 0.25], price: [0.31, 0.86, 0.83, 0.25], year: [0.515, 0.26, 0.3, 0.43], stays: [0.515, 0.7, 0.72, 0.43], utility: [0.925, 0.5, 0.5, 0.93]
  };
  var ARCS = [['driver', 'often'], ['driver', 'much'], ['past', 'often'], ['terms', 'price'], ['terms', 'year'], ['much', 'year'], ['often', 'year'], ['price', 'stays'], ['year', 'margin'], ['year', 'fairness'], ['year', 'bad year'], ['year', 'injuries'], ['often', 'certainty'], ['price', 'margin'], ['price', 'fairness'], ['stays', 'loyalty']], STEP = { driver: 0, past: 0, terms: 0, much: 1, often: 1, price: 1, year: 2, stays: 2, utility: 4 };
  /* s: driver, past, often, much, price, year, stays, terms (words for each node), u and w (six numbers each), total. o.seen: how many columns are there; o.flow: 0 to 1, dots on the arrows */
  function diagram(ctx, W, H, s, o) {
    var K = window.PNP_K, C = window.PNP.C, slim = W < 560, px = slim ? 11.5 : W < 700 ? 12.5 : 13.5, rx = slim ? Math.min(54, W * 0.148) : W < 700 ? W * 0.084 : Math.min(78, W * 0.093), ry = slim ? 24 : 27, seen = o.seen === undefined ? 9 : o.seen, at = {}, order = ['loyalty', 'margin', 'fairness', 'bad year', 'injuries', 'certainty'];
    Object.keys(PLACE).forEach(function (n) { var p = PLACE[n]; at[n] = slim ? [p[2] * W, p[3] * H] : [p[0] * W - (W < 700 ? 34 * (p[0] - 0.1) : 0), p[1] * H]; }); at.utility = slim ? at.utility : [W - (W < 700 ? W * 0.068 + 1 : Math.min(56, W * 0.075) + 2), H / 2];
    order.forEach(function (n, i) { at[n] = slim ? [W * (i + 0.5) / 6, H * 0.69] : [W * (W < 700 ? 0.67 : 0.7), H * (0.08 + 0.168 * i)]; }); var bw = slim ? W / 6 - 12 : W * 0.115, bh = slim ? H * 0.1 : 9, here = function (n) { return K.clamp(seen - (STEP[n] === undefined ? 3 : STEP[n]), 0, 1); };
    var edge = function (a, b) { // from the rim of one node to the rim of the next
      var p = at[a], q = at[b], crit = STEP[b] === undefined, from = STEP[a] === undefined, A = from ? (slim ? [p[0], p[1] + bh / 2 + 6] : [p[0] + bw / 2 + (W < 700 ? 38 : 42), p[1]]) : slim ? [p[0], p[1] + ry] : [p[0] + rx, p[1]], B = crit ? (slim ? [q[0], q[1] - bh / 2 - 22] : [q[0] - bw / 2 - 7, q[1]]) : b === 'utility' ? (slim ? [q[0], q[1] - 30] : [q[0] - (W < 700 ? W * 0.068 + 1 : 46), q[1]]) : slim ? [q[0], q[1] - ry - 2] : [q[0] - rx - 2, q[1]];
      if (!slim && a === 'terms' && b === 'year') { A = [p[0] + rx, p[1] - ry * 0.55]; B = [q[0] - rx * 0.62, q[1] + ry * 0.84]; return [A, B, [W * 0.4, A[1]], [W * 0.425, H * 0.56]]; } return [A, B];
    };
    var curve = function (e, t) { var m = e[2] ? [e[2], e[3]] : slim ? [[e[0][0], (e[0][1] + e[1][1]) / 2], [e[1][0], (e[0][1] + e[1][1]) / 2]] : [[(e[0][0] + e[1][0]) / 2, e[0][1]], [(e[0][0] + e[1][0]) / 2, e[1][1]]], k = 1 - t; return [0, 1].map(function (i) { return k * k * k * e[0][i] + 3 * k * k * t * m[0][i] + 3 * k * t * t * m[1][i] + t * t * t * e[1][i]; }); };
    var arc = function (a, b, color, wide, go) { var e = edge(a, b), n = Math.round(24 * go); if (n < 1) return; ctx.strokeStyle = color; ctx.lineWidth = wide; ctx.beginPath(); ctx.moveTo(e[0][0], e[0][1]); for (var i = 1; i <= n; i++) { var q = curve(e, i / 24); ctx.lineTo(q[0], q[1]); } ctx.stroke(); if (go >= 1 && b !== 'utility' && STEP[b] !== undefined) K.head(ctx, e[1][0] + (slim ? 0 : 2), e[1][1] + (slim ? 2 : 0), slim ? 1.5708 : a === 'terms' && b === 'year' ? -1.25 : 0, 7, color); if (o.flow && go >= 1) { var d = curve(e, (o.flow * 1.6 + (a.length * 7 + b.length * 3) % 10 / 10) % 1); K.dot(ctx, d[0], d[1], 2.8, C.sun, C.ink, 1); } };
    ARCS.forEach(function (l) { arc(l[0], l[1], '#24244a55', 1.4, here(l[1])); }); order.forEach(function (n) { var i = NAMES.indexOf(n); arc(n, 'utility', TONE[n], Math.max(1, s.w[i] * 13), here('utility')); });
    var two = function (n, a, b, light) { var p = at[n]; ctx.globalAlpha = here(n); K.text(ctx, a, p[0], p[1] - (slim ? 6 : 7), { size: px, align: 'center', base: 'middle', color: light ? '#fff' : C.ink2 }); K.text(ctx, b, p[0], p[1] + (slim ? 8 : 10), { size: px + (slim ? 0.5 : 1.5), weight: 700, align: 'center', base: 'middle', color: light ? '#fff' : C.ink }); ctx.globalAlpha = 1; };
    [['driver', 'The driver'], ['past', 'Past claims'], ['much', 'How much'], ['often', 'How often'], ['price', 'They pay'], ['year', 'The year'], ['stays', 'Will they stay?']].forEach(function (n) { var p = at[n[0]]; ctx.globalAlpha = here(n[0]); ctx.beginPath(); ctx.ellipse(p[0], p[1], rx, ry, 0, 0, 6.2832); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = C.ink; ctx.stroke(); two(n[0], n[1], s[n[0]]); });
    ctx.globalAlpha = here('terms'); K.round(ctx, at.terms[0] - rx, at.terms[1] - ry, 2 * rx, 2 * ry, 0); ctx.fillStyle = C.sun; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = C.ink; ctx.stroke(); two('terms', 'The terms', s.terms);
    order.forEach(function (n) { // six criteria: how good each of them is, from 0 to 1
      var p = at[n], v = s.u[NAMES.indexOf(n)] * here(n); ctx.globalAlpha = here(n); ctx.fillStyle = '#24244a1c';
      if (slim) { ctx.fillRect(p[0] - bw / 2, p[1] - bh / 2, bw, bh); ctx.fillStyle = TONE[n]; ctx.fillRect(p[0] - bw / 2, p[1] + bh / 2 - bh * v, bw, bh * v); K.text(ctx, n[0].toUpperCase() + n.slice(1), p[0], p[1] - bh / 2 - 9, { size: Math.min(11.5, W / 34), weight: 600, align: 'center', color: C.ink }); }
      else { ctx.fillRect(p[0] - bw / 2, p[1] - bh / 2, bw, bh); ctx.fillStyle = TONE[n]; ctx.fillRect(p[0] - bw / 2, p[1] - bh / 2, bw * v, bh); K.text(ctx, n[0].toUpperCase() + n.slice(1), p[0] - bw / 2, p[1] - 11, { size: px, weight: 600, color: C.ink }); K.text(ctx, v.toFixed(2), p[0] + bw / 2 + 6, p[1] + 0.5, { size: px, base: 'middle' }); } ctx.globalAlpha = 1;
    });
    var u = at.utility, g = slim ? 31 : Math.min(50, W * 0.068); ctx.globalAlpha = here('utility'); ctx.beginPath(); ctx.moveTo(u[0] - g * (slim ? 2 : 1), u[1]); ctx.lineTo(u[0], u[1] - g); ctx.lineTo(u[0] + g * (slim ? 2 : 1), u[1]); ctx.lineTo(u[0], u[1] + g); ctx.closePath(); ctx.fillStyle = C.ink; ctx.fill(); two('utility', 'Utility', s.total.toFixed(3), true);
  }
  window.PNP_RISK = { diagram: diagram, TONE: TONE, D: D, S: S, KINDS: KINDS, NAMES: NAMES, ACTIONS: ACTIONS, assess: assess, know: know, rates: rates, row: row, drop: drop, judge: judge, value: value, best: best, euros: euros, weights: weights, utility: utility, update: update, asking: asking, ask: ask, card: card, usualPrice: usualPrice, NODES: NODES, counts: counts, year: year };
})();
