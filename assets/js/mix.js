/* mix.js: a small copy of the marketing mix project's model, which runs in the visitor's own browser.
   price        what a new everyday price does to volume and margin, in 400 draws of the model
   promotion    what a promotion week does, and what it leaves in the till, if the maker of the goods pays a part of the discount
   credit       an invented shop with a letter, a display and a coupon, and six ways of sharing the credit between them
   The live figure (mix-live.js) uses it. Everything it knows is in mix-data.js, which the project wrote with scripts/export_for_website.py. */
(function () {
  'use strict';
  var D = window.PNP_MIXDATA; if (!D) return;
  var N = D.draws, M = D.kinds.length, open = function (p) { var b = atob(p[1]), n = b.length / 2, a = new Float64Array(n); for (var i = 0; i < n; i++) { var v = b.charCodeAt(2 * i) | b.charCodeAt(2 * i + 1) << 8; a[i] = (v > 32767 ? v - 65536 : v) / 32000 * p[0][i % M]; } return a; };
  var all = { price: open(D.price), lift: open(D.lift), early: open(D.early), dip: open(D.dip) };
  var of = function (name, i) { var out = new Float64Array(N); for (var k = 0; k < N; k++) out[k] = all[name][k * M + i]; return out; };
  var part = function (a, q) { var b = Array.prototype.slice.call(a).sort(function (x, y) { return x - y; }), k = (b.length - 1) * q, i = Math.floor(k); return b[i] + (k - i) * ((b[i + 1] === undefined ? b[i] : b[i + 1]) - b[i]); };
  var ask = function (a) { return [part(a, 0.05), part(a, 0.5), part(a, 0.95)]; }, share = function (a) { var n = 0; a.forEach(function (v) { if (v > 0) n++; }); return n / a.length; };

  var marginOf = function (e, step, m) { return Math.exp(e * step) * (Math.exp(step) - (1 - m)) / m - 1; };
  function price(i, change) {
    var step = Math.log1p(change), m = D.kinds[i].margin, e = of('price', i);
    return { volume: ask(e.map(function (v) { return Math.expm1(v * step); })), margin: ask(e.map(function (v) { return marginOf(v, step, m); })), history: { volume: Math.expm1(D.kinds[i].history * step), margin: marginOf(D.kinds[i].history, step, m) } };
  }
  var curve = function (x, early) { return (1 - Math.exp(-x * early)) / (1 - Math.exp(-early)); };
  function promotion(i, x, maker) {
    var c = D.kinds[i], strong = -Math.log1p(-c.cut), lift = of('lift', i), early = of('early', i), dip = of('dip', i), more = new Float64Array(N), earns = new Float64Array(N);
    for (var k = 0; k < N; k++) { var p = Math.exp(lift[k] * curve(x, early[k])); more[k] = p - 1; earns[k] = c.sales * (p * (1 - (1 - maker) * -Math.expm1(-strong * x) - (1 - c.margin)) - c.margin + c.margin * Math.expm1(dip[k] * x / D.past) * D.past); }
    return { volume: ask(more), dollars: ask(earns), sure: share(earns) };
  }

  // ---------- the invented shop ----------
  // 1,000 households without any luck in them. aimed: how strongly the letter goes to those who love the brand anyway
  function shop(aimed, letter, display) {
    var out = [], G = 201;
    for (var code = 0; code < 8; code++) { var many = 0, buy = 0, a = code & 1, b = code >> 1 & 1, c = code >> 2 & 1; for (var g = 0; g < G; g++) { var love = (g + 0.5) / G, p = 0.5 * (1 - aimed) + aimed * love, there = (a ? p : 1 - p) * (b ? 0.4 : 0.6) * (c ? 0.2 : 0.8); many += there; buy += there * (0.02 + 0.15 * love + letter * a + display * b + 0.06 * c); } out.push({ met: [a, b, c], many: 1000 * many / G, buy: 1000 * buy / G }); }
    return out;
  }
  function credit(aimed, letter, display) {
    var S = shop(aimed, letter, display), who = [0, 1, 2], zero = function () { return [0, 0, 0]; }, out = { first: zero(), last: zero(), equal: zero(), fading: zero() }, all = 0, met = zero();
    S.forEach(function (s) {
      var path = who.filter(function (k) { return s.met[k]; }), n = path.length; path.forEach(function (k) { met[k] += s.many; }); if (!n) return; all += s.buy;
      var w = path.map(function (_, j) { return Math.pow(0.5, (n - 1 - j) / 2); }), sum = w.reduce(function (x, y) { return x + y; }, 0);
      out.first[path[0]] += s.buy; out.last[path[n - 1]] += s.buy; path.forEach(function (k, j) { out.equal[k] += s.buy / n; out.fading[k] += s.buy * w[j] / sum; });
    });
    // Markov: a chain that only ever goes forward (letter, display, coupon), and what is lost when one of them leads to nothing
    var START = 3, to = [0, 1, 2, 3].map(function () { return { next: [0, 0, 0], buy: 0, all: 0 }; });
    S.forEach(function (s) { var at = START; who.forEach(function (k) { if (s.met[k]) { to[at].next[k] += s.many; to[at].all += s.many; at = k; } }); to[at].buy += s.buy; to[at].all += s.many; });
    var chance = function (without) { var c = [0, 0, 0, 0]; [2, 1, 0, START].forEach(function (k) { if (k === without) return; var t = to[k], v = t.buy; who.forEach(function (j) { if (j !== without) v += t.next[j] * c[j]; }); c[k] = v / t.all; }); return c[START]; };
    var whole = chance(-1), loss = who.map(function (k) { return 1 - chance(k) / whole; }), sum = loss[0] + loss[1] + loss[2]; out.markov = loss.map(function (v) { return v / sum * all; });
    // Shapley: what each adds to every team it can join
    var worth = function (team) { return S.reduce(function (v, s) { var any = false, inside = who.every(function (k) { if (s.met[k]) any = true; return !s.met[k] || team[k]; }); return v + (any && inside ? s.buy : 0); }, 0); };
    out.shapley = who.map(function (k) { var rest = who.filter(function (j) { return j !== k; }), v = 0; for (var code = 0; code < 4; code++) { var team = [0, 0, 0]; if (code & 1) team[rest[0]] = 1; if (code & 2) team[rest[1]] = 1; var n = team[0] + team[1] + team[2], before = worth(team); team[k] = 1; v += (n === 1 ? 1 : 2) / 6 * (worth(team) - before); } return v; });
    return { rules: out, all: all, truth: [letter * met[0], display * met[1], 0.06 * met[2]] };
  }
  window.PNP_MIX = { D: D, price: price, promotion: promotion, credit: credit, part: part };
})();
