/* tickets.js: a small copy of the art valuation project's model, which runs in the visitor's own browser.
   the crowd       how many of the 206 people would buy which evening at which price, in 160 versions that the survey leaves possible
   one stranger    160 versions times 64 hidden characters; every answer makes some of them likelier (Bayes), and so the next answer can be guessed
   the bill        the lowest ticket that pays for the evening with a certainty of 90%
   The live figure (tickets-live.js) uses it. Everything it knows is in tickets-data.js, which the project wrote with
   scripts/export_for_website.R: curves of the whole crowd and draws of the posterior. Nothing a visitor answers leaves the page. */
(function () {
  'use strict';
  var D = window.PNP_ARTDATA; if (!D) return;
  var S = D.draws, Z = D.z.length / 4, N = S * Z, UNIT = 50, col = {}; D.names.forEach(function (n, i) { col[n] = i; });
  var open = function (s) { var b = atob(s), a = new Float32Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i) / 250; return a; };
  var crowd = open(D.demand), fee = open(D.fee), T = D.prices.length, STEP = D.prices[1];
  var sigmoid = function (v) { return 1 / (1 + Math.exp(-v)); }, P = function (s, n) { return D.post[s][col[n]]; };
  var mean = function (a) { for (var s = 0, i = 0; i < a.length; i++) s += a[i]; return s / a.length; };
  var part = function (a, q) { var b = Array.prototype.slice.call(a).sort(function (x, y) { return x - y; }), k = (b.length - 1) * q, i = Math.floor(k); return b[i] + (k - i) * ((b[i + 1] === undefined ? b[i] : b[i + 1]) - b[i]); };

  // ---------- the crowd: one number for each version of the model ----------
  function guests(e, price, exaggeration) {
    var p = Math.min(D.top, price * (exaggeration || 1)), i = Math.min(T - 2, Math.floor(p / STEP)), u = p / STEP - i, k = e.people * 9 + e.stage * 3 + e.online, out = new Float64Array(S);
    for (var s = 0; s < S; s++) { var at = (s * 27 + k) * T + i; out[s] = crowd[at] * (1 - u) + crowd[at + 1] * u; } return out;
  }
  function yearly(price) { var i = Math.min(T - 2, Math.floor(price / STEP)), u = price / STEP - i, out = new Float64Array(S); for (var s = 0; s < S; s++) out[s] = fee[s * T + i] * (1 - u) + fee[s * T + i + 1] * u; return out; }
  // money per visitor of the exhibition, how surely it covers the cost, and the lowest ticket that covers it in nine of ten versions
  function evening(e, price, cost, exaggeration) {
    var g = guests(e, price, exaggeration), m = g.map(function (v) { return v * price; }), ok = 0; m.forEach(function (v) { if (v >= cost) ok++; });
    var lowest = null; for (var p = 5; p <= 100 && lowest === null; p += 5) if (part(guests(e, p, exaggeration).map(function (v) { return v * p; }), 0.1) >= cost) lowest = p;
    return { guests: mean(g), low: part(g, 0.1), high: part(g, 0.9), money: mean(m), moneyLow: part(m, 0.1), moneyHigh: part(m, 0.9), sure: ok / S, lowest: cost > 0 ? lowest : 0 };
  }

  // ---------- one stranger ----------
  var U = [0, 1, 2, 3].map(function () { return new Float64Array(N); });      // night, content, goodwill, and thrift: how heavy a rupee is for this one
  for (var s = 0; s < S; s++) for (var r = 0; r < 4; r++) for (var z = 0; z < Z; z++) { for (var h = 0, d = 0; d < 4; d++) h += P(s, 'S' + (r + 1 + 4 * d)) * D.z[d * Z + z]; U[r][s * Z + z] = r === 3 ? Math.exp(h) : h; }
  var CARDS = [{ price: [60, 30], level: [[1, 1, 1], [0, 0, 0]] }, { price: [100, 60], level: [[2, 2, 2], [1, 1, 1]] }, { price: [30, 100], level: [[1, 1, 2], [0, 2, 0]] }];
  var weigh = function (s, price) { var f = D.steps[Math.round(price)], v = 0; for (var k = 0; k < f.length; k++) v += f[k] * P(s, 'w' + (k + 1)); return v * D.top / UNIT; };
  var worth = function (s, l) { var v = 0; for (var k = 0; k < 3; k++) v += (l[k] < 1 ? -1 : l[k] > 1 ? P(s, 'second') : 0) * P(s, 'b' + (k + 1)); return v; };
  var scale = function (v, m) { return (v - m[0]) / m[1]; };
  function stranger(a) {      // what is known about this person so far: gave, interest, pocket, bid, yes, cards
    var g = a.gave === undefined ? 0 : scale(a.gave, D.scale.gave), i = a.interest === undefined ? 0 : scale(a.interest, D.scale.interest), k = a.pocket === undefined ? 0 : scale(Math.log(a.pocket), D.scale.pocket), me = { w: new Float64Array(N).fill(1 / N) }, rupee = [], night = [], good = [];
    for (var s = 0; s < S; s++) { rupee[s] = P(s, 'lambda') * Math.exp(P(s, 'rich') * k); night[s] = P(s, 'alpha') + g * P(s, 'g1') + i * P(s, 'g2'); good[s] = g * P(s, 'h1') + i * P(s, 'h2'); }
    var each = function (f) { for (var s = 0; s < S; s++) { var go = f(s); for (var z = 0; z < Z; z++) go(s * Z + z); } };
    var learn = function (p) { var sum = 0, n; for (n = 0; n < N; n++) { me.w[n] *= p[n]; sum += me.w[n]; } for (n = 0; n < N; n++) me.w[n] /= sum; };
    var expect = function (p) { for (var v = 0, n = 0; n < N; n++) v += me.w[n] * p[n]; return v; };
    var yes = function (amount) { var p = new Float64Array(N); each(function (s) { var c = P(s, 'kf') + good[s], m = P(s, 'sf') * rupee[s] * (weigh(s, amount) - weigh(s, 50)); return function (n) { p[n] = sigmoid(c + U[2][n] - m * U[3][n]); }; }); return p; };
    var pick = function (t) {
      var c = CARDS[t], l = c.level.map(function (v) { return (v[0] + v[1] + v[2]) / 3 - 1; }), A = new Float64Array(N), B = new Float64Array(N), C = new Float64Array(N);
      each(function (s) { var f = weigh(s, 60), a = night[s] + worth(s, c.level[0]), b = night[s] + worth(s, c.level[1]), ma = rupee[s] * (weigh(s, c.price[0]) - f), mb = rupee[s] * (weigh(s, c.price[1]) - f); return function (n) { var x = Math.exp(a + U[0][n] + U[1][n] * l[0] - ma * U[3][n]), y = Math.exp(b + U[0][n] + U[1][n] * l[1] - mb * U[3][n]), d = 1 + x + y; A[n] = x / d; B[n] = y / d; C[n] = 1 / d; }; }); return [A, B, C];
    };
    me.fee = function (amount) { return expect(yes(amount)); };
    me.card = function (t) { return pick(t).map(expect); };
    me.curve = function (l) { var m = (l[0] + l[1] + l[2]) / 3 - 1, out = []; for (var q = 0; q <= D.top; q += 5) { var v = 0; for (var s = 0; s < S; s++) { var c = night[s] + worth(s, l), k = rupee[s] * (weigh(s, q) - weigh(s, 60)); for (var z = 0; z < Z; z++) { var n = s * Z + z; v += me.w[n] * sigmoid(c + U[0][n] + U[1][n] * m - k * U[3][n]); } } out.push([q, v]); } return out; };
    if (a.yes !== undefined) { var y = yes(a.bid); learn(a.yes ? y : y.map(function (v) { return 1 - v; })); }
    (a.cards || []).forEach(function (c, t) { if (c) learn(pick(t)[c - 1]); });
    return me;
  }
  window.PNP_ART = { guests: guests, yearly: yearly, evening: evening, stranger: stranger, CARDS: CARDS, mean: mean, part: part, D: D };
})();
