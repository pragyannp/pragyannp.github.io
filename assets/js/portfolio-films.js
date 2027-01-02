/* portfolio-films.js: the moving pictures of the portfolio project. Each one shows how something happens, step by step, and says it in one line.
   The same thing always looks the same. Grey is what the past showed, blue is what the law makes of it, a dark ring is what came, red is luck or loss, and a coin is money.
   The numbers were measured (portfolio-data.js). Single days, years and markets are invented. stages.js plays them. */
(function () {
  'use strict';
  var T = window.PNP_GAP_DRAW, K = window.PNP_K, P = window.PNP, M = window.PNP_PORTFOLIO; if (!T || !K || !M) return;
  var C = P.C, D = M.D, S = D.story, part = T.part, span = T.span, mix = T.mix, line = T.line, text = K.text, fade = T.fade, GREY = T.GREY, LUCK = '#eb9c88', PALE = '#c9d0fa';
  var num = function (v, d) { return (v < 0 && Number(v.toFixed(d)) !== 0 ? '−' : '') + Math.abs(v).toFixed(d); }, pc = function (v, d) { return num(100 * v, d || 0) + '%'; }, small = function (w) { return w < 430 ? 12 : 14; }, tiny = function (w) { return w < 300 ? 11.5 : 13; }, range = function (n, f) { return Array.from({ length: n }, function (_, i) { return f(i); }); };
  var ring = function (ctx, x, y, r) { K.dot(ctx, x, y, r, '#fff', C.ink, Math.max(1.4, r * 0.36)); };
  // the twelve shares with which the page begins, at the end of 2025
  var NAMES = ['HDFC Bank', 'State Bank', 'TCS', 'ITC', 'Hindustan Unilever', 'Titan', 'Maruti Suzuki', 'Sun Pharma', 'Reliance', 'NTPC', 'Larsen & Toubro', 'Bharti Airtel'], WHO = []; D.shares.forEach(function (s, i) { if (NAMES.indexOf(s.name) >= 0) WHO.push(i); });
  var built = {}, one = function (clean) { return built[clean] || (built[clean] = M.build({ evening: 2026, days: 500, who: WHO, cap: 1, shorts: false, goal: 'best ratio', clean: clean })); };

  // ---------- slides ----------

  // 1. Two shares without any relation seem to be related for ten days. Then a hundred of them
  T.film('luckypairs', 17, [[0, 'Two invented shares. Each of them tosses its own coin every day, and they have nothing to do with each other.'], [3.4, 'After ten days they seem to be close relatives. The correlation is 0.81, where 1 is the highest.'], [6.2, 'With every day more of the luck disappears, and after a year the correlation is 0.01.'], [9.4, 'Now 100 such shares and a year of days. They make 4,950 pairs, and each colour is a correlation that doesn’t exist.'], [13.6, 'Real shares have real correlations, and this kind of luck lies on top of them. An optimiser can’t tell the two apart.']], function () {
    var z = M.bell(M.dice(1032)), a = [0], b = [0], x = [], y = []; range(250, function () { x.push(z()); y.push(z()); a.push(a[a.length - 1] + x[x.length - 1]); b.push(b[b.length - 1] + y[y.length - 1]); });
    var corr = function (n) { var m = 0, k = 0, i, p = 0, q = 0, r = 0; for (i = 0; i < n; i++) { m += x[i] / n; k += y[i] / n; } for (i = 0; i < n; i++) { p += (x[i] - m) * (y[i] - k); q += (x[i] - m) * (x[i] - m); r += (y[i] - k) * (y[i] - k); } return p / Math.sqrt(q * r); };
    var N = 100, g = M.bell(M.dice(5)), R = range(N, function () { var v = Float64Array.from({ length: 250 }, g), m = M.sum(v) / 250, s = 0; v.forEach(function (e, i) { v[i] = e - m; s += v[i] * v[i]; }); return v.map(function (e) { return e / Math.sqrt(s); }); }), cell = document.createElement('canvas'), c2 = cell.getContext('2d'); cell.width = cell.height = N;
    for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) { var v = i === j ? 0 : M.dot(R[i], R[j]), e = Math.min(1, Math.abs(v) / 0.16); c2.fillStyle = K.css(K.mix([246, 246, 251], P.rgb(v < 0 ? C.redMark : C.blueMark), e)); c2.fillRect(j, i, 1, 1); }
    return function (ctx, w, h, t) {
      var sz = small(w), u = span(t, 8.8, 10), top = mix(h * 0.9, h * 0.3, u), n = t < 6.2 ? 10 * part(t, 0.3, 3) : 10 * Math.pow(25, part(t, 6.2, 9)), f = Math.floor(n), far = Math.max(10, n), at = function (q) { return q[f] + (q[Math.min(250, f + 1)] - q[f]) * (n - f); }, lo = 1e9, hi = -1e9; for (var i = 0; i <= Math.max(10, f); i++) { lo = Math.min(lo, a[i], b[i]); hi = Math.max(hi, a[i], b[i]); }
      var X = function (d) { return 8 + (w - 22) * d / far; }, Y = function (v) { return top - 12 - (v - lo) / (hi - lo) * (top - sz - 48); }; line(ctx, [[0, top], [w, top]], T.THIN, 1.4);
      [[a, C.ink], [b, '#e7a92c']].forEach(function (q) { var pts = range(f + 1, function (d) { return [X(d), Y(q[0][d])]; }); pts.push([X(n), Y(at(q[0]))]); line(ctx, pts, q[1], 3); T.ball(ctx, X(n), Y(at(q[0])), 7, q[1]); });
      text(ctx, 'day ' + Math.round(n), w - 2, sz + 2, { size: sz, align: 'right' }); var r = corr(Math.max(4, Math.round(n))); fade(ctx, span(t, 2.6, 3.4), function () { text(ctx, 'correlation ' + num(r, 2), 0, sz + 4, { size: sz + 4, weight: 700, color: Math.abs(r) > 0.3 ? C.redInk : C.greenInk }); });
      if (u <= 0) return; var y0 = top + 16, side = Math.min(h - y0 - 2, w * 0.62), open = span(t, 9.6, 12.6); fade(ctx, u, function () { ctx.save(); ctx.beginPath(); ctx.rect(0, y0, side, side * open); ctx.clip(); ctx.imageSmoothingEnabled = false; ctx.drawImage(cell, 0, y0, side, side); ctx.restore(); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.strokeRect(0.75, y0, side - 1.5, side - 1); });
      fade(ctx, span(t, 11.5, 12.5), function () { var q = side + 18, wide = w - q; T.words(ctx, '100 shares and the same 100 shares', q, y0 + sz, wide, { size: sz, weight: 640, color: C.ink }); [['seem to move together', C.blueMark], ['seem to move apart', C.redMark]].forEach(function (l, k) { var yy = y0 + side * 0.42 + k * sz * 3.4; T.box(ctx, q, yy, 15, 15, 2, l[1]); T.words(ctx, l[0], q + 22, yy + 12, wide - 22, { size: sz, color: C.ink }); }); });
    };
  });

  // 2. A hundred movements that chance alone has made fall where the law says. Real shares fall there too, with some exceptions
  T.film('noiselaw', 17, [[0, 'Take 100 invented shares without any relation, and search for common movements all the same. Chance makes 100 of them, and each ball is one.'], [5, 'In 1967 Marchenko and Pastur calculated where these balls have to fall. Their <strong>law</strong> only asks how many shares there are for each day.'], [9, 'Now 100 real shares from India. Most of their balls lie where chance would put them as well.'], [13, 'The blue ones stand outside. The largest is the market, far to the right. Yet the border is blurred, and each ball carries some noise.']], function () {
    var g = M.bell(M.dice(3)), N = 100, DAYS = 500, R = range(N, function () { var v = Float64Array.from({ length: DAYS }, g), m = M.sum(v) / DAYS, s = 0; v.forEach(function (e, i) { v[i] = e - m; s += v[i] * v[i]; }); return v.map(function (e) { return e / Math.sqrt(s); }); }), A = R.map(function (p) { return Float64Array.from(R, function (q) { return M.dot(p, q); }); }), luck = M.spread(A).values.slice().reverse(), real = S.directions.IN[0].slice().reverse(), q = N / DAYS, fit = M.noiseOf(S.directions.IN[0], q), END = 3.2, BIN = 0.1, u = T.dice(4), when = range(N, function () { return u(); });
    var pile = function (list) { var h = {}; return list.map(function (v) { var b = Math.floor(v / BIN); h[b] = (h[b] || 0) + 1; return [b, h[b] - 1]; }); }, P1 = pile(luck), P2 = pile(real);
    return function (ctx, w, h, t) {
      var sz = small(w), base = h - sz * 3.4, bw = (w - 8) / (END / BIN), r = Math.min(bw / 2, (base - 44) / 34), X = function (v) { return 4 + (w - 8) * v / END; }, H = function (v) { return 2 * r * v; }, turn = span(t, 9, 10), now = t < 9.4 ? [1, 1, M.edges(q)] : null;
      line(ctx, [[0, base], [w, base]], C.ink, 2); [0, 1, 2, 3].forEach(function (v) { text(ctx, String(v), X(v), base + sz + 5, { size: sz, align: v ? 'center' : 'left' }); }); text(ctx, 'size of the movement, where 1 is an average share', w, h - 3, { size: sz, align: 'right', weight: 600, color: C.ink });
      var curve = function (size, share, color, a) { var pts = [], e = M.edges(q, size); for (var k = 0; k <= 90; k++) { var v = e[0] + (e[1] - e[0]) * (k / 90); pts.push([X(v), base - H(share * N * BIN * M.density(v, q, size))]); } pts[0][1] = pts[90][1] = base; pts = pts.slice(0, Math.max(2, Math.ceil(91 * a))); line(ctx, pts, color, 3.4); return e; };
      if (turn < 1) P1.forEach(function (p, k) { var a = part(t, 0.3 + 3.6 * when[k], 0.9 + 3.6 * when[k]); if (a <= 0) return; fade(ctx, 1 - turn, function () { K.dot(ctx, X((p[0] + 0.5) * BIN), mix(-12, base - r - 2 * r * p[1], a * a) + turn * 30, r - 0.8, LUCK); }); });
      if (t > 9.6) P2.forEach(function (p, k) { var v = real[k], a = part(t, 9.7 + 2.4 * when[k], 10.3 + 2.4 * when[k]); if (a <= 0) return; var out = v > fit.edge, x = Math.min(X(END) - r, X((p[0] + 0.5) * BIN)); if (v > END) { if (k < N - 1) { x = w - 3 * r; } else x = w - r; } var y = v > END ? base - r : base - r - 2 * r * p[1]; K.dot(ctx, x, mix(-12, y, a * a), r - 0.8, out ? K.css(K.mix(P.rgb(LUCK), P.rgb(C.blueMark), span(t, 13, 13.6))) : LUCK); });
      var a = span(t, 5, 7.4), size = mix(1, fit.size, span(t, 9.8, 11.6)), share = mix(1, (N - fit.signals) / N, span(t, 9.8, 11.6)); if (a > 0) { var e = curve(size, share, C.ink, a); fade(ctx, span(t, 7.2, 8), function () { e.forEach(function (v) { line(ctx, [[X(v), base], [X(v), base - h * 0.34]], C.ink, 1.3, [5, 5]); }); text(ctx, 'the border of chance', X(e[1]) + 7, base - h * 0.34 + sz, { size: sz, weight: 640, color: C.ink }); }); }
      fade(ctx, span(t, 13, 13.8), function () { T.tag(ctx, 'the market, ' + num(real[N - 1], 0) + ' →', w, base - 2 * r - 22, { align: 'right', size: sz, color: C.blueMark, inside: w }); });
    };
  });

  // 3. The centre. The calm directions are not as calm as they seem, and the law knew it
  T.film('realrisk', 17.5, [[0, '100 shares can move together in 100 directions, from the whole market on the left to the calmest mixture on the right. The bars show the risk that was seen in two years.'], [4.6, 'An optimiser looks for calm, so it puts the money into the last directions.'], [8, 'Then the next year comes. The rings show the risk that came, and the ten calmest brought <strong>1.5 times</strong> what had been seen.'], [12, 'The blue line is what the law makes of the grey bars. It knows only the past, and it lies close to what came.']], function () {
    var Q = S.directions.IN.map(function (l) { return l.map(Math.sqrt); }), n = 100, TOP = 1.5, u = T.dice(8), coins = range(26, function (i) { return [0.9 + 0.1 * u(), u(), i]; });
    return function (ctx, w, h, t) {
      var sz = small(w), L = 30, base = h - sz * 2.6, top = 46, c = (w - L) / n, X = function (i) { return L + c * (i + 0.5); }, Y = function (v) { return base - Math.min(v, TOP) / TOP * (base - top); };
      [0, 0.5, 1, 1.5].forEach(function (v) { line(ctx, [[L, Y(v)], [w, Y(v)]], T.THIN, 1); text(ctx, String(v), L - 7, Y(v) + 5, { size: sz, align: 'right' }); }); text(ctx, 'risk, where an average share has 1', 0, sz + 2, { size: sz, weight: 640, color: C.ink });
      Q[0].forEach(function (v, i) { var a = span(t, 0.3 + 2.6 * i / n, 0.9 + 2.6 * i / n), hot = i >= 90 ? span(t, 4.6, 5.2) * (1 - span(t, 11.6, 12.2)) : 0; ctx.fillStyle = K.css(K.mix(P.rgb(GREY), P.rgb('#8f91ab'), hot)); var y = mix(base, Y(v), a); ctx.fillRect(X(i) - c * 0.4, y, c * 0.8, base - y); });
      fade(ctx, span(t, 1.4, 2), function () { text(ctx, 'the market, ' + num(Q[0][0], 1), L + c * 4 + 2, top + 5, { size: sz, color: C.ink }); }); text(ctx, 'the market', L, h - 4, { size: sz }); text(ctx, 'the calmest', w, h - 4, { size: sz, align: 'right' });
      var gone = 1 - span(t, 8, 9); coins.forEach(function (q) { var a = part(t, 5 + 1.6 * q[1], 5.6 + 1.6 * q[1]), r = w < 430 ? 6 : 8, x = L + (w - L) * q[0] - 3, y = Y(0.56) - 6 - (q[2] % 5) * r * 1.15; if (a > 0) fade(ctx, gone, function () { T.coin(ctx, Math.min(x, w - r - 1), mix(top - 20, y, a * a), r, 1, '₹'); }); });
      for (var i = 0; i < n; i += 2) { var b = span(t, 8.2 + 1.8 * i / n, 8.9 + 1.8 * i / n); if (b > 0) (function (k) { fade(ctx, b, function () { ring(ctx, X(k), mix(Y(Q[0][k]), Y(Q[2][k]), b), w < 430 ? 2.8 : 4); }); })(i); }
      var f = Math.floor((n - 1) * part(t, 12, 14.4)), pts = range(f + 1, function (k) { return [X(k), Y(Q[1][k])]; }); if (t > 12) line(ctx, pts, C.blueMark, 4);
      fade(ctx, span(t, 10.2, 11) * (1 - span(t, 12, 12.5)), function () { T.tag(ctx, '1.5 times the risk that was seen', w, Y(0.95), { align: 'right', size: sz, color: C.redMark, inside: w }); });
      fade(ctx, span(t, 14.4, 15.2), function () { var y = top + 30; [['seen in two years', 0], ['after the law', 1], ['came in the year after', 2]].forEach(function (q, k) { var x = w * 0.46, yy = y + k * (sz + 10); if (k === 0) { ctx.fillStyle = GREY; ctx.fillRect(x, yy - 10, 18, 12); } else if (k === 1) line(ctx, [[x, yy - 4], [x + 18, yy - 4]], C.blueMark, 4); else ring(ctx, x + 9, yy - 4, 4.5); text(ctx, q[0], x + 28, yy, { size: sz, weight: 600, color: C.ink }); }); });
    };
  });

  // 4. Random portfolios, the curve that no mixture can pass, and the line that touches it
  T.film('touchingline', 17.5, [[0, 'Twelve Indian shares, mixed at random, as in my first version. Each dot is a portfolio. Further left is calmer, and further up earns more.'], [4.6, 'Markowitz doesn’t search at random. His line walks from corner to corner along the best portfolios of all, and no mixture lies beyond it.'], [8.8, 'The bank pays 5.5% without risk. Turn a line around this point until it touches the curve. There each unit of risk earns the most.'], [13, 'The textbook draws the grey curve. It lies further to the left, since it believes in a calm that was partly luck.']], function () {
    var b = one(true), o = one(false), u = T.dice(3), cloud = range(700, function () { var w = b.w.map(function () { return u(); }), s = M.sum(w); w = w.map(function (v) { return v / s; }); return [Math.sqrt(M.variance(b.cov, w)), M.dot(w, b.mean), u()]; }), way = M.curve(b.f, b.mean, b.cov, 24), old = M.curve(o.f, o.mean, o.cov, 24), corners = b.f.corners.slice(1).map(function (w) { return [Math.sqrt(M.variance(b.cov, w)), M.dot(w, b.mean)]; }), steep = (b.gain - D.free) / b.risk, LO = [0, 0.02], HI = [0.235, 0.25];
    return function (ctx, w, h, t) {
      var sz = small(w), L = 40, B = h - sz * 2.7, X = function (v) { return L + (w - L - 8) * (v - LO[0]) / (HI[0] - LO[0]); }, Y = function (v) { return B - (B - 30) * (v - LO[1]) / (HI[1] - LO[1]); };
      [0.05, 0.1, 0.15, 0.2, 0.25].forEach(function (v) { line(ctx, [[L, Y(v)], [w, Y(v)]], T.THIN, 1); text(ctx, pc(v), L - 7, Y(v) + 5, { size: sz, align: 'right' }); }); [0, 0.1, 0.2].forEach(function (v) { text(ctx, pc(v), X(v), B + sz + 5, { size: sz, align: 'center' }); }); text(ctx, 'expected return', 0, sz + 1, { size: sz, weight: 640, color: C.ink }); text(ctx, 'risk in a year', w, h - 3, { size: sz, weight: 640, align: 'right', color: C.ink });
      cloud.forEach(function (c) { var a = part(t, 0.3 + 3.2 * c[2], 0.6 + 3.2 * c[2]); if (a) K.dot(ctx, X(c[0]), Y(c[1]), 2.4 * a, 'rgba(231,169,44,.5)'); });
      var k = part(t, 4.8, 8.2) * (way.length - 1), f = Math.floor(k); if (t > 4.8) { line(ctx, way.slice(0, f + 1).map(function (p) { return [X(p[0]), Y(p[1])]; }), C.blueMark, 4); corners.forEach(function (p) { if (way[f][1] <= p[1] + 1e-9) ring(ctx, X(p[0]), Y(p[1]), 4); }); if (t < 8.6) T.ball(ctx, X(way[f][0]), Y(way[f][1]), 9, C.blueMark); fade(ctx, span(t, 8.1, 8.6), function () { var p = way[way.length - 1]; text(ctx, 'the calmest', X(p[0]) - 4, Y(p[1]) + sz + 10, { size: sz, weight: 640, align: 'center', color: C.ink }); }); }
      var old1 = span(t, 13, 15); if (old1) line(ctx, old.slice(0, Math.max(2, Math.ceil(old.length * old1))).map(function (p) { return [X(p[0]), Y(p[1])]; }), '#8f91ab', 3.2); if (old1) fade(ctx, span(t, 15, 15.6), function () { var p = old[Math.floor(old.length * 0.72)]; text(ctx, 'textbook', X(p[0]) - 9, Y(p[1]) - 2, { size: sz, weight: 640, align: 'right', color: '#6b6d8c' }); });
      fade(ctx, span(t, 8.8, 9.3), function () { var s = mix(steep * 2.1, steep, span(t, 9.3, 12)), e = Math.min(HI[0], (HI[1] + 0.005 - D.free) / s); line(ctx, [[X(0), Y(D.free)], [X(e), Y(D.free + s * e)]], C.ink, 2.2, [8, 5]); K.dot(ctx, X(0), Y(D.free), 7, T.GOLD, C.ink, 1.6); text(ctx, 'the bank, 5.5%', X(0) + 13, Y(D.free) + 16, { size: sz, color: C.ink }); });
      fade(ctx, span(t, 11.8, 12.4), function () { K.dot(ctx, X(b.risk), Y(b.gain), 10, C.redMark, '#fff', 2.6); T.tag(ctx, 'the best ratio', X(b.risk) + 18, Y(b.gain) + 24, { align: 'left', size: sz, color: C.redMark, inside: w }); });
    };
  });

  // 5. Beta as a movement, the line of the theory, and what five groups of shares really earned
  T.film('betaline', 17, [[0, 'When the market moves by one step, each share follows with a step of its own. Its length is the <strong>beta</strong>.'], [5.6, 'The theory says that only this is paid for. So every beta has its promised return, and all of them lie on one line, the security market line.'], [10, 'I sorted Indian shares by their beta every January for fourteen years. The balls show what the five groups really earned.'], [13.4, 'The shares with the lowest beta earned ' + pc(S.betas[0][2], 1) + ' above the bank, and those with the highest ' + pc(S.betas[4][2], 1) + '. The distance to the line is called alpha.']], function () {
    var G = S.betas, sway = function (t) { return Math.sin(t * 2.1) * 0.75 + 0.35 * Math.sin(t * 3.7 + 1); };
    return function (ctx, w, h, t) {
      var sz = small(w), L = 42, B = h - sz * 2.7, X = function (v) { return L + (w - L - 14) * v / 2.25; }, Y = function (v) { return B - (B - 34) * v / 0.24; }, go = span(t, 5.2, 7), one = (B - 60) * 0.17;
      fade(ctx, go, function () { [0, 0.05, 0.1, 0.15, 0.2].forEach(function (v) { line(ctx, [[L, Y(v)], [w, Y(v)]], T.THIN, 1); text(ctx, pc(v), L - 7, Y(v) + 5, { size: sz, align: 'right' }); }); text(ctx, 'a year, above the bank', 0, sz + 1, { size: sz, weight: 640, color: C.ink }); });
      fade(ctx, 1 - go, function () { var mid = B * 0.52, m = sway(t) * one; line(ctx, [[L, mid], [w, mid]], T.THIN, 1.4, [6, 5]); line(ctx, [[L, mid], [L, mid - m]], T.GOLD, 5); T.ball(ctx, L, mid - m, 13, T.GOLD); text(ctx, 'market', L, B + sz + 5, { size: sz, weight: 700, align: 'center', color: C.ink }); });
      G.forEach(function (g, k) { var x = X(g[0]), mid = B * 0.52, m = sway(t - 0.05) * one * g[0], y = mix(mid - m, Y(g[1]), go), came = span(t, 10 + 0.3 * k, 11.4 + 0.3 * k), y1 = mix(y, Y(g[2]), came); if (go < 1) fade(ctx, 1 - go, function () { line(ctx, [[x, mid], [x, mid - m]], PALE, 5); }); if (came) { line(ctx, [[x, Y(g[1])], [x, y1]], g[2] > g[1] ? C.greenMark : C.redMark, 4); ring(ctx, x, Y(g[1]), 4); } T.ball(ctx, x, y1, 12, C.blueMark); text(ctx, num(g[0], 1), x, B + sz + 5, { size: sz, weight: 640, align: 'center', color: C.ink }); fade(ctx, span(t, 13.2, 13.8), function () { text(ctx, pc(g[2], 0), x, y1 + (g[2] > g[1] ? -20 : 28), { size: sz + 1, weight: 700, align: 'center', color: g[2] > g[1] ? C.greenInk : C.redInk }); }); });
      var end = 2.25 * span(t, 7, 9); if (t > 7) line(ctx, [[X(0), Y(0)], [X(end), Y(end * G[4][1] / G[4][0])]], C.ink, 2.6); fade(ctx, span(t, 8.8, 9.4), function () { text(ctx, 'security market line', X(2.2), Y(2.2 * G[4][1] / G[4][0]) - 12, { size: sz, weight: 640, align: 'right', color: C.ink }); });
      text(ctx, 'beta of five groups of shares', w, h - 3, { size: sz, weight: 640, align: 'right', color: C.ink });
    };
  });

  // 6. One opinion, trusted more and more
  T.film('opinionweights', 15.3, [[0, 'Black and Litterman begin with what everybody holds. Without an opinion it stays like this. Here it is equal parts of six shares.'], [4.4, 'Somebody has an opinion, namely that TCS will beat ITC by 5% a year.'], [7.2, 'Now the trust in it grows from nothing to 90%, and the money moves, as far as the trust allows.'], [12.6, 'Only the two shares of the opinion have moved. The others stay where they were, so one can see what an opinion does.']], function () {
    var Q = S.opinion, n = 6;
    return function (ctx, w, h, t) {
      var sz = small(w), trust = 9 * span(t, 7.4, 12), f = Math.min(8, Math.floor(trust)), W = Q.names.map(function (_, i) { return mix(Q.weights[f][i], Q.weights[f + 1][i], trust - f); }), B = h * 0.72, top = h * 0.25, c = w / n, H = (B - top) / 0.3;
      fade(ctx, span(t, 4.4, 5.2), function () { var ww = Math.min(w - 2, 390), x = (w - ww) / 2, hh = sz * 3.1; T.box(ctx, x, 4, ww, hh, 12, '#fff1c7', '#d99a1e', 1.8); text(ctx, 'TCS will beat ITC by 5% a year', w / 2, 4 + hh / 2 + sz * 0.36, { size: sz + 2, weight: 700, align: 'center', color: C.ink }); ctx.fillStyle = '#fff1c7'; ctx.beginPath(); ctx.moveTo(w * 0.3, 3 + hh); ctx.lineTo(w * 0.27, 20 + hh); ctx.lineTo(w * 0.36, 3 + hh); ctx.fill(); line(ctx, [[w * 0.3, 4 + hh], [w * 0.27, 20 + hh], [w * 0.36, 4 + hh]], '#d99a1e', 1.8); });
      line(ctx, [[0, B], [w, B]], C.ink, 2); W.forEach(function (v, i) { var a = span(t, 0.3 + 0.25 * i, 1.2 + 0.25 * i), hh = H * v * a, x = c * i + c * 0.18, ww = c * 0.64, hot = span(t, 4.8, 5.4) * (i === 0 || i === 2 ? 1 : 0), y0 = B - H / 6; T.box(ctx, x, B - hh, ww, hh, 4, K.css(K.mix(P.rgb(PALE), P.rgb(i === 2 ? C.redMark : C.blueMark), hot))); if (trust > 0.05) line(ctx, [[x - 4, y0], [x + ww + 4, y0]], C.ink, 1.3, [4, 4]); fade(ctx, a, function () { text(ctx, pc(v), x + ww / 2, B - hh - 8, { size: sz + 1, weight: 700, align: 'center', color: C.ink }); }); T.words(ctx, Q.names[i], x + ww / 2, B + sz + 6, c - 4, { size: sz, align: 'center', color: C.ink, weight: hot ? 700 : 440, tall: 1.15 }); });
      fade(ctx, span(t, 6.6, 7.2), function () { var y = h - sz * 1.5, L = w < 430 ? 96 : 128, R = w - 52, x = L + (R - L) * trust / 10; text(ctx, 'trust in it', 0, y + 5, { size: sz, weight: 640, color: C.ink }); line(ctx, [[L, y], [R, y]], T.THIN, 5); line(ctx, [[L, y], [x, y]], '#e7a92c', 5); T.ball(ctx, x, y, 10, '#e7a92c'); text(ctx, pc(trust / 10), w, y + 5, { size: sz + 1, weight: 700, align: 'right', color: C.ink }); });
    };
  });

  // 7. The weather of the market, and an investor who thinks years ahead
  T.film('weatherplan', 17.5, [[0, 'Markets have calm weeks and storms, and nobody sees the change directly. A filter by Hamilton guesses it from the returns. This is India since 2019.'], [5.4, 'In calm weeks the investor holds shares, and when a storm is likely the money goes to the bank.'], [10.6, 'Should one think five years ahead, and not only a week? I worked the plan out backwards from the last week. It changed by 0.2 points at most.'], [14, 'The largest fall became smaller, but each unit of risk earned less than in shares all the time. So I show the weather and don’t trade on it.']], function () {
    var Q = S.weather, n = Q.length, plan = Q.map(function (s, i) { var p = S.plans[Math.floor(i / 12)]; return (1 - s) * p[1] + s * p[2]; });
    return function (ctx, w, h, t) {
      var sz = small(w), L = 4, c = (w - 2 * L) / n, X = function (i) { return L + c * i; }, now = Math.min(n, n * part(t, 0.4, 10)), f = Math.min(n - 1, Math.floor(now)), s = Q[f], sky = h * 0.2, y1 = h * 0.24, h1 = h * 0.17, y2 = h * 0.5, h2 = h * 0.17, end = span(t, 10.4, 11.2);
      (function () { var x = K.clamp(X(now), 40, w - 40), r = Math.min(30, h * 0.06), wet = K.clamp((s - 0.15) * 2, 0, 1); fade(ctx, 1 - wet, function () { T.sun(ctx, x, sky * 0.55, r, t * 0.4); }); fade(ctx, wet, function () { T.cloud(ctx, x, sky * 0.45, r * 1.3, '#6f7192', t * 1.3); }); })();
      text(ctx, 'how likely a storm is', 0, y1 - 4, { size: sz, weight: 640, color: C.ink }); text(ctx, 'money in shares', 0, y2 - 6, { size: sz, weight: 640, color: C.ink });
      var show = span(t, 5.2, 6), fill = function (y, H, g, color, upto) { ctx.fillStyle = color; for (var i = 0; i < upto; i++) { var v = g(i); ctx.fillRect(X(i), y + H * (1 - v), c + 0.5, H * v); } }; fill(y1, h1, function (i) { return Q[i]; }, '#6f7192', Math.ceil(now)); line(ctx, [[L, y1 + h1], [w - L, y1 + h1]], C.ink, 1.4); fade(ctx, show, function () { fill(y2, h2, function (i) { return plan[i]; }, C.blueMark, Math.ceil(now)); }); line(ctx, [[L, y2 + h2], [w - L, y2 + h2]], C.ink, 1.4);
      [2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026].forEach(function (y, k) { if (w > 430 || k % 2 === 0) text(ctx, String(y), X(12 * k) + 2, y2 + h2 + sz + 5, { size: sz - 1 }); line(ctx, [[X(12 * k), y2 + h2], [X(12 * k), y2 + h2 + 5]], C.ink, 1.2); });
      var y = y2 + h2 + sz * 2.6 + 12, room = h - y; fade(ctx, end, function () { var A = S.plans[0], full = w - (w < 430 ? 150 : 190); text(ctx, 'Money in shares when a storm is certain', 0, y + 2, { size: sz, weight: 640, color: C.ink }); [['one week ahead', A[3]], ['five years ahead', A[2]]].forEach(function (q, k) { var yy = y + 12 + k * (sz + 10), x0 = w < 430 ? 104 : 126; text(ctx, q[0], 0, yy + 13, { size: sz, color: C.ink }); T.box(ctx, x0, yy + 1, full, 15, 3, '#eceaf3'); T.box(ctx, x0, yy + 1, full * q[1] * span(t, 11, 12), 15, 3, C.blueMark); text(ctx, pc(q[1], 1), w, yy + 13, { size: sz, weight: 700, align: 'right', color: C.ink }); }); });
      fade(ctx, span(t, 14, 14.8), function () { var q = S.timing.IN, yy = h - 5; text(ctx, 'Largest fall ' + pc(q['looks ahead']) + ' with the weather, ' + pc(q['all in shares']) + ' without', 0, yy, { size: sz, weight: 700, color: C.greenInk }); });
    };
  });

  // 8. One year, then another, then four hundred. The worst five in a hundred
  T.film('thousandyears', 17, [[0, 'One possible year for 100 rupees. Each day is drawn so that the shares move together as they really do.'], [3.6, 'Another year, and another. None of them will come, but all of them together say what can happen.'], [8.6, 'Where the years end they pile up. Five in a hundred end below the red line. This is the <strong>value at risk</strong>.'], [12.4, 'It is only a border. The <strong>CVaR</strong> asks how bad it gets behind it, and gives the mean of the red years.']], function () {
    var b = one(true), paths = M.futures(b.mean, b.cov, b.w, 400, 11), e = M.limits(paths.map(function (p) { return p[52]; })), lo = 0.68, hi = 1.76, bins = 44, step = (hi - lo) / bins, place = [], count = new Array(bins).fill(0); paths.forEach(function (p) { var k = Math.floor((p[52] - lo) / step); place.push(k >= 0 && k < bins ? [k, count[k]++] : null); });
    return function (ctx, w, h, t) {
      var sz = small(w), L = 42, B = h - sz * 2.4, side = Math.min(190, w * 0.32), R = w - side, X = function (k) { return L + (R - L) * k / 52; }, Y = function (v) { return B - (v - lo) / (hi - lo) * (B - 28); }, shown = t < 3.6 ? 1 : 1 + Math.floor(399 * Math.pow(part(t, 3.8, 8.2), 2.2)), red = span(t, 9, 9.8), bw = (side - 14) / Math.max.apply(null, count), bh = (B - 28) / bins;
      [0.8, 1, 1.2, 1.4, 1.6].forEach(function (v) { line(ctx, [[L, Y(v)], [R, Y(v)]], T.THIN, 1); text(ctx, '₹' + Math.round(100 * v), L - 7, Y(v) + 5, { size: sz, align: 'right' }); }); text(ctx, 'today', L, h - 3, { size: sz }); text(ctx, 'in a year', R, h - 3, { size: sz, align: 'right' });
      for (var i = 0; i < shown; i++) { var p = paths[i], a = i ? 1 : part(t, 0.3, 3.2), n = Math.max(2, Math.ceil(53 * a)), bad = p[52] <= e.border, col = bad && red > 0 ? 'rgba(224,106,80,' + (0.35 + 0.4 * red) + ')' : i ? 'rgba(90,106,223,' + mix(0.5, 0.13, Math.min(1, shown / 60)) + ')' : C.blueMark; line(ctx, range(n, function (k) { return [X(k), Y(p[k])]; }), col, i ? 1.3 : 2.6); }
      place.forEach(function (q, i) { if (i >= shown || t < 3.2 || !q) return; ctx.fillStyle = paths[i][52] <= e.border ? K.css(K.mix(P.rgb(C.blueMark), P.rgb(C.redMark), red)) : C.blueMark; ctx.fillRect(R + 10 + q[1] * bw, B - (q[0] + 1) * bh + 0.6, Math.max(1, bw - 0.6), bh - 1.2); });
      fade(ctx, red, function () { line(ctx, [[L, Y(e.border)], [w, Y(e.border)]], C.redMark, 2.2); T.tag(ctx, 'value at risk, ' + pc(1 - e.border, 1), w, Y(e.border) - 15, { align: 'right', size: sz, color: C.redMark, inside: w }); });
      fade(ctx, span(t, 12.6, 13.4), function () { var y = mix(Y(e.border), Y(e.mean), span(t, 12.6, 14)); ctx.fillStyle = C.ink; ctx.beginPath(); ctx.moveTo(R + 8, y); ctx.lineTo(R - 6, y - 8); ctx.lineTo(R - 6, y + 8); ctx.fill(); text(ctx, 'CVaR, ' + pc(1 - e.mean, 1), w, y + sz + 8, { size: sz, weight: 700, align: 'right', color: C.ink }); });
    };
  });

  // ---------- stages ----------

  // 1. What was promised, and what came, for the textbook and after cleaning
  T.film('brokenpromise', 7.4, [[0, '']], function () {
    var Q = S.kept;
    return function (ctx, w, h, t) {
      var sz = tiny(w), L = 4, B = h - sz * 2.9, top = sz * 2.3, Y = function (v) { return B - (B - top) * v / 2.5; }, c = (w - L) / 2; text(ctx, 'Risk that came, where the promise is 1', 0, sz + 1, { size: sz, weight: 700, color: C.ink });
      [['IN', 'India'], ['US', 'United States']].forEach(function (m, k) { [['textbook', GREY, 1.4], ['cleaned', C.blueMark, 4.6]].forEach(function (q, j) { var v = Q[m[0]][q[0]], a = span(t, 0.5 + 0.3 * k, 1.2 + 0.3 * k), up = span(t, q[2] + 0.3 * k, q[2] + 1.8 + 0.3 * k), x = L + c * k + c * (0.3 + 0.36 * j), bw = Math.min(44, c * 0.28), now = mix(a, v, up); T.box(ctx, x - bw / 2, Y(now), bw, B - Y(now), 4, q[1]); fade(ctx, span(t, q[2] + 1.5, q[2] + 2), function () { text(ctx, num(v, 1), x, Y(now) - 6, { size: sz + 2, weight: 700, align: 'center', color: C.ink }); }); }); text(ctx, m[1], L + c * (k + 0.48), B + sz + 4, { size: sz, align: 'center', color: C.ink }); });
      line(ctx, [[0, Y(1)], [w, Y(1)]], C.redMark, 2, [6, 5]); line(ctx, [[0, B], [w, B]], C.ink, 1.6); var y = h - 2; T.box(ctx, 0, y - 10, 11, 11, 2, GREY); text(ctx, 'textbook', 16, y, { size: sz, color: C.ink }); T.box(ctx, w * 0.34, y - 10, 11, 11, 2, C.blueMark); text(ctx, 'after the law', w * 0.34 + 16, y, { size: sz, color: C.ink }); line(ctx, [[w * 0.74, y - 4], [w * 0.74 + 16, y - 4]], C.redMark, 2, [5, 4]); text(ctx, 'promise', w * 0.74 + 20, y, { size: sz, color: C.ink });
    };
  });

  // 2. Calm and stormy days are brought to one size
  T.film('evendays', 9.3, [[0, '']], function () {
    var z = M.bell(M.dice(41)), n = 84, h0 = 1, sig = [], e = [], s = range(n, function (i) { return i > 34 && i < 58 ? 3.1 * Math.exp(-Math.pow((i - 44) / 9, 2)) + 1 : 1; }), v = 1; s.forEach(function (q) { sig.push(Math.sqrt(v)); var x = z() * q; e.push(x); v = 0.06 + 0.16 * x * x + 0.8 * v; });
    return function (ctx, w, h, t) {
      var sz = tiny(w), mid = h * 0.53, A = h * 0.052, c = w / n, u = span(t, 6, 8), all = part(t, 0.4, 3.4) * n, band = part(t, 3.6, 5.4) * n; text(ctx, t < 3.5 ? 'Daily returns with a storm in the middle' : t < 6 ? 'GARCH measures the size of each day' : 'Each day, divided by its own size', 0, sz + 1, { size: sz, weight: 700, color: C.ink });
      if (band > 1) { ctx.fillStyle = 'rgba(243,193,79,.42)'; ctx.beginPath(); for (var i = 0; i < band; i++) ctx.lineTo(c * (i + 0.5), mid - 1.9 * A * mix(sig[i], 1.6, u)); for (i = Math.ceil(band) - 1; i >= 0; i--) ctx.lineTo(c * (i + 0.5), mid + 1.9 * A * mix(sig[i], 1.6, u)); ctx.fill(); }
      for (i = 0; i < Math.floor(all); i++) { var x = e[i] * mix(1, 1.6 / sig[i], u), y = A * x; ctx.fillStyle = K.css(K.mix(P.rgb(x < 0 ? C.redMark : C.blueMark), P.rgb(C.blueMark), u)); ctx.fillRect(c * i + c * 0.15, Math.min(mid, mid - y), c * 0.7, Math.max(1, Math.abs(y))); } line(ctx, [[0, mid], [w, mid]], C.ink, 1.4);
      fade(ctx, span(t, 8.2, 8.8), function () { text(ctx, 'Now the law of noise may be used', 0, h - 4, { size: sz, weight: 700, color: C.greenInk }); });
    };
  });

  // 3. An invented market whose truth is known. How far is each answer away from it?
  T.film('knownmarket', 8.4, [[0, '']], function () {
    return function (ctx, w, h, t) {
      var sz = tiny(w), x0 = w * 0.5, y0 = h * 0.55, R = Math.min(w * 0.44, h * 0.36), u = T.dice(6), go = span(t, 1.6, 4), law = span(t, 5, 7); text(ctx, t < 1.6 ? 'In an invented market I know the truth' : t < 5 ? 'The textbook guesses it from 200 days' : 'The law brings each guess nearer to it', 0, sz + 1, { size: sz, weight: 700, color: C.ink });
      [1, 0.66, 0.33].forEach(function (q, k) { ctx.beginPath(); ctx.ellipse(x0, y0, R * q * 1.18, R * q, 0, 0, 6.2832); ctx.fillStyle = ['#eef0fd', '#dde2fb', '#c9d0fa'][k]; ctx.fill(); }); K.dot(ctx, x0, y0, 7, C.greenMark, '#fff', 2); text(ctx, 'the truth', x0, y0 + 22, { size: sz, weight: 700, align: 'center', color: C.greenInk });
      for (var i = 0; i < 24; i++) { var a = u() * 6.2832, d = 0.78 + 0.22 * u(), far = mix(0, d, span(t, 1.6 + 1.2 * i / 24, 2.4 + 1.2 * i / 24)) * mix(1, S.waste, law); if (go > 0) T.ball(ctx, x0 + Math.cos(a) * R * 1.12 * far, y0 + Math.sin(a) * R * 0.95 * far, 5.5, law > 0.5 ? C.blueMark : '#8f91ab'); }
      fade(ctx, span(t, 7.2, 7.8), function () { text(ctx, 'One third less risk is wasted', w / 2, h - 3, { size: sz + 1, weight: 700, align: 'center', color: C.blueInk }); });
    };
  });

  // 4. The exam as a race over 92 months
  T.film('examrace', 9.8, [[0, '']], function () {
    var Q = S.race.IN, NAME = Object.keys(Q).sort(function (a, b) { return Q[b] - Q[a]; });
    return function (ctx, w, h, t) {
      var sz = tiny(w), L = Math.min(140, w * 0.42), top = sz * 2.5, rh = (h - top - sz * 1.8) / 6, a = part(t, 0.8, 8.4), m = Math.min(92, Math.round(92 * a)), X = function (v) { return L + (w - L - 46) * v / 0.222; }, mon = m % 12, y = 2019 + Math.floor(m / 12);
      text(ctx, 'How much calmer so far, India', 0, sz + 1, { size: sz, weight: 700, color: C.ink }); text(ctx, ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][mon] + ' ' + y, w, sz + 1, { size: sz, weight: 700, align: 'right', color: C.blueInk });
      NAME.concat(['textbook']).forEach(function (q, k) { var v = Q[q] || 0, yy = top + rh * (k + 0.5), R = [0].concat(S.months[q] || []), s = 92 * a, f = Math.floor(s), now = v ? mix(R[f], R[Math.min(92, f + 1)], s - f) : 0, x = X(Math.max(0, now)), mine = q === 'my centre'; text(ctx, q === 'my centre' ? 'the whole law' : q, L - 12, yy + 4.5, { size: w < 330 ? 10.5 : sz, align: 'right', weight: mine ? 700 : 440, color: C.ink }); line(ctx, [[L, yy], [w - 40, yy]], T.THIN, 1.2); if (v) line(ctx, [[L, yy], [x, yy]], mine ? C.blueMark : GREY, 4); T.ball(ctx, x, yy, mine ? 8 : 6.5, mine ? C.blueMark : '#9a9cb6'); fade(ctx, span(t, 8.6, 9.2), function () { text(ctx, v ? pc(v, 1) : '0', w, yy + 4.5, { size: sz, weight: mine ? 700 : 500, align: 'right', color: C.ink }); }); });
      text(ctx, '100 shares, 250 days, short sales allowed', 0, h - 3, { size: sz, color: C.ink });
    };
  });

  // 5. Names go in, and the window fills
  T.film('tickerwindow', 10, [[0, '']], function () {
    var WORDS = 'TCS.NS ITC.NS LT.NS HDFCBANK.NS', b = one(true), way = M.curve(b.f, b.mean, b.cov, 10), W = b.w.slice().sort(function (p, q) { return q - p; }).slice(0, 5), bell = range(15, function (i) { return Math.exp(-Math.pow((i - 7.5) / 3.3, 2)); }), DIR = S.directions.IN[0].slice(0, 14);
    return function (ctx, w, h, t) {
      var sz = tiny(w), n = Math.round(WORDS.length * part(t, 0.5, 3.2)), bh = sz * 2.1; T.box(ctx, 1, 1, w - 2, h - 2, 8, '#fff', C.ink, 1.8); T.box(ctx, 10, 10, w - 20, bh, 4, '#f6f7ff', '#8f91ab', 1.3); text(ctx, WORDS.slice(0, n) + (t < 3.6 && Math.floor(t * 2.5) % 2 ? '|' : ''), 18, 10 + bh * 0.66, { size: w < 330 ? 11 : sz, weight: 600, color: C.ink });
      var x0 = 10, y0 = bh + 20, gw = (w - 30) / 2, gh = (h - y0 - 20 - sz * 1.6) / 2; [['the weights', 3.8], ['the noise', 4.9], ['risk and return', 6], ['the futures', 7.1]].forEach(function (q, k) {
        var x = x0 + (k % 2) * (gw + 10), y = y0 + Math.floor(k / 2) * (gh + 8), a = span(t, q[1], q[1] + 0.5), d = span(t, q[1] + 0.3, q[1] + 1.5); fade(ctx, a, function () {
          T.box(ctx, x, y, gw, gh, 5, '#f1f3fe'); text(ctx, q[0], x + 8, y + sz + 3, { size: sz - 0.5, weight: 700, color: C.ink }); var L = x + 9, R = x + gw - 9, B = y + gh - 8, H = gh - sz - 20;
          if (k === 0) W.forEach(function (v, i) { var rh = H / 5; T.box(ctx, L, B - H + i * rh + 1, Math.max(2, (R - L) * v / W[0] * d), rh - 3, 2, C.blueMark); });
          if (k === 1) DIR.forEach(function (v, i) { var c = (R - L) / 14, s = Math.min(1, Math.sqrt(v) / 2), hh = H * s * d; ctx.fillStyle = i < 4 ? C.blueMark : LUCK; ctx.fillRect(L + c * i + 1, B - hh, c - 2, hh); });
          if (k === 2) { var X = function (v) { return L + (R - L) * (v - 0.08) / 0.15; }, Y = function (v) { return B - H * (v - 0.05) / 0.2; }; line(ctx, way.slice(0, Math.max(2, Math.ceil(way.length * d))).map(function (p) { return [X(p[0]), Y(p[1])]; }), C.blueMark, 2.6); if (d >= 1) K.dot(ctx, X(b.risk), Y(b.gain), 5, C.redMark, '#fff', 1.5); }
          if (k === 3) bell.forEach(function (v, i) { var c = (R - L) / 15; ctx.fillStyle = i < 3 ? C.redMark : C.blueMark; ctx.fillRect(L + c * i + 1, B - H * v * d, c - 2, H * v * d); });
        });
      });
      fade(ctx, span(t, 8.8, 9.4), function () { var y = h - 9; K.dot(ctx, 17, y - 4, 5, C.greenMark); text(ctx, 'the promise of risk is watched every month', 28, y, { size: w < 330 ? 11 : sz, weight: 600, color: C.ink }); });
    };
  });
})();
