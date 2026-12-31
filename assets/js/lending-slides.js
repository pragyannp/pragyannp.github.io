/* lending-slides.js: the moving pictures of the credit project's slides. Each is painted as a function of the time that has
   passed, uses the project's own small model (lending.js), and ends as a finished picture. stages.js plays them. */
(function () {
  'use strict';
  var R = window.PNP_LEND, K = window.PNP_K, P = window.PNP; if (!R || !K) return;
  var D = R.D, C = P.C, kept = new Map(), span = function (t, a, b) { return K.ease((t - a) / (b - a)); }, mix = function (a, b, t) { return a + (b - a) * t; }, AMBER = '#d99a1e', TREES = [C.greenMark, C.blueMark, AMBER], GREY = '#b9b9cb';
  var dice = function (seed) { return function () { seed = seed * 48271 % 2147483647; return seed / 2147483647; }; }, pc = function (v, d) { return (100 * v).toFixed(d === undefined ? 1 : d) + '%'; };
  window.PNP_FILMS = window.PNP_FILMS || {};
  function show(name, len, make) {
    var get = function (cv) { if (!kept.has(cv)) { var f = { t: len }, paint = make(); f.board = K.board(cv, function (ctx, w, h) { if (w > 160 && h > 200) paint(ctx, w, h, f.t); }); f.board.size(); kept.set(cv, f); } return kept.get(cv); };
    window.PNP_FILMS[name] = function (cv) { var f = get(cv); return { len: len, at: function (t) { f.t = t; f.board.draw(); }, end: function () { f.t = len; f.board.draw(); } }; };
    [].slice.call(document.querySelectorAll('canvas[data-play="' + name + '"]')).forEach(get);
  }
  var line = function (ctx, x0, y0, x1, y1, color, w) { ctx.strokeStyle = color || C.ink; ctx.lineWidth = w || 1.5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
  var fade = function (ctx, a, f) { if (a <= 0) return; ctx.save(); ctx.globalAlpha *= Math.min(1, a); f(); ctx.restore(); };
  var curve = function (ctx, pts, color, w, to) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); var n = pts.length - 1, e = to === undefined ? n : n * to; pts.forEach(function (p, i) { if (i > e + 1) return; var q = p; if (i > e) { var a = pts[i - 1], u = e - i + 1; q = [mix(a[0], p[0], u), mix(a[1], p[1], u)]; } ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); ctx.stroke(); };
  // The invented applicants of the slides
  var TORN = { credit: 550000, months: 36, income: 140000, running: 10000, goods: 0.9, job: 2, s1: null, s2: 0.42, s3: 0.36, loans: 2, refused: 1, asked: 3, id: 5 }, POOR = { credit: 700000, months: 48, income: 110000, running: 20000, goods: 0.8, job: 0.5, s1: null, s2: 0.14, s3: 0.16, loans: 1, refused: 4, asked: 5, id: 2 };

  // 1. One applicant walks through three forests. Every tree says a little more risk or a little less, and each forest arrives at its own number
  show('grove', 7.4, function () {
    var d = R.decide(TORN), x = d.x, rows = D.pupils.map(function (p) { return p.trees.map(function (t) { return R.drop(t, x); }); }), big = Math.max.apply(null, rows.map(function (r) { return Math.max.apply(null, r.map(Math.abs)); })), n = rows[0].length;
    var path = D.pupils.map(function (p, j) { var s = 0, out = [R.line(p.line, -p.middle / p.wide)]; rows[j].forEach(function (v) { s += v / 1e4; out.push(R.line(p.line, (s - p.middle) / p.wide)); }); return out; });
    return function (ctx, w, h, t) {
      var slim = w < 460, px = slim ? 12.5 : 14.5, each = (h - 138) / 3, cols = slim ? 15 : 20, rowsN = Math.ceil(n / cols), k = Math.min(n, Math.floor(n * Math.pow(K.clamp((t - 0.4) / 5.4, 0, 1), 1.3)));
      R.NAMES.forEach(function (name, j) {
        var y0 = each * j, gx = (w - (slim ? 76 : 96)) / cols, gy = (each - 38) / rowsN; K.text(ctx, name, 0, y0 + 15, { size: px + 1, weight: 700, color: C.ink });
        rows[j].forEach(function (v, i) { var X = gx * (i % cols + 0.5), Y = y0 + 34 + gy * (Math.floor(i / cols) + 0.5), on = i < k, s = Math.min(gx, gy) * (0.2 + 0.26 * Math.sqrt(Math.abs(v) / big)); line(ctx, X, Y, X, Y + gy * 0.38, on ? C.ink : GREY, 1.6); K.dot(ctx, X, Y - 1, on ? s : Math.min(gx, gy) * 0.18, on ? (v > 0 ? C.redMark : C.greenMark) : '#dcdce6'); });
        K.text(ctx, pc(path[j][k]), w, y0 + 34 + (each - 38) / 2 + 6, { size: slim ? 17 : 21, weight: 700, align: 'right', color: C.ink });
      });
      var y = h - 62, max = 0.4, X2 = function (p) { return 6 + (w - 12) * Math.min(p, max) / max; }, L = X2(d.limit), go = span(t, 6, 7.2); fade(ctx, span(t, 5.6, 6.2), function () {
        ctx.fillStyle = 'rgba(58,142,124,.2)'; ctx.fillRect(6, y, L - 6, 14); ctx.fillStyle = 'rgba(225,93,66,.22)'; ctx.fillRect(L, y, w - 6 - L, 14); line(ctx, L, y - 14, L, y + 22, C.ink, 2.6);
        path.forEach(function (p, j) { K.dot(ctx, X2(p[n]), y + 7, 9, TREES[j], '#fff', 2); }); K.text(ctx, 'limit of this loan', L, y + 40, { size: px - 0.5, weight: 640, align: L > w * 0.7 ? 'right' : 'center', color: C.ink });
      });
      fade(ctx, go, function () { var yes = path.filter(function (p) { return p[n] <= d.limit; }).length; K.text(ctx, yes === 3 ? 'All three stay below it, so yes' : yes ? 'They don’t agree, so a person looks' : 'All three are above it, so no', 0, h - 4, { size: px + 0.5, weight: 700, color: C.ink }); [0, 1, 2].sort(function (a, b) { return path[a][n] - path[b][n]; }).forEach(function (j, up) { var name = R.NAMES[j]; K.text(ctx, slim ? name[0] : name, X2(path[j][n]), y - 6 - up * 15, { size: px - 1.5, weight: 600, align: 'center', color: C.ink }); }); });
    };
  });

  // 2. The search: every dot is one setting of the knobs. The best third of each round goes on to more data
  show('knockout', 7.8, function () {
    var F = R.NAMES.map(function (n) { var t = D.trials.filter(function (r) { return r[0] === n; }), rounds = [1, 2, 3].map(function (k) { return t.filter(function (r) { return r[1] === k; }); }).filter(function (r) { return r.length; }), v = t.map(function (r) { return r[4]; }); return { name: n, rounds: rounds, low: Math.min.apply(null, v), high: Math.max.apply(null, v) }; });
    return function (ctx, w, h, t) {
      var slim = w < 460, px = slim ? 12 : 14, each = h / 3;
      F.forEach(function (f, j) {
        var y0 = each * j + 30, low = each * (j + 1) - 34, s = 0.35 * j, y = function (v) { return mix(low, y0, (v - f.low) / (f.high - f.low)); }, X = function (r, i, n) { return w * (0.06 + 0.33 * r) + (w * 0.23) * (n > 1 ? i / (n - 1) : 0.5); }, last = f.rounds.length - 1, best = f.rounds[last].slice().sort(function (a, b) { return a[4] - b[4]; })[0];
        K.text(ctx, f.name, 0, each * j + 15, { size: px + 1.5, weight: 700, color: C.ink }); line(ctx, 0, low + 13, w, low + 13, '#24244a33', 1);
        f.rounds.forEach(function (r, k) {
          var next = f.rounds[k + 1] || [], at = 0.4 + s + 2.35 * k; fade(ctx, span(t, at, at + 0.4), function () { K.text(ctx, P.fmt(r[0][2]) + ' people', w * (0.06 + 0.33 * k), low + 28, { size: px - 1.5 }); });
          r.forEach(function (o, i) {
            var on = span(t, at + 0.9 * i / r.length, at + 0.9 * i / r.length + 0.3), stays = k === last ? o[3] === best[3] : next.some(function (q) { return q[3] === o[3]; }), judged = span(t, at + 1.4, at + 1.8), x = X(k, i, r.length), Y = y(o[4]); if (!on) return;
            if (k && on) { var was = f.rounds[k - 1], m = was.findIndex(function (q) { return q[3] === o[3]; }); if (m >= 0) fade(ctx, 0.3 * on, function () { line(ctx, X(k - 1, m, was.length), y(was[m][4]), x, Y, TREES[j], 1.4); }); }
            fade(ctx, stays ? on : on * (1 - 0.68 * judged), function () { K.dot(ctx, x, mix(y0 - 24, Y, on), (slim ? 4.5 : 6) + (k === last && stays ? 3 * judged : 0), stays || judged < 0.5 ? (k === last && stays && judged > 0.5 ? C.sun : TREES[j]) : GREY, k === last && stays && judged > 0.5 ? C.ink : '#fff', k === last && stays && judged > 0.5 ? 2.2 : 1.2); if (o[5]) K.dot(ctx, x, mix(y0 - 24, Y, on), slim ? 8 : 10, null, C.redMark, 2); });
          });
        });
      });
      fade(ctx, span(t, 0.8, 1.4), function () { K.dot(ctx, w - (slim ? 84 : 96), 10, 7, null, C.redMark, 2); K.text(ctx, 'set by hand', w, 15, { size: px - 1, align: 'right' }); });
    };
  });

  // 3. What was promised and what came. The raw forests stand beside the line, a straight line brings them close, the bent one mends the ends
  show('promises', 7.4, function () {
    var W = [['Nothing', 'As the forests say it'], ['Platt', 'After one straight line'], ['Bent line', 'After the line that may bend']], pts = W.map(function (q) { return D.reliability[q[0]]; }), top = 0; pts.forEach(function (p) { p.forEach(function (q) { top = Math.max(top, q[0], q[1]); }); }); top *= 1.06;
    var ece = pts.map(function (p) { return p.reduce(function (a, q) { return a + Math.abs(q[0] - q[1]); }, 0) / p.length; });
    return function (ctx, w, h, t) {
      var slim = w < 460, px = slim ? 13 : 15, x0 = 44, low = h - 50, y0 = 76, size = Math.min(w - x0 - 8, low - y0), X = function (v) { return x0 + (w - x0 - 10) * v / top; }, Y = function (v) { return low - size * v / top; }, k = t < 3.2 ? 0 : t < 6 ? 1 : 2, u = k === 0 ? 1 : k === 1 ? span(t, 3.2, 4.4) : span(t, 6, 7.2), a = pts[Math.max(0, k - 1)], b = pts[k];
      [0, 0.1, 0.2, 0.3, 0.4].forEach(function (g) { if (g > top) return; line(ctx, x0, Y(g), w - 10, Y(g), '#24244a22', 1); K.text(ctx, Math.round(100 * g) + '%', x0 - 7, Y(g) + 4, { size: px - 2, align: 'right' }); K.text(ctx, Math.round(100 * g) + '%', X(g), low + 18, { size: px - 2, align: 'center' }); });
      ctx.setLineDash([6, 6]); line(ctx, X(0), Y(0), X(top), Y(top), C.ink, 2); ctx.setLineDash([]); K.text(ctx, 'promised', w - 10, low + 38, { size: px - 1, weight: 640, align: 'right', color: C.ink }); K.text(ctx, 'came', 4, y0 - 10, { size: px - 1, weight: 640, color: C.ink });
      b.forEach(function (q, i) { var on = k ? 1 : span(t, 0.3 + 0.13 * i, 0.7 + 0.13 * i), x = X(mix(a[i][0], q[0], u)), z = mix(a[i][1], q[1], u); if (!on) return; var y = Y(z); line(ctx, x, y, x, Y(mix(a[i][0], q[0], u)), 'rgba(225,93,66,.6)', 3); K.dot(ctx, x, mix(low, y, on), slim ? 6 : 8, C.blueMark, '#fff', 2); });
      K.text(ctx, W[k][1], 0, 18, { size: px + 2, weight: 700, color: C.ink }); fade(ctx, span(t, 1.6, 2.2), function () { K.text(ctx, 'off by ' + (100 * mix(k ? ece[k - 1] : ece[0], ece[k], u)).toFixed(1) + ' points on average', 0, 40, { size: px }); });
    };
  });

  // 3b. The threshold. What a good loan brings and a bad one costs, and then a walk over the hill of all cuts (reports/threshold_curve.csv, the exam)
  show('cut', 7.7, function () {
    var Q = D.cut, n = Q.at.length, most = Math.max.apply(null, Q.value), least = Math.min(0, Math.min.apply(null, Q.value)), P = [['Best F2', C.blueMark], ['Highest value', C.greenMark], ['One half', C.redMark]].map(function (p) { return { name: p[0], color: p[1], at: Q.picks[p[0]] }; }), star = Q.good / (Q.good + Q.bad);
    var of = function (list, c) { var i = 0; while (i < n - 2 && Q.at[i + 1] < c) i++; return mix(list[i], list[i + 1], K.clamp((c - Q.at[i]) / (Q.at[i + 1] - Q.at[i]), 0, 1)); };
    return function (ctx, w, h, t) {
      var slim = w < 460, px = slim ? 12.5 : 15, long = w - 8, a = span(t, 0.2, 1), b = span(t, 0.8, 2), unit = long / Q.bad;
      K.text(ctx, 'A good loan brings ' + Q.good.toFixed(1), 0, 15, { size: px, weight: 700, color: C.ink }); ctx.fillStyle = C.greenMark; ctx.fillRect(0, 23, unit * Q.good * a, 15);
      fade(ctx, span(t, 0.7, 1), function () { K.text(ctx, 'A bad one costs ' + Q.bad.toFixed(1), 0, 59, { size: px, weight: 700, color: C.ink }); }); ctx.fillStyle = C.redMark; ctx.fillRect(0, 67, unit * Q.bad * b, 15);
      fade(ctx, span(t, 2, 2.5), function () { K.text(ctx, slim ? 'So a yes pays up to a risk of ' + pc(star, 0) : 'So a yes pays for itself up to a risk of about ' + pc(star, 0), 0, 105, { size: px + 1, weight: 700, color: C.ink }); });
      var top = 162, low = h - 116, x = function (c) { return 6 + (w - 14) * c / 0.5; }, y = function (v) { return low - (low - top) * (v - least) / (most - least); }, go = K.clamp((t - 2.8) / 4.6, 0, 1), c = mix(Q.at[0], 0.5, K.ease(go) * 0.35 + go * 0.65);
      if (t < 2.5) return; line(ctx, 0, y(0), w, y(0), '#24244a55', 1.4); [0.1, 0.2, 0.3, 0.4, 0.5].forEach(function (v) { K.text(ctx, Math.round(100 * v) + '%', x(v), low + 19, { size: px - 2, align: v > 0.49 ? 'right' : 'center' }); });
      var best = Q.at[Q.value.indexOf(most)], hill = function (from, to, color) { if (to <= from) return; ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x(from), y(0)); ctx.lineTo(x(from), y(of(Q.value, from))); Q.at.forEach(function (v, i) { if (v > from && v < to) ctx.lineTo(x(v), y(Q.value[i])); }); ctx.lineTo(x(to), y(of(Q.value, to))); ctx.lineTo(x(to), y(0)); ctx.closePath(); ctx.fill(); };
      hill(Q.at[0], Math.min(c, best), 'rgba(58,142,124,.45)'); hill(best, c, 'rgba(225,93,66,.4)'); curve(ctx, Q.at.filter(function (v) { return v < c; }).map(function (v) { return [x(v), y(of(Q.value, v))]; }).concat([[x(c), y(of(Q.value, c))]]), C.ink, 3, 1);
      P.forEach(function (p, i) { if (c < p.at - 0.001) return; var X = x(p.at), Y = y(of(Q.value, p.at)), up = i === 0 && slim ? 35 : 19, left = i !== 1, edge = slim && i === 0; line(ctx, X, Y, X, Y - up, C.ink, 2); K.dot(ctx, X, Y, 6, p.color, '#fff', 2); K.text(ctx, p.name + ', ' + pc(p.at, p.at === 0.5 ? 0 : 1), edge ? 0 : X + (left ? 4 : 8) * (left ? -1 : 1), Y - up + (edge ? -4 : 2), { size: px - 1, weight: 700, align: left && !edge ? 'right' : 'left', color: C.ink }); });
      if (go < 1) K.dot(ctx, x(c), y(of(Q.value, c)), 8, C.sun, C.ink, 2.4);
      var yes = of(Q.approved, c), hit = of(Q.caught, c), m = slim ? 24 : 36, k; for (k = 0; k < m; k++) K.dot(ctx, w * (k + 0.5) / m, h - 66, slim ? 4.6 : 5.6, k < Math.round(yes * m) ? C.greenMark : C.redMark);
      K.text(ctx, pc(yes, yes > 0.99 ? 1 : 0) + ' hear a yes', 0, h - 38, { size: px, weight: 700, color: C.ink }); K.text(ctx, 'worth ' + of(Q.value, c).toFixed(1) + ' per 100 asked for', w, h - 38, { size: px, weight: 700, align: 'right', color: C.ink });
      K.text(ctx, pc(hit, 0) + ' of the defaults are caught', 0, h - 14, { size: px, color: C.ink });
    };
  });

  // 4. SMOTE invents defaults between real ones. If that happens before the split, the exam is full of cousins of what the model has learnt
  show('invented', 8.4, function () {
    var u = dice(77), n01 = function () { return Math.sqrt(-2 * Math.log(u())) * Math.cos(6.2832 * u()); }, good = [], bad = [], made = [], i; for (i = 0; i < 88; i++) good.push([0.5 + 0.2 * n01(), 0.5 + 0.2 * n01()]); for (i = 0; i < 8; i++) bad.push([0.6 + 0.17 * n01(), 0.58 + 0.17 * n01()]);
    [good, bad].forEach(function (g) { g.forEach(function (p) { p[0] = K.clamp(p[0], 0.03, 0.97); p[1] = K.clamp(p[1], 0.05, 0.95); }); });
    for (i = 0; i < 56; i++) { var a = bad[i % 8], near = bad.filter(function (b) { return b !== a; }).sort(function (p, q) { return Math.hypot(p[0] - a[0], p[1] - a[1]) - Math.hypot(q[0] - a[0], q[1] - a[1]); }).slice(0, 5), b = near[Math.floor(5 * u())], s = u(); made.push([a, b, [mix(a[0], b[0], s), mix(a[1], b[1], s)]]); }
    var T = D.trap, BARS = [['F2 that one would report', T['reported f2'], GREY], ['the same model on real customers', T['real f2'], C.redMark], ['no invented people, a better cut', T.honest, C.blueMark]];
    return function (ctx, w, h, t) {
      var slim = w < 460, px = slim ? 12.5 : 14.5, low = h * 0.6, X = function (v) { return w * v; }, Y = function (v) { return 26 + (low - 34) * v; };
      K.text(ctx, t < 2 ? 'One in twelve gets into difficulties' : 'New ones are invented between the real ones', 0, 14, { size: px + 1, weight: 700, color: C.ink });
      good.forEach(function (p, k) { var on = span(t, 0.008 * k, 0.3 + 0.008 * k); K.dot(ctx, X(p[0]), Y(p[1]), (slim ? 3.6 : 5) * on, '#a9b4f3'); });
      made.forEach(function (m, k) { var at = 2 + 0.045 * k, on = span(t, at, at + 0.35); if (!on) return; fade(ctx, 0.5 * (1 - span(t, at + 0.3, at + 0.9)), function () { line(ctx, X(m[0][0]), Y(m[0][1]), X(m[1][0]), Y(m[1][1]), C.redMark, 1.4); }); K.dot(ctx, X(m[2][0]), Y(m[2][1]), (slim ? 4 : 5.5) * on, '#fff', C.redMark, 1.8); });
      bad.forEach(function (p, k) { var on = span(t, 0.9 + 0.06 * k, 1.2 + 0.06 * k); K.dot(ctx, X(p[0]), Y(p[1]), (slim ? 5.5 : 7.5) * on, C.redMark, '#fff', 1.5); });
      var y1 = low + 30, gap = (h - y1) / 3; BARS.forEach(function (b, k) { var v = span(t, 5.4 + 0.9 * k, 6.4 + 0.9 * k), y = y1 + gap * k; fade(ctx, span(t, 5.2 + 0.9 * k, 5.5 + 0.9 * k), function () { K.text(ctx, b[0], 0, y, { size: px, weight: 600, color: C.ink }); ctx.fillStyle = b[2]; ctx.fillRect(0, y + 7, (w - 62) * b[1] * v, Math.min(20, gap - 26)); K.text(ctx, (b[1] * v).toFixed(2), (w - 62) * b[1] * v + 8, y + 7 + Math.min(20, gap - 26) / 2 + 5, { size: px + 1.5, weight: 700, color: C.ink }); }); });
    };
  });

  // 5. Partial dependence. First one answer moves, and 26 lines become one. Then two answers move, and a landscape rises, turns and lies down as a map (the full desk, reports/risk_maps.csv)
  show('moves', 11.4, function () {
    var u = dice(4242), crowd = [], i, M = window.PNP_MAP, G = D.map, g = { nx: G.nx, ny: G.ny, z: G.risk, usual: 0.0807, low: Math.min.apply(null, G.risk), high: Math.max.apply(null, G.risk) }, c = D.curves.scores, n = c.at.length;
    for (i = 0; i < 26; i++) crowd.push({ credit: 5000 * Math.round(30 + 170 * u()), months: [12, 24, 36, 48][Math.floor(4 * u())], income: 5000 * Math.round(14 + 40 * u()), running: u() < 0.6 ? 0 : 20000 * u(), goods: 0.75 + 0.3 * u(), job: 14 * u() * u(), s1: null, s2: 0.12 + 0.6 * u(), s3: 0.12 + 0.6 * u(), loans: Math.floor(6 * u()), refused: Math.floor(3 * u() * u()), asked: Math.floor(5 * u()), id: 14 * u() });
    var L = crowd.map(function (a) { return R.own(a, 'scores', c.at); }), top = 0.42, tint = function (v) { return M.css(M.tone(v, { usual: 0.0807, low: 0.02, high: 0.4 })); }, HIGH = [0.04, 0.06, 0.1, 0.14, 0.18, 0.24, 0.3].map(function (v) { return [v, M.level(g, v)]; }), border = M.level(g, 0.5, G.yes), homes = [M.level(g, 0.25, G.people), M.level(g, 0.6, G.people)];
    return function (ctx, w, h, t) {
      var slim = w < 460, px = slim ? 12.5 : 14.5, h1 = h * 0.33, x0 = 36, low = h1 - 22, X = function (k) { return x0 + (w - x0 - 6) * k / (n - 1); }, Y = function (v) { return low - (low - 26) * Math.min(v, top) / top; }, go = K.clamp((t - 0.3) / 2.6, 0, 1), m = span(t, 2.9, 3.9), e = (n - 1) * go, a = Math.min(n - 2, Math.floor(e));
      K.text(ctx, 'One answer moves, the bureau scores', 0, 14, { size: px + 1, weight: 700, color: C.ink }); [0, 0.1, 0.2, 0.3, 0.4].forEach(function (v) { line(ctx, x0, Y(v), w - 6, Y(v), '#24244a22', 1); if (Math.round(10 * v) % 2 === 0) K.text(ctx, Math.round(100 * v) + '%', x0 - 6, Y(v) + 4, { size: px - 2, align: 'right' }); });
      [0, Math.round((n - 1) / 2), n - 1].forEach(function (k, z) { K.text(ctx, c.at[k].toFixed(1), X(k), low + 16, { size: px - 2, align: z === 2 ? 'right' : 'center' }); });
      ctx.globalAlpha = 0.85 - 0.4 * m; L.forEach(function (l) { ctx.lineWidth = 1.6; for (var k = 0; k <= a; k++) { var f = Math.min(1, e - k), v = mix(l[k], l[k + 1], f); if (f <= 0) break; ctx.strokeStyle = tint((l[k] + v) / 2); ctx.beginPath(); ctx.moveTo(X(k), Y(l[k])); ctx.lineTo(X(k + f), Y(v)); ctx.stroke(); } if (go < 1) K.dot(ctx, X(e), Y(mix(l[a], l[a + 1], e - a)), 2.6, C.ink); }); ctx.globalAlpha = 1;
      if (m) { var mean = c.mean.map(function (v, k) { return [X(k), Y(v)]; }); curve(ctx, mean, '#ffffff', 8, m); curve(ctx, mean, C.ink, 4, m); }
      var y1 = h1 + 34, bx = 40, bw = w - bx - 6, bh = h - y1 - 38, up = span(t, 3.9, 5.6), lie = K.ease(K.clamp((t - 6.2) / 2, 0, 1)); if (t < 3.7) return;
      fade(ctx, span(t, 3.7, 4.2), function () { K.text(ctx, lie < 0.5 ? 'Two answers move, and form a landscape of risk' : 'The risk map, seen from above', 0, h1 + 18, { size: px + 1, weight: 700, color: C.ink }); });
      fade(ctx, span(t, 3.8, 4.5), function () { if (lie < 1) M.land(ctx, bx, y1, bw, bh, g, lie, up); else M.paint(ctx, bx, y1, bw, bh, g); });
      if (lie < 1) return; var on = span(t, 8.3, 9.4), taken = []; ctx.save(); ctx.beginPath(); ctx.rect(bx, y1, bw * on, bh); ctx.clip(); HIGH.forEach(function (q) { M.draw(ctx, bx, y1, bw, bh, q[1], 'rgba(36,36,74,.62)', 1.1); }); homes.forEach(function (q) { M.draw(ctx, bx, y1, bw, bh, q, '#ffffff', 2.4, [1, 5]); }); ctx.restore();
      fade(ctx, span(t, 9.2, 9.7), function () { HIGH.forEach(function (q, k) { M.label(ctx, bx, y1, bw, bh, q[1], Math.round(100 * q[0]) + '%', 0.16 + 0.12 * (k % 4), px - 2, taken, border); }); });
      var b = span(t, 9.6, 10.6); if (b) { ctx.save(); ctx.beginPath(); ctx.rect(bx, y1, bw * b, bh); ctx.clip(); M.draw(ctx, bx, y1, bw, bh, border, '#ffffff', 7); M.draw(ctx, bx, y1, bw, bh, border, C.ink, 3.6); ctx.restore(); }
      fade(ctx, span(t, 8.3, 8.8), function () { K.text(ctx, G.x[0] + '', bx, h - 20, { size: px - 2 }); K.text(ctx, G.x[1] + '', bx + bw, h - 20, { size: px - 2, align: 'right' }); K.text(ctx, G.y[1].toFixed(1), bx - 6, y1 + 11, { size: px - 2, align: 'right' }); K.text(ctx, G.y[0].toFixed(1), bx - 6, y1 + bh, { size: px - 2, align: 'right' }); K.text(ctx, slim ? '→ length    ↑ bureau scores' : '→ length of the loan    ↑ bureau scores', bx, h - 3, { size: px - 1, weight: 640, color: C.ink }); });
      fade(ctx, span(t, 10.4, 11), function () { K.text(ctx, 'yes', bx + bw - 12, y1 + 26, { size: px + 6, weight: 700, align: 'right', color: '#fff' }); K.text(ctx, 'no', bx + bw - 12, y1 + bh - 12, { size: px + 6, weight: 700, align: 'right', color: '#fff' }); });
    };
  });

  // 6. From the usual approved customer to this one, topic by topic. The strongest pushes become the letter
  show('letter', 9.2, function () {
    var d = R.decide(POOR), why = R.reasons(d.x).filter(function (r) { return Math.abs(r[1]) > 0.02; }), start = d.score - R.reasons(d.x).reduce(function (a, r) { return a + r[1]; }, 0), z = [start]; why.forEach(function (r) { z.push(z[z.length - 1] + r[1]); }); var few = why.slice(0, 7), named = why.filter(function (r) { return r[1] > 0.05; }).slice(0, 4);
    var SHORT = { 'How little of the loan is covered by the goods': 'What the goods cover', 'The short time in your present job': 'Time in the job', 'The instalments compared with your income': 'Instalments and income', 'Recent changes of phone, papers or address': 'Changes of papers', 'The size and the length of the loan': 'Size and length', 'How your present and earlier loans are going': 'Other loans', 'The kind of loans you had before': 'Kind of loans before', 'Your credit bureau scores': 'Bureau scores', 'Recent enquiries about your credit': 'Enquiries', 'The short history with us': 'History with us' };
    return function (ctx, w, h, t) {
      var slim = w < 460, px = slim ? 12.5 : 14.5, half = h * 0.52, gap = (half - 30) / few.length, x0 = slim ? 128 : 168, lo = Math.min.apply(null, z) - 0.1, hi = Math.max.apply(null, z) + 0.1, X = function (v) { return x0 + (w - x0 - 56) * (v - lo) / (hi - lo); }, k = K.clamp((t - 0.7) / 0.62, 0, few.length);
      var sum = start; few.forEach(function (r, i) { var on = K.clamp(k - i, 0, 1), y = 26 + gap * i; if (!on && i) return; fade(ctx, on, function () { K.text(ctx, SHORT[r[0]] || r[0], 0, y + gap * 0.52, { size: px, weight: 600, base: 'middle', color: C.ink }); }); var a = X(sum), b = X(sum + r[1] * K.ease(on)); ctx.fillStyle = r[1] > 0 ? C.redMark : C.blueMark; ctx.fillRect(Math.min(a, b), y + gap * 0.18, Math.max(1, Math.abs(b - a)), gap * 0.66); if (on >= 1 && i < few.length - 1) line(ctx, b, y + gap * 0.84, b, y + gap * 1.18, '#24244a88', 1.2); sum += r[1] * K.ease(on); });
      K.text(ctx, 'the usual yes ' + pc(R.line(D.line, start), 0), X(start) - 4, 14, { size: px - 1, align: 'left' }); fade(ctx, span(t, 5, 5.5), function () { K.text(ctx, 'this customer ' + pc(d.pd, 0), w, 14, { size: px, weight: 700, align: 'right', color: C.ink }); });
      var y1 = half + 14, open = span(t, 5.3, 6); if (!open) return; ctx.save(); ctx.globalAlpha = open; ctx.fillStyle = '#fff'; ctx.shadowColor = '#24244a40'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4; ctx.fillRect(4, y1 + 30 * (1 - open), w - 8, h - y1 - 12); ctx.restore();
      fade(ctx, span(t, 5.8, 6.2), function () { K.text(ctx, 'We can’t offer you this loan. The main reasons are', 20, y1 + 28, { size: px, color: C.ink }); }); var lh = (h - y1 - 76) / 4; named.forEach(function (r, i) { fade(ctx, span(t, 6.3 + 0.5 * i, 6.7 + 0.5 * i), function () { K.text(ctx, (i + 1) + '.  ' + (slim && r[0].length > 34 ? SHORT[r[0]] || r[0] : r[0]), 20, y1 + 46 + lh * (i + 0.55), { size: px + 0.5, weight: 700, color: C.ink }); }); });
      fade(ctx, span(t, 8.3, 8.8), function () { K.text(ctx, slim ? 'A person can look at it again.' : 'You may ask for a person to look at it again.', 20, h - 22, { size: px - 1 }); });
    };
  });

  // 7. The weather moves everybody's default clock. Below it a hundred loans, each with two clocks of its own
  show('twoclocks', 8.3, function () {
    var n = 36, kp = D.weather[0], sg = D.weather[1], best = null, e = R.early(500000, n), rate = -Math.log(1 - 0.12) / 12, s, i;
    for (s = 1; s < 60; s++) { var u = dice(1000 + 97 * s), n01 = function () { return Math.sqrt(-2 * Math.log(u())) * Math.cos(6.2832 * u()); }, x = 1, X = [1]; for (i = 1; i <= n * 4; i++) { x = Math.max(0.02, x + kp * (1 - x) / 48 + sg * Math.sqrt(x / 48) * n01()); X.push(x); } var top = Math.max.apply(null, X), at = X.indexOf(top) / 4; if (top > 1.9 && top < 2.9 && at > 13 && at < 22) { best = X; break; } best = best || X; }
    var v = dice(515), fate = []; for (i = 0; i < 100; i++) { var end = [n, 0]; for (var m = 1; m <= n; m++) { if (v() < 1 - Math.exp(-rate * best[4 * m])) { end = [m, 1]; break; } if (v() < e[m - 1]) { end = [m, 2]; break; } } fate.push(end); }
    var high = Math.max.apply(null, best) * 1.1;
    return function (ctx, w, h, t) {
      var slim = w < 460, px = slim ? 12.5 : 14.5, h1 = h * 0.33, now = n * K.clamp((t - 0.6) / 7.4, 0, 1), X = function (m) { return 4 + (w - 8) * m / n; }, Y = function (z) { return 26 + (h1 - 26) * (1 - z / high); };
      K.text(ctx, 'The weather, for everybody', 0, 14, { size: px + 1, weight: 700, color: C.ink }); var pts = []; for (var m = 0; m <= Math.floor(4 * now); m++) pts.push([X(m / 4), Y(best[m])]); line(ctx, 4, Y(1), w - 4, Y(1), '#24244a55', 1.2); K.text(ctx, 'usual', 9, Y(1) + 14, { size: px - 2 });
      if (pts.length > 1) { ctx.fillStyle = 'rgba(225,93,66,.16)'; ctx.beginPath(); ctx.moveTo(4, h1); pts.forEach(function (p) { ctx.lineTo(p[0], p[1]); }); ctx.lineTo(pts[pts.length - 1][0], h1); ctx.fill(); curve(ctx, pts, C.redMark, 3); K.dot(ctx, pts[pts.length - 1][0], pts[pts.length - 1][1], 6, C.redMark, '#fff', 2); } line(ctx, 4, h1, w - 4, h1, C.ink, 1.5);
      var y1 = h1 + 34, low = h - 34, cols = 20, gx = w / cols, gy = Math.min(gx * 1.15, (low - y1 - 10) / 5), r = Math.min(gx, gy) * 0.36, count = [0, 0, 0]; K.text(ctx, 'A hundred loans, month ' + Math.round(now), 0, y1 - 4, { size: px + 1, weight: 700, color: C.ink });
      fate.forEach(function (f, i) { var x = gx * (i % cols + 0.5), y = y1 + 16 + gy * (Math.floor(i / cols) + 0.4), done = f[1] && now >= f[0], pop = done ? K.clamp((now - f[0]) / 1.6, 0, 1) : 1; count[done ? f[1] : 0]++; K.dot(ctx, x, y, r * (done ? 1 + 0.5 * Math.sin(3.1416 * pop) : 1), done ? (f[1] === 1 ? C.redMark : '#c5cdf8') : C.blueMark); });
      var z = h - 8; [[C.blueMark, count[0], 'running'], ['#c5cdf8', count[2], 'paid back early'], [C.redMark, count[1], 'in difficulties']].forEach(function (q, i) { var x = [0, w * 0.27, w * 0.66][i]; K.dot(ctx, x + 7, z - 5, 6.5, q[0]); K.text(ctx, q[1] + ' ' + q[2], x + 20, z, { size: px, weight: 640, color: C.ink }); });
    };
  });

  // 8. The fairness term grows, the labels move, and the groups come closer. Beside it the price
  show('softened', 7.4, function () {
    var F = D.fair, share = 0.8, NAMES = ['Women', 'Men', 'Under 30', '30 to 44', '45 to 61', '62 and over'], stop = F.mu.indexOf(F.chosen), at = F.mu.slice(0, stop + 1).map(function (m) { var o = {}; F.rows.forEach(function (r) { if (r[0] === m && r[1] === share) o[r[2]] = r; }); var a = F.all.filter(function (r) { return r[0] === m && r[1] === share; })[0]; return { v: NAMES.map(function (n, i) { return R.others(o, i < 2 ? NAMES.slice(0, 2) : NAMES.slice(2), n, 3); }), auc: a[2], caught: a[3] }; });
    return function (ctx, w, h, t) {
      var slim = w < 460, px = slim ? 13 : 15, k = stop * K.ease(K.clamp((t - 2) / 4.4, 0, 1)), i = Math.min(stop - 1, Math.floor(k)), u = stop ? k - i : 0, A = at[Math.max(0, i)], B = at[Math.min(stop, i + 1)], mu = mix(F.mu[Math.max(0, i)], F.mu[Math.min(stop, i + 1)], u), x0 = slim ? 88 : 116, X = function (v) { return x0 + (w - x0 - 16) * (K.clamp(v, 0.68, 1.16) - 0.68) / 0.48; }, top = 34, low = h * 0.66, gap = (low - top) / 6;
      K.text(ctx, slim ? 'Hears yes, against everybody else' : 'How often a group hears yes, against everybody else', 0, 15, { size: px, weight: 700, color: C.ink }); line(ctx, X(0.8), top - 6, X(0.8), low + 4, C.ink, 3); K.text(ctx, 'four fifths', X(0.8), low + 21, { size: px - 1, align: 'center' }); line(ctx, X(1), top - 6, X(1), low + 4, '#24244a55', 1.4); K.text(ctx, 'as often', X(1), low + 21, { size: px - 1, align: 'center' });
      NAMES.forEach(function (n, j) { var y = top + gap * (j + 0.5), v = mix(A.v[j], B.v[j], u) , on = span(t, 0.2 + 0.18 * j, 0.7 + 0.18 * j); K.text(ctx, n, 0, y, { size: px, weight: 640, base: 'middle', color: C.ink }); fade(ctx, on, function () { line(ctx, X(Math.min(v, 1)), y, X(Math.max(v, 1)), y, '#24244a33', 2); if (k > 0.05 && Math.abs(at[0].v[j] - v) > 0.004) K.dot(ctx, X(at[0].v[j]), y, 6, null, '#24244a66', 1.6); K.dot(ctx, X(v), y, slim ? 9 : 11, v < 0.8 ? C.redMark : C.blueMark, '#fff', 2.4); }); });
      var y2 = low + 62, W = w - 14; fade(ctx, span(t, 1.4, 1.9), function () { K.text(ctx, 'Strength of the term', 0, y2, { size: px, weight: 700, color: C.ink }); K.text(ctx, 'μ = ' + mu.toFixed(3).replace(/0+$/, '').replace(/\.$/, ''), W, y2, { size: px + 1, weight: 700, align: 'right', color: C.ink }); line(ctx, 4, y2 + 16, W, y2 + 16, '#24244a33', 5); line(ctx, 4, y2 + 16, mix(4, W, stop ? k / stop : 0), y2 + 16, C.blueMark, 5); K.dot(ctx, mix(4, W, stop ? k / stop : 0), y2 + 16, 9, C.sun, C.ink, 2.2); });
      fade(ctx, span(t, 6.6, 7.2), function () { K.text(ctx, 'Defaults caught ' + pc(at[0].caught) + ' before, ' + pc(at[stop].caught) + ' now', 0, h - 26, { size: px, color: C.ink, weight: 600 }); K.text(ctx, 'Ranking (AUC) ' + at[0].auc.toFixed(3) + ' before, ' + at[stop].auc.toFixed(3) + ' now', 0, h - 5, { size: px, color: C.ink, weight: 600 }); });
    };
  });

  // 9. The evals of the project, one after the other (reports/evals.csv), and then the plan of the A/B test: only the swap set is drawn
  show('passed', 8.4, function () {
    var E = D.evals, T = D.test, n = 120, u = dice(31), crowd = [], i, swap = Math.round(n * (T['swapped in'] + T['swapped out'])); for (i = 0; i < n; i++) crowd.push([u(), u()]);
    return function (ctx, w, h, t) {
      var slim = w < 460, px = slim ? 12.5 : 14.5, lh = Math.min(28, h * 0.54 / E.length), top = lh * 0.6;
      E.forEach(function (e, k) { var v = span(t, 0.36 * k, 0.36 * k + 0.35), y = top + lh * k; fade(ctx, 0.25 + 0.75 * v, function () { K.dot(ctx, 9, y, 8 * (0.5 + 0.5 * v), e[2] ? C.greenMark : C.redMark); K.text(ctx, e[0], 26, y + 0.5, { size: px, weight: 600, base: 'middle', color: C.ink }); K.text(ctx, e[1], w, y + 0.5, { size: px, weight: 700, base: 'middle', align: 'right', color: C.ink }); }); fade(ctx, v, function () { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); if (e[2]) { ctx.moveTo(5.2, y + 0.2); ctx.lineTo(8, y + 3); ctx.lineTo(12.8, y - 3); } else { ctx.moveTo(6, y - 3); ctx.lineTo(12, y + 3); ctx.moveTo(12, y - 3); ctx.lineTo(6, y + 3); } ctx.stroke(); }); });
      var y1 = top + lh * E.length + 12, low = h - 34, half = w / 2, go = span(t, 5.4, 6.8), cols = slim ? 15 : 20, gx = w / cols, gy = Math.min(20, (low - y1 - 44) / Math.ceil(n / cols)), said = span(t, 6.4, 7);
      fade(ctx, span(t, 4, 4.5) * (1 - go), function () { K.text(ctx, 'Most applicants get the same answer from both', 0, y1 + 14, { size: px, weight: 700, color: C.ink }); });
      crowd.forEach(function (c, k) {
        var on = span(t, 4 + 0.006 * k, 4.3 + 0.006 * k), in_ = k * 37 % n < swap, id = k * 37 % n, x = gx * (k % cols + 0.5), y = y1 + 36 + gy * Math.floor(k / cols); if (!on) return; if (!in_) { fade(ctx, on * (1 - 0.7 * go), function () { K.dot(ctx, x, y, slim ? 4 : 5.5, '#c9c9d8'); }); return; }
        var g = id % 2, m = Math.floor(id / 2), X = half * g + 14 + 22 * m, Y = y1 + 48; K.dot(ctx, mix(x, X, go), mix(y, Y, go), (slim ? 4 : 5.5) + 3 * go, t < 4.9 ? '#c9c9d8' : go < 0.5 ? C.sun : g ? C.redMark : C.blueMark, go < 0.5 ? C.ink : '#fff', 1.4);
      });
      fade(ctx, said, function () { K.text(ctx, 'A follows the scorecard', 0, y1 + 14, { size: px, weight: 700, color: C.blueInk }); K.text(ctx, 'B follows the desk', half, y1 + 14, { size: px, weight: 700, color: C.redInk }); });
      fade(ctx, span(t, 7.6, 8.2), function () { K.text(ctx, slim ? 'Only where the two disagree, a coin decides' : 'Only where scorecard and desk disagree, a coin decides', 0, h - 8, { size: px, weight: 640, color: C.ink }); });
    };
  });
})();
