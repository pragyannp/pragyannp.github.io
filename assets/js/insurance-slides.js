/* insurance-slides.js: the moving pictures of the insurance project's slides. Each is painted as a function of the time that has
   passed, uses the project's own model (insurance.js), and ends as a finished picture. stages.js plays them. */
(function () {
  'use strict';
  var R = window.PNP_RISK, K = window.PNP_K, P = window.PNP; if (!R || !K) return;
  var D = R.D, C = P.C, kept = new Map(), span = function (t, a, b) { return K.ease((t - a) / (b - a)); }, mix = function (a, b, t) { return a + (b - a) * t; }, cap = function (t) { return t[0].toUpperCase() + t.slice(1); };
  var dice = function (seed) { var u = function () { seed = seed * 48271 % 2147483647; return seed / 2147483647; }; return u; };
  window.PNP_FILMS = window.PNP_FILMS || {};
  function show(name, len, make) {
    var get = function (cv) { if (!kept.has(cv)) { var f = { t: len }, paint = make(); f.board = K.board(cv, function (ctx, w, h) { if (w > 160 && h > 200) paint(ctx, w, h, f.t); }); f.board.size(); kept.set(cv, f); } return kept.get(cv); };
    window.PNP_FILMS[name] = function (cv) { var f = get(cv); return { len: len, at: function (t) { f.t = t; f.board.draw(); }, end: function () { f.t = len; f.board.draw(); } }; };
    [].slice.call(document.querySelectorAll('canvas[data-play="' + name + '"]')).forEach(get);
  }
  // The invented driver of all slides: 34 years old, nine years with a licence, full cover with an excess, three claims
  var WHO = { age: 34, years: 9, value: 24000, power: 12, cover: 'COMP_E', area: 'R', payment: 'S' }, PAST = [2, 1], W6 = R.weights(), HUE = [C.greenMark, C.blueMark, '#d99a1e', C.redMark, C.ink], SAY = ['a reward', 'as usual', 'dearer', 'an excess', 'no'];
  var euro = function (v) { return '€' + P.fmt(Math.round(v)); }, line = function (ctx, x0, y0, x1, y1, color, w) { ctx.strokeStyle = color || C.ink; ctx.lineWidth = w || 1.5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
  var fade = function (ctx, a, f) { if (a <= 0) return; ctx.save(); ctx.globalAlpha *= Math.min(1, a); f(); ctx.restore(); };

  // 1. The influence diagram fills from left to right, then the desk tries its five terms one after the other and stays with the best
  show('diagram', 8.8, function () {
    var r = R.assess(WHO, PAST), v = r.scored(W6), best = R.best(v), order = [4, 0, 1, 3, 2].filter(function (j) { return j !== best; }).concat(best), n = r.rate.reduce(function (a, b) { return a + b; }, 0);
    return function (ctx, w, h, t) {
      var slim = w < 560, foot = 64, i = K.clamp(Math.floor((t - 3) / 1.1), 0, 4), j = order[i], from = i ? order[i - 1] : j, e = i ? span(t - 3 - 1.1 * i, 0, 0.5) : 1, A = r.terms[from], B = r.terms[j], u = A.u.map(function (x, k) { return mix(x, B.u[k], e); });
      ctx.save(); R.diagram(ctx, w, h - foot, { driver: 'aged 34', past: '3 claims', often: n.toFixed(2) + ' a year', much: euro(r.terms[1].cost / n), price: j === 4 ? 'nothing' : euro(mix(A.paid, B.paid, e)), year: j === 4 ? 'not ours' : euro(r.terms[1].cost), stays: Math.round(100 * mix(A.stay, B.stay, e)) + '%', terms: SAY[j], u: u, w: W6, total: R.value(u, W6) }, { seen: t / 0.55, flow: t > 2.8 && t < 8.6 ? t / 2.2 : 0 }); ctx.restore();
      var gap = w / 5, top = h - foot + 16; order.forEach(function (k, m) { // what each of them was worth
        var on = span(t, 3.4 + 1.1 * m, 3.8 + 1.1 * m), x = gap * m, win = k === best && t > 8.2; fade(ctx, 0.25 + 0.75 * on, function () { if (win) { ctx.fillStyle = C.sun; ctx.fillRect(x + 2, top - 16, gap - 4, 62); } K.text(ctx, cap(SAY[k]), x + gap / 2, top + 4, { size: slim ? 11.5 : 13.5, weight: 600, align: 'center', color: C.ink }); if (on) K.text(ctx, v[k].toFixed(3), x + gap / 2, top + 27, { size: slim ? 13.5 : 16, weight: 700, align: 'center', color: C.ink }); });
      });
    };
  });

  // 2. Two terms on a balance. Each criterion drops a weight into the pan of the term that does better on it
  show('weigh', 9.4, function () {
    var r = R.assess(WHO, PAST), v = r.scored(W6), best = R.best(v), a = r.terms[best], b = r.terms[0], raw = R.NAMES.map(function (n, i) { return (a.u[i] - b.u[i]) * W6[i]; }), big = Math.max.apply(null, raw.map(Math.abs)), CURVE = R.NAMES.map(function (n) { var c = D.criteria[n], k = n === 'margin' ? (c[1] - c[0]) / R.S.tolerance : c[2]; return Array.from({ length: 31 }, function (_, i) { return R.utility(i / 30, 0, 1, k); }); });
    return function (ctx, w, h, t) {
      var slim = w < 460, cols = 6, cw = w / cols, ch = Math.min(74, cw * 0.72), top = 26, px = slim ? 11 : 13;
      R.NAMES.forEach(function (n, i) { // six small curves, each with the two terms on it
        var x = cw * i + 5, W = cw - 12, on = span(t, 0.1 + 0.14 * i, 0.5 + 0.14 * i), hot = span(t, 1.9 + 0.85 * i, 2.1 + 0.85 * i) * (1 - span(t, 2.6 + 0.85 * i, 2.9 + 0.85 * i)); if (hot) { ctx.globalAlpha = hot; ctx.fillStyle = C.straw; ctx.fillRect(cw * i, 0, cw, top + ch + 26); ctx.globalAlpha = 1; }
        K.text(ctx, cap(n), x, 14, { size: px, weight: 640, color: C.ink }); line(ctx, x, top + ch, x + W, top + ch, '#24244a55', 1); ctx.strokeStyle = R.TONE[n]; ctx.lineWidth = 3; ctx.beginPath(); CURVE[i].forEach(function (y, k) { if (k / 30 > on) return; ctx[k ? 'lineTo' : 'moveTo'](x + W * k / 30, top + ch - ch * y); }); ctx.stroke();
        fade(ctx, span(t, 1 + 0.1 * i, 1.4 + 0.1 * i), function () { [[b, '#fff', C.ink], [a, C.ink, '#fff']].forEach(function (o) { var k = 0, u = o[0].u[i]; while (k < 30 && CURVE[i][k] < u) k++; K.dot(ctx, x + W * k / 30, top + ch - ch * u, slim ? 4 : 5.5, o[1], o[2], 2); }); K.text(ctx, Math.round(100 * W6[i]) + '%', x, top + ch + 17, { size: px }); });
      });
      var y0 = top + ch + 40 + Math.min(w * 0.33, 200) * 0.3, mid = w / 2, arm = Math.min(w * 0.33, 200), rope = Math.min(112, (h - y0) * 0.34), sum = 0; raw.forEach(function (d, i) { sum += d * span(t, 2.55 + 0.85 * i, 2.95 + 0.85 * i); });
      var late = Math.max(0, t - 7.4), swing = K.clamp(sum / big * 0.24, -0.3, 0.3) + (late ? 0.03 * Math.exp(-1.6 * late) * Math.sin(7 * late) : 0), L = [mid - arm * Math.cos(swing), y0 - arm * Math.sin(swing)], Q = [mid + arm * Math.cos(swing), y0 + arm * Math.sin(swing)], pan = Math.min(74, w * 0.15); // the right pan holds the advice
      line(ctx, mid, y0, mid, h - 26, C.ink, 4); line(ctx, mid - 56, h - 25, mid + 56, h - 25, C.ink, 4); line(ctx, L[0], L[1], Q[0], Q[1], C.ink, 4); K.dot(ctx, mid, y0, 8, C.sun, C.ink, 2.5);
      [[L, cap(SAY[0])], [Q, cap(SAY[best])]].forEach(function (p, s) { var x = p[0][0], y = p[0][1] + rope; line(ctx, p[0][0], p[0][1], x - pan, y, C.ink, 1.3); line(ctx, p[0][0], p[0][1], x + pan, y, C.ink, 1.3); ctx.beginPath(); ctx.moveTo(x - pan, y); ctx.quadraticCurveTo(x, y + 26, x + pan, y); ctx.closePath(); ctx.fillStyle = s ? C.sun : '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = C.ink; ctx.stroke(); K.text(ctx, p[1], x, y + 34, { size: slim ? 13 : 15, weight: 700, align: 'center', color: C.ink }); });
      var fill = [0, 0]; raw.forEach(function (d, i) {
        var s = d > 0 ? 1 : 0, size = 7 + 19 * Math.sqrt(Math.abs(d) / big), go = K.clamp((t - 2.05 - 0.85 * i) / 0.75, 0, 1), p = s ? Q : L, slot = fill[s]; fill[s] += 1; if (!go || Math.abs(d) < 1e-5) return;
        var n = raw.filter(function (e) { return (e > 0) === (d > 0) && Math.abs(e) >= 1e-5; }).length, x1 = p[0] + (slot - (n - 1) / 2) * Math.min(34, 1.7 * pan / n), y1 = p[1] + rope - size * 0.8, x2 = cw * (i + 0.5), y2 = top + ch * 0.6, e = go * go; K.dot(ctx, mix(x2, x1, K.ease(go)), mix(y2, y1, e), size, R.TONE[R.NAMES[i]], '#fff', 1.8);
      });
      fade(ctx, span(t, 7.8, 8.4), function () { K.text(ctx, 'Utility ' + v[0].toFixed(3), L[0], L[1] + rope + 54, { size: slim ? 12.5 : 14, align: 'center' }); K.text(ctx, 'Utility ' + v[best].toFixed(3), Q[0], Q[1] + rope + 54, { size: slim ? 12.5 : 14, align: 'center' }); });
    };
  });

  // 3. Ninety rounds. In each, four small trees look at the driver and vote, and the forecast moves a little. At the end, how well each model ranks a new year
  show('forest', 8.8, function () {
    var d = Object.assign({}, WHO, { price: R.usualPrice(WHO) }), x = R.row(d), T = D.forest.others, path = [D.level.others]; for (var m = 0; m < 90; m++) { var s = 0; for (var b = 0; b < 4; b++) s += R.drop(T[4 * m + b], x); path.push(path[m] + s / 1e5); }
    var rate = path.map(Math.exp), low = Math.min.apply(null, rate) * 0.92, high = Math.max.apply(null, rate) * 1.05, MODELS = D.gini.map(function (q) { return [q[0].replace(/ \(.*/, ''), q[1]]; }), NAME = { driver_age: 'age', years_driving: 'licence', licence_age: 'age at licence', vehicle_value: 'car value', kg_per_hp: 'strength', price: 'price' };
    var top = Math.max.apply(null, MODELS.map(function (q) { return q[1]; }));
    return function (ctx, w, h, t) {
      var slim = w < 460, px = slim ? 12 : 13.5, k = Math.min(89, Math.floor(90 * Math.pow(K.clamp((t - 0.3) / 5.6, 0, 1), 1.9))), h1 = h * 0.33, h2 = h * 0.29, y2 = h1 + 34, y3 = y2 + h2 + 46;
      for (var b = 0; b < 4; b++) tree(ctx, T[4 * k + b], w / 4 * (b + 0.5), 26, w / 4 * 0.42, h1 - 52, slim); K.text(ctx, 'Round ' + (k + 1) + ' of 90', 0, 13, { size: px, weight: 700, color: C.ink });
      var X = function (i) { return 4 + (w - 8) * i / 90; }, Y = function (v) { return y2 + h2 - (v - low) / (high - low) * h2; }; line(ctx, 0, Y(rate[0]), w, Y(rate[0]), '#24244a55', 1.2); K.text(ctx, 'the average driver, ' + rate[0].toFixed(2), w, Y(rate[0]) + 17, { size: px, align: 'right' });
      ctx.strokeStyle = C.blueMark; ctx.lineWidth = 3.4; ctx.beginPath(); for (var i = 0; i <= k + 1; i++) ctx[i ? 'lineTo' : 'moveTo'](X(i), Y(rate[i])); ctx.stroke(); K.dot(ctx, X(k + 1), Y(rate[k + 1]), 7, C.redMark, '#fff', 2.5); K.text(ctx, 'Claims for others, expected in a year: ' + rate[k + 1].toFixed(2), 0, y2 - 14, { size: px, weight: 700, color: C.ink });
      var gap = (h - y3) / MODELS.length, x0 = slim ? 104 : 132; fade(ctx, span(t, 6, 6.6), function () { K.text(ctx, 'How well each model ranks the drivers of 2024 (Gini)', 0, y3 - 12, { size: px, weight: 700, color: C.ink }); });
      MODELS.forEach(function (q, i) { var u = span(t, 6.4 + 0.28 * i, 7.3 + 0.28 * i), y = y3 + gap * (i + 0.5), last = i === MODELS.length - 1; if (!u) return; K.text(ctx, q[0], 0, y, { size: px, weight: last ? 700 : 500, base: 'middle', color: C.ink }); ctx.fillStyle = last ? C.blueMark : '#b9c3f5'; ctx.fillRect(x0, y - gap * 0.34, (w - x0 - 44) * q[1] / top * u, gap * 0.68); K.text(ctx, q[1].toFixed(3), x0 + (w - x0 - 44) * q[1] / top * u + 6, y, { size: px, weight: 700, base: 'middle', color: C.ink }); });
    };
    function tree(ctx, t, x0, y0, half, tall, slim) { // a tree of depth three at most, and the way of this driver through it
      (function go(n, xx, y, wide, on, deep) {
        if (typeof n === 'number') { if (on) K.dot(ctx, xx, y, 6, n > 0 ? C.redMark : C.greenMark, '#fff', 1.5); else K.dot(ctx, xx, y, 3, '#b9b9cb'); return; }
        var yes = x[n[0]] < n[1], step = tall / 3; [[n[2], -1, yes], [n[3], 1, !yes]].forEach(function (s) { var X = xx + s[1] * wide, hot = on && s[2]; line(ctx, xx, y, X, y + step, hot ? C.ink : '#24244a3d', hot ? 2.6 : 1.2); });
        [[n[2], -1, yes], [n[3], 1, !yes]].forEach(function (s) { go(s[0], xx + s[1] * wide, y + step, wide * 0.48, on && s[2], deep + 1); }); K.dot(ctx, xx, y, deep ? 3.6 : 4.6, on ? C.ink : '#b9b9cb');
        if (!deep && !slim) { var c = D.columns[n[0]].split('=')[0]; K.text(ctx, NAME[c] || c, xx, y - 9, { size: 12.5, align: 'center' }); }
      })(t, x0, y0 + 14, half * 0.56, true, 0);
    }
  });

  // 4. Three past claims move what we believe about the driver. Then forty possible years rain down, most of them empty
  show('year', 8.9, function () {
    var d = Object.assign({}, WHO, { price: R.usualPrice(WHO) }), plain = R.rates(d), m = [(plain[0] + plain[1]) * 3, (plain[2] + plain[3]) * 3], f = D.past, steps = [[0, 0, 0], [m[0], 0, 0], [m[0], 1, 0], [m[0], 2, 0], [m[0], 2, 1]].map(function (s, i) { var a = f.strength_liability + s[1] + f.from_own * s[2], b = f.strength_liability + (i ? m[0] + f.from_own * m[1] : 0); return [a, b]; });
    var N = 90, bell = steps.map(function (s) { var y = [], top = 0; for (var i = 0; i <= N; i++) { var x = 0.02 + 3.6 * i / N, v = Math.exp(s[0] * Math.log(s[1]) - gam(s[0]) + (s[0] - 1) * Math.log(x) - s[1] * x); y.push(v); if (v > top) top = v; } return y; }), high = Math.max.apply(null, bell[4].concat(bell[0]));
    function gam(z) { var g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5], s = 1.000000000190015, t = z + 5.5; t -= (z + 0.5) * Math.log(t); g.forEach(function (c, i) { s += c / (z + 1 + i); }); return -t + Math.log(2.5066282746310005 * s / z); }
    var u = dice(4099), n01 = function () { return Math.sqrt(-2 * Math.log(u())) * Math.cos(6.2832 * u()); }, gamma = function (a) { var s = 1; if (a < 1) { s = Math.pow(u(), 1 / a); a += 1; } for (;;) { var x = n01(), v = Math.pow(1 + x / Math.sqrt(9 * a - 3), 3); if (v > 0 && Math.log(u()) < 0.5 * x * x + (a - 1 / 3) * (1 - v + Math.log(v))) return (a - 1 / 3) * v * s; } }, pois = function (l) { var k = 0, p = Math.exp(-l), s = p, r = u(); while (r > s && k < 40) { k++; p *= l / k; s += p; } return k; };
    var move = R.update(PAST, m), now = [plain[0] * move[0], plain[1] * move[0], plain[2] * move[1], plain[3] * move[1]], YEARS = 40, rain = []; for (var y = 0; y < YEARS; y++) { var L = [gamma(f.spread_liability) / f.spread_liability, gamma(f.spread_own) / f.spread_own], sum = 0; now.forEach(function (r, k) { for (var c = pois(r * L[k > 1 ? 1 : 0]); c > 0; c--) { var a = D.claims[R.KINDS[k]], v = a[Math.floor(u() * a.length)]; if (v > 0) { rain.push([y, sum, v, k]); sum += v; } } }); }
    var most = 0, tot = {}; rain.forEach(function (r) { tot[r[0]] = (tot[r[0]] || 0) + r[2]; if (tot[r[0]] > most) most = tot[r[0]]; }); var none = YEARS - Object.keys(tot).length;
    return function (ctx, w, h, t) {
      var slim = w < 460, px = slim ? 12 : 13.5, h1 = h * 0.36, X = function (v) { return 4 + (w - 8) * v / 3.6; }, base = 28 + h1, k = K.clamp((t - 0.7) / 0.8, 0, 3.999), i = Math.floor(k), e = K.ease(k - i), b = i >= 4 ? bell[4] : bell[i].map(function (v, j) { return mix(v, bell[i + 1][j], t > 0.7 ? e : 0); }); if (k > 3.99) b = bell[4];
      K.text(ctx, 'How prone to claims is this driver?', 0, 14, { size: px + 1, weight: 700, color: C.ink }); var draw = function (v, fill, stroke) { ctx.beginPath(); ctx.moveTo(X(0), base); v.forEach(function (q, j) { ctx.lineTo(X(0.02 + 3.6 * j / N), base - q / high * (h1 - 14)); }); ctx.lineTo(X(3.6), base); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2.2; ctx.stroke(); } };
      ctx.setLineDash([4, 6]); draw(bell[0], null, '#24244a88'); ctx.setLineDash([]); draw(b, 'rgba(100,116,229,.3)', C.blueMark); line(ctx, 0, base, w, base, C.ink, 1.5); line(ctx, X(1), base, X(1), base + 6, C.ink, 1.5); K.text(ctx, 'like everybody', X(1), base + 20, { size: px, align: 'center' }); K.text(ctx, 'three times', X(3), base + 20, { size: px, align: 'center' });
      ['a claim', 'a second', 'and a scratch'].forEach(function (s, j) { fade(ctx, span(t, 1.5 + 0.8 * j, 1.8 + 0.8 * j), function () { var x = w - (slim ? 118 : 146), yy = 44 + 23 * j; K.dot(ctx, x, yy, 6, j < 2 ? C.redMark : C.blueMark); K.text(ctx, s, x + 14, yy, { size: px, weight: 640, base: 'middle', color: C.ink }); }); });
      var y1 = base + 58, low = h - 24, cw = w / YEARS, S = (low - y1 - 26) / most; fade(ctx, span(t, 4, 4.5), function () { K.text(ctx, 'Forty possible years of this driver, and what they cost', 0, y1, { size: px + 1, weight: 700, color: C.ink }); line(ctx, 0, low, w, low, C.ink, 1.5); });
      rain.forEach(function (r) { var at = 4.6 + 3.2 * r[0] / YEARS, g = K.clamp((t - at) / 0.45, 0, 1); if (!g) return; var H = Math.max(3, r[2] * S), y = low - r[1] * S - H; ctx.fillStyle = r[3] === 1 ? C.ink : r[3] === 0 ? C.redMark : C.blueMark; ctx.fillRect(cw * r[0] + 1, mix(y1 + 6, y, g * g), cw - 2, H - 0.5); });
      fade(ctx, span(t, 8.1, 8.6), function () { K.text(ctx, none + ' years are quiet, and the dearest costs ' + euro(most), 0, h - 5, { size: px, weight: 640, color: C.ink }); });
    };
  });

  // 5. The network hears one answer after the other. Each travels along the arrows, and the belief about the risk moves
  var SPOT = { age: [0.09, 0.2], area: [0.09, 0.76], experience: [0.3, 0.12], 'car value': [0.3, 0.48], power: [0.3, 0.85], cover: [0.51, 0.24], payment: [0.51, 0.56], 'past claims': [0.51, 0.88], price: [0.715, 0.32], 'risk class': [0.715, 0.7], 'own claim': [0.915, 0.12], 'liability claim': [0.915, 0.4], injury: [0.915, 0.66], cost: [0.915, 0.9] }, SHORT = { experience: 'licence', 'car value': 'car', power: 'strength', 'past claims': 'past', 'risk class': 'risk', 'own claim': 'own claim', 'liability claim': 'to others' };
  show('evidence', 8.5, function () {
    var HEAR = [[null, 'Nothing is known yet'], [['age', 0], 'They are under 30'], [['past claims', 3], 'They have had more than one claim'], [['price', 0], 'And yet their price is under €250']], told = {}, F = HEAR.map(function (x) { if (x[0]) told[x[0][0]] = x[0][1]; return { risk: R.ask('risk class', told), own: R.ask('own claim', told)[1], past: Object.keys(told) }; }), names = D.net['risk class'].states, near = {}; R.NODES.forEach(function (n) { D.net[n].parents.forEach(function (p) { (near[p] = near[p] || []).push(n); (near[n] = near[n] || []).push(p); }); });
    return function (ctx, w, h, t) {
      var slim = w < 460, px = slim ? 11 : 13, H = h * 0.55, k = K.clamp((t - 0.6) / 2.7, 0, 3.0001), i = Math.min(3, Math.floor(k) + (k % 1 > 0 && k < 3 ? 1 : 0)), g = k >= 3 ? 1 : k % 1, A = F[Math.max(0, i - 1)], B = F[i], e = i ? span(g, 0.3, 0.8) : 1; if (k <= 0) { A = B = F[0]; i = 0; }
      var at = function (n) { return [K.clamp(SPOT[n][0] * w, 0, w - (slim ? 40 : 44)), SPOT[n][1] * H + 4]; }, heard = B.past; R.NODES.forEach(function (n) { D.net[n].parents.forEach(function (p) { var a = at(p), b = at(n), hot = heard.indexOf(p) >= 0 || heard.indexOf(n) >= 0; line(ctx, a[0], a[1], b[0], b[1], hot ? '#6474e5aa' : '#24244a33', hot ? 2 : 1.2); }); });
      if (i && g < 1 && HEAR[i][0]) { var from = HEAR[i][0][0], seen = {}, wave = [from], q = span(g, 0.02, 0.4) , r = span(g, 0.4, 0.8); seen[from] = 1; [q, r].forEach(function (u, step) { var next = []; wave.forEach(function (n) { near[n].forEach(function (o) { if (seen[o]) return; next.push(o); if (u > 0 && u < 1) { var a = at(n), b = at(o); K.dot(ctx, mix(a[0], b[0], u), mix(a[1], b[1], u), step ? 3.4 : 5, C.sun, C.ink, 1.2); } }); }); next.forEach(function (o) { seen[o] = 1; }); wave = next.filter(function (o, z) { return next.indexOf(o) === z; }); }); }
      R.NODES.forEach(function (n) { var a = at(n), s = cap(SHORT[n] || n), on = heard.indexOf(n) >= 0; ctx.font = K.font(px, 640); var l = ctx.measureText(s).width / 2 + (slim ? 5 : 10); K.round(ctx, a[0] - l, a[1] - 13, 2 * l, 26, 13); ctx.fillStyle = on ? C.sun : n === 'risk class' ? C.ink : '#fff'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = C.ink; ctx.stroke(); K.text(ctx, s, a[0], a[1] + 0.5, { size: px, weight: 640, align: 'center', base: 'middle', color: n === 'risk class' ? '#fff' : C.ink }); });
      var y = H + 34, bw = w / 5, low = h - 26, size = slim ? 13 : 15.5; K.text(ctx, HEAR[i][1], 0, y, { size: size, weight: 700, color: C.ink }); K.text(ctx, 'What the network believes about their risk', 0, y + 20, { size: slim ? 12 : 13.5 });
      names.forEach(function (n, j) { var p = mix(A.risk[j], B.risk[j], e), tall = low - y - 62; ctx.fillStyle = ['#b9c3f5', '#96a4ee', '#6474e5', '#4d5cd0', '#36429c'][j]; ctx.fillRect(bw * j + 4, low - tall * p / 0.9, bw - 8, tall * p / 0.9); K.text(ctx, Math.round(100 * p) + '%', bw * (j + 0.5), low - tall * p / 0.9 - 7, { size: px + 1, weight: 700, align: 'center', color: C.ink }); K.text(ctx, cap(n), bw * (j + 0.5), h - 8, { size: px, align: 'center' }); }); line(ctx, 0, low, w, low, C.ink, 1.5);
    };
  });

  // 6. A hundred drivers walk through the best card with three questions, and each arrives at its terms
  show('card', 8.5, function () {
    var leaves = [], forks = []; (function walk(n, x0, x1, deep, way) { if (!Array.isArray(n)) { n.way = way; leaves.push(n); return; } var me = { q: n[0], way: way, deep: deep, kids: n }; forks.push(me); walk(n[1], x0, x1, deep + 1, way.concat([[me, 0]])); walk(n[2], x0, x1, deep + 1, way.concat([[me, 1]])); })(D.card, 0, 1, 0, []);
    leaves.forEach(function (l, i) { l.x = (i + 0.5) / leaves.length; }); (function mid(n) { if (!Array.isArray(n)) return n.x; var me = forks.filter(function (f) { return f.kids === n; })[0]; me.x = (mid(n[1]) + mid(n[2])) / 2; return me.x; })(D.card);
    var u = dice(77), dots = [], left = 100; leaves.forEach(function (l, i) { var n = i === leaves.length - 1 ? left : Math.round(100 * l.share); left -= n; l.n = n; for (var k = 0; k < n; k++) dots.push({ l: l, k: k, at: 0, r: u() }); }); dots.sort(function (a, b) { return a.r - b.r; }).forEach(function (d, i) { d.at = 1.5 + 5.2 * i / 100; });
    return function (ctx, w, h, t) {
      var slim = w < 460, px = slim ? 10.5 : 13, top = 34, floor = h * 0.63, step = (floor - top) / 3, m = slim ? 26 : 40, X = function (x) { return m + (w - 2 * m) * x; }, Y = function (d) { return top + step * d; }, node = function (o) { return [X(o.x), Array.isArray(o.kids) ? Y(o.deep) : Y(3)]; };
      var end = function (l) { return [X(l.x), floor]; }, all = forks.concat(leaves), short = function (q) { return q.replace('Licence for less than', 'Licence under').replace('A price below', 'Price below').replace('Full cover without an excess?', 'Without an excess?'); };
      all.forEach(function (o) { if (!o.way.length) return; var last = o.way[o.way.length - 1], a = node(last[0]), b = o.kids ? node(o) : end(o), on = span(t, 0.25 * last[0].deep, 0.25 * last[0].deep + 0.4); line(ctx, a[0], a[1], mix(a[0], b[0], on), mix(a[1], b[1], on), '#24244a66', 1.8); if (on === 1) K.text(ctx, last[1] ? 'no' : 'yes', (a[0] + b[0]) / 2 + (last[1] ? 6 : -6), (a[1] + b[1]) / 2 - 2, { size: px, align: last[1] ? 'left' : 'right' }); });
      var r = Math.min(5, w / leaves.length / 13.5, (h - floor - (slim ? 66 : 56)) / 24), per = 4, gap = 2.35 * r; dots.forEach(function (d) {
        var g = (t - d.at) / 1.5; if (g < 0) return; var pts = d.l.way.map(function (o) { return node(o[0]); }).concat([end(d.l)]), wide = d.l.n > 24 ? 5 : per, goal = [end(d.l)[0] + (d.k % wide - (wide - 1) / 2) * gap, floor + (slim ? 60 : 50) + Math.floor(d.k / wide) * gap], p; if (g >= 1) p = goal; else { var s = g * pts.length, i = Math.min(pts.length - 1, Math.floor(s)), q = i + 1 < pts.length ? pts[i + 1] : goal; p = [mix(pts[i][0], q[0], s - i), mix(pts[i][1], q[1], s - i)]; } K.dot(ctx, p[0], p[1], r, HUE[d.l.action], '#fff', 0.8);
      });
      forks.forEach(function (f) { fade(ctx, span(t, 0.25 * f.deep, 0.25 * f.deep + 0.4), function () { var a = node(f), s = short(f.q); ctx.font = K.font(px, 640); var parts = slim || (f.deep === 2) ? split(s) : [s], l = Math.max.apply(null, parts.map(function (p) { return ctx.measureText(p).width; })) / 2 + (slim ? 4 : 8), x = K.clamp(a[0], l + 1, w - l - 1), hh = 8 + 8 * parts.length; ctx.fillStyle = '#fff'; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; K.round(ctx, x - l, a[1] - hh, 2 * l, 2 * hh, 0); ctx.fill(); ctx.stroke(); parts.forEach(function (p, i) { K.text(ctx, p, x, a[1] + (i - (parts.length - 1) / 2) * 15 + 0.5, { size: px, weight: 640, align: 'center', base: 'middle', color: C.ink }); }); }); });
      leaves.forEach(function (l) { fade(ctx, span(t, 0.8, 1.2), function () { (slim ? cap(SAY[l.action]).split(' ') : [cap(SAY[l.action])]).forEach(function (s, i, a) { K.text(ctx, s, X(l.x), floor + 16 + 13 * (i - a.length + (slim ? 2 : 1)), { size: slim ? 11.5 : px, weight: 700, align: 'center', color: C.ink }); }); }); fade(ctx, span(t, 7.6, 8.3), function () { K.text(ctx, l.n + '%', X(l.x), floor + (slim ? 44 : 33), { size: px, align: 'center' }); }); });
    };
    function split(s) { var a = s.split(' '); if (a.length < 3) return a.length < 2 ? a : [a.join(' ')]; var k = Math.ceil(a.length / 2); return [a.slice(0, k).join(' '), a.slice(k).join(' ')]; }
  });

  // 7. Ten thousand possible years pile up under today's terms, then under the terms of the desk. The line is the cost that one year in 200 exceeds
  show('capital', 7.9, function () {
    var Y = D.years, A = Y.count[0], B = Y.count[1], n = A.length, va = D.books[0]['simulated value at risk'] / 1e6, vb = D.books[1]['simulated value at risk'] / 1e6, first = 14, last = 72, top = Math.max.apply(null, A.concat(B)) * 1.05, drops = [], u = dice(311);
    for (var k = 0; k < 170; k++) { var r = u() * 10000, i = 0; while (i < n - 1 && r > A[i]) { r -= A[i]; i++; } drops.push([i, 0.2 + 2.9 * k / 170]); }
    return function (ctx, w, h, t) {
      var slim = w < 460, px = slim ? 12 : 14, low = h - 34, high = 84, cw = w / (last - first), X = function (m) { return ((m - Y.from) / (Y.to - Y.from) * n - first) * cw; }, a = K.clamp((t - 0.6) / 2.9, 0, 1), b = span(t, 4.7, 6.6);
      var hill = function (c, g, color, alpha) { ctx.globalAlpha = alpha; ctx.fillStyle = color; c.forEach(function (v, i) { var H = v / top * (low - high) * g; if (i >= first && i < last) ctx.fillRect((i - first) * cw + 0.5, low - H, cw - 1, H); }); ctx.globalAlpha = 1; };
      hill(A, a, '#f3b6a6', 1); if (b) hill(A.map(function (v, i) { return mix(A[i], B[i], b); }), 1, C.blueMark, 0.6 * Math.min(1, 3 * b)); drops.forEach(function (d) { var g = (t - d[1]) / 0.55; if (g <= 0 || g >= 1) return; K.dot(ctx, (d[0] - first + 0.5) * cw, mix(60, low - A[d[0]] / top * (low - high) * a, g * g), 3, C.redMark); });
      line(ctx, 0, low, w, low, C.ink, 1.6); for (var m = 30; m <= 50; m += 5) K.text(ctx, m === 30 ? '€30 million' : String(m), X(m), h - 13, { size: px - 1, align: 'center' });
      var mark = function (v, y, s, sub, color, g) { fade(ctx, g, function () { line(ctx, X(v), y + 8, X(v), low, C.ink, 2.6); K.text(ctx, s, X(v) - 7, y + 20, { size: px + 1, weight: 700, align: 'right', color: color }); K.text(ctx, sub, X(v) - 7, y + 38, { size: px - 0.5, align: 'right' }); }); };
      mark(va, 0, 'Today: €' + va.toFixed(1) + ' million', 'one year in 200 is worse', C.redInk, span(t, 3.6, 4.2)); mark(mix(va, vb, b), 46, 'Desk: €' + vb.toFixed(1) + ' million', '', C.blueInk, span(t, 5.2, 6)); fade(ctx, span(t, 7, 7.7), function () { K.text(ctx, slim ? '10,000 years' : '10,000 possible years', 0, 20, { size: px, weight: 640, color: C.ink }); });
    };
  });

  // 8. Careful and careless drivers look the same. Only an excess that is large enough makes them choose different contracts
  show('types', 7.9, function () {
    var M = D.menus['1000'], u = dice(19), N = 100, bad = Math.round(100 * D.types.share), dots = Array.from({ length: N }, function (_, i) { return { bad: false, r: u(), at: i }; }); dots.slice().sort(function (a, b) { return a.r - b.r; }).slice(0, bad).forEach(function (d) { d.bad = true; }); var c = [0, 0]; dots.forEach(function (d) { d.k = c[d.bad ? 0 : 1]++; });
    return function (ctx, w, h, t) {
      var slim = w < 460, px = slim ? 12 : 14, go = K.clamp((t - 2.2) / 3.6, 0, 1), x = t < 2.2 ? 300 * span(t, 0.5, 1.5) : mix(300, M.excess, K.ease(go)), sort = span(t, 5.7, 7.1), r = Math.min(slim ? 5 : 7.4, w / 48), y0 = 92, boxH = h - y0 - 88, half = w / 2, pad = 12;
      K.text(ctx, 'The excess on offer', 0, 14, { size: px, weight: 700, color: C.ink }); K.text(ctx, euro(x), w, 14, { size: px + 2, weight: 700, align: 'right', color: C.redInk }); line(ctx, 8, 38, w - 8, 38, '#24244a55', 4); line(ctx, 8, 38, 8 + (w - 16) * x / 1600, 38, C.ink, 4); K.dot(ctx, 8 + (w - 16) * x / 1600, 38, 9, C.sun, C.ink, 2.5); var tick = 8 + (w - 16) * 300 / 1600; K.text(ctx, 'the desk’s €300', tick, 64, { size: px - 1, align: 'center' });
      [['Full cover', euro(M['price careless']) + (slim ? '' : ' a year')], ['With the excess', euro(mix(D.small, M['price careful'], go)) + (slim ? '' : ' a year')]].forEach(function (s, i) { var bx = half * i + (i ? 6 : 0); ctx.fillStyle = i ? '#eef1ff' : '#fdeee9'; ctx.fillRect(bx, y0, half - 6, boxH); K.text(ctx, s[0], bx + pad, y0 + 23, { size: px + 0.5, weight: 700, color: C.ink }); K.text(ctx, s[1], bx + half - 6 - pad, y0 + 23, { size: px, align: 'right' }); });
      dots.forEach(function (d) { // first everybody takes the cheap contract, whoever they are
        var cols = 12, g = Math.min((half - 6 - 2 * pad) / cols, (boxH - 46) / 9), a = [half + 6 + pad + g * (d.at % cols + 0.5), y0 + 42 + g * (Math.floor(d.at / cols) + 0.5)], b = d.bad ? [pad + g * (d.k % cols + 0.5), y0 + 42 + g * (Math.floor(d.k / cols) + 0.5)] : [half + 6 + pad + g * (d.k % cols + 0.5), y0 + 42 + g * (Math.floor(d.k / cols) + 0.5)], s = K.clamp(1.6 * sort - 0.6 * d.r, 0, 1); K.dot(ctx, mix(a[0], b[0], K.ease(s)), mix(a[1], b[1], K.ease(s)), Math.min(r, g * 0.4), d.bad && s > 0.1 ? C.redMark : s > 0.1 || sort >= 1 ? C.blueMark : C.greyMark, '#fff', 1); });
      var y = h - 58; fade(ctx, 1 - span(t, 5.4, 5.8), function () { K.text(ctx, t < 2.2 ? 'With €300, everybody takes the cheaper contract.' : 'The excess grows, and nobody moves yet…', 0, y, { size: px + 0.5, weight: 640, color: C.ink }); });
      fade(ctx, span(t, 7, 7.6), function () { K.text(ctx, bad + ' in 100 are careless and claim ' + (D.types.careless / D.types.careful).toFixed(1) + ' times as often.', 0, y, { size: px + 0.5, weight: 640, color: C.ink }); K.text(ctx, 'At ' + euro(M.excess) + ' they give themselves away. The careful', 0, y + 22, { size: px }); K.text(ctx, 'pay less for it, and carry their claims alone.', 0, y + 41, { size: px }); });
    };
  });

  // 9. First the evals of the project (reports/evals.csv), one after the other, and then the plan of the A/B test: customers are drawn at random and read once, after a year
  show('checked', 8.6, function () {
    var evals = [['Earns more than today’s terms', '+€4.99'], ['The look at past claims pays', '+€0.68'], ['Ranks claims better than a regression', '+0.004'], ['Keeps the customers', '99.8%'], ['Customers don’t pay more in all', '+0.1%'], ['Holds if customers react strongly', '+€4.99'], ['Age groups come closer together', '−6.7 points'], ['The card keeps enough of the gain', '65%']], n = 64, u = dice(23), crowd = [], i; for (i = 0; i < n; i++) crowd.push([u(), u(), u()]);
    crowd.map(function (c, k) { return [c[2], k]; }).sort(function (a, b) { return a[0] - b[0]; }).forEach(function (c, place) { crowd[c[1]].push(place < n / 2 ? 0 : 1, place % (n / 2)); }); // drawn at random: one half goes to A, the other to B
    return function (ctx, w, h, t) {
      var slim = w < 460, px = slim ? 12.5 : 14.5, line1 = Math.min(28, h * 0.52 / 8), top = line1 * 0.6;
      evals.forEach(function (e, k) { var v = span(t, 0.36 * k, 0.36 * k + 0.35), y = top + line1 * k; ctx.globalAlpha = 0.25 + 0.75 * v; K.dot(ctx, 9, y, 8 * (0.5 + 0.5 * v), C.greenMark); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(5.2, y + 0.2); ctx.lineTo(8, y + 3); ctx.lineTo(12.8, y - 3); ctx.globalAlpha = v; ctx.stroke(); ctx.globalAlpha = 0.25 + 0.75 * v; K.text(ctx, e[0], 26, y + 0.5, { size: px, weight: 600, base: 'middle', color: C.ink }); K.text(ctx, e[1], w, y + 0.5, { size: px, weight: 700, base: 'middle', align: 'right', color: C.ink }); ctx.globalAlpha = 1; });
      var y1 = top + line1 * 8 + 10, low = h - 48, cols = 8, rows = 4, half = w / 2, pad = 10, gx = (half - 2 * pad - 24) / (cols - 1), y2 = y1 + 38, gy = Math.min(36, (low - 24 - y2) / (rows - 1)), go = span(t, 4.2, 5.7), said = span(t, 5.2, 5.8);
      ['A keeps today’s terms', 'B gets the desk’s'].forEach(function (s, g) { fade(ctx, said, function () { K.text(ctx, s, half * g + pad + (g ? 12 : 0), y1 + 14, { size: px, weight: 700, color: g ? C.redInk : C.blueInk }); }); });
      crowd.forEach(function (c, k) { var v = span(t, 3.2 + 0.008 * k, 3.6 + 0.008 * k), x0 = w * (0.28 + 0.44 * c[0]), z0 = y2 + (rows - 1) * gy * c[1], g = c[3], at = c[4], x = half * g + pad + (g ? 12 : 0) + 6 + gx * (at % cols), z = y2 + gy * Math.floor(at / cols); if (!v) return; ctx.globalAlpha = v; K.dot(ctx, x0 + (x - x0) * go, z0 + (z - z0) * go, slim ? 5 : 7.5, go < 0.5 ? C.greyMark : g ? C.redMark : C.blueMark, '#fff', 1.2); ctx.globalAlpha = 1; });
      var a = span(t, 5.7, 6.1), run = K.clamp((t - 6) / 1.9, 0, 1), x9 = w - 12, yb = h - 27; if (!a) return; ctx.globalAlpha = a; line(ctx, 10, yb, x9, yb, C.greyMark, 3); line(ctx, 10, yb, 10 + (x9 - 10) * run, yb, C.ink, 3); for (i = 0; i <= 12; i++) K.dot(ctx, 10 + (x9 - 10) * i / 12, yb, i === 12 ? 8 : 4, run >= i / 12 ? (i === 12 ? C.sun : C.ink) : '#fff', run >= i / 12 ? C.ink : C.greyMark, 2);
      K.text(ctx, 'Twelve months', 4, h - 5, { size: px - 1, weight: 600 }); fade(ctx, span(t, 7.8, 8.3), function () { K.text(ctx, 'and only here the result is read', w, h - 5, { size: px - 1, weight: 700, align: 'right', color: C.ink }); }); ctx.globalAlpha = 1;
    };
  });
})();
