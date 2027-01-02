/* cascade-live.js: the copula-GARCH project, to try out.
   Press one lender        the visitor chooses an evening, a lender and a fall, and 5,000 possible weeks say what happens to the others
   Look inside the copula  the scatter plot and the contour lines of two securities, on three scales, with the conditional quantile */
(function () {
  'use strict';
  var M = window.PNP_CASCADE, D = window.PNP_CASCADE_DATA, T = window.PNP_GAP_DRAW, root = document.querySelector('[data-live="cascade"]'); if (!M || !T || !root) return;
  var P = window.PNP, K = window.PNP_K, C = P.C, N = M.N, NAMES = D.names, one = function (q) { return root.querySelector(q); }, line = T.line, text = K.text, fade = T.fade, span = T.span, mix = T.mix, TAU = 2 * Math.PI;
  var num = function (v, d) { d = d === undefined ? 1 : d; return (v < 0 && Number(v.toFixed(d)) !== 0 ? '−' : '') + Math.abs(v).toFixed(d); }, pc = function (v, d) { return num(v, d) + '%'; };
  var SHORT = { 'Punjab National': 'Punjab', 'Reliance Capital': 'Reliance', 'Kotak Bank': 'Kotak', 'Axis Bank': 'Axis', 'ICICI Bank': 'ICICI' }, PALE = '#c9d1f8';

  // ---------- 1. press one lender ----------
  // The seed is one of a few whose 5,000 weeks come closest to the 60,000 weeks of the project
  var WEEKS = 5000, state = { k: 0, who: 13, real: false }, now = null, usual = [], clock = 9, running = false;
  var fall = P.slider('cc-fall', function (v) { return v + '%'; }, moved), nifty = P.slider('cc-nifty', function (v) { return (v > 0 ? '+' : '') + pc(v / 10); }, moved), pain = P.slider('cc-pain', function (v) { return P.fmt(v) + ' crore'; }, hold), told = one('#cc-told');
  var later = K.later(function () { count(WEEKS); }, 160);
  function others(k) { return NAMES.map(function (_, i) { return i; }).filter(function (i) { return i && i !== k; }); }
  // how far one falls in one of twenty cases, for each security and each day
  function worst(w) { var out = [], t, i, p; for (t = 0; t < 5; t++) { out.push([]); for (i = 0; i < N; i++) out[t].push(0); } for (i = 1; i < N; i++) { var g = new Float64Array(w.n).fill(1); for (t = 0; t < 5; t++) { for (p = 0; p < w.n; p++) g[p] *= 1 + w.r[(p * 5 + t) * N + i] / 100; var v = Float64Array.from(g); v.sort(); out[t][i] = 100 * (v[Math.floor(0.05 * w.n)] - 1); } } return out; }
  function count(weeks) {
    var e = M.evening(state.k), moves = {}, raw = e.raw; moves[state.who] = state.real ? raw.move : -fall(); if (told.checked) moves[0] = state.real ? raw.market : nifty() / 10;
    var w = M.press(e, moves, weeks, 44), book = others(state.who), key = state.k + '/' + state.who; now = M.sum(w, book); now.bad = worst(w); now.moves = moves;
    if (!usual[key]) usual[key] = M.sum(M.press(e, {}, WEEKS, 44), book).limit; now.usual = usual[key]; words(); ring.soon(); days.soon();
  }
  function moved() { state.real = false; count(1200); later(); }
  function choose(who) { state.who = who; state.real = false; count(WEEKS); start(); }
  function start() { clock = K.calm ? 9 : 0; if (!running && !K.calm) { running = true; var last = performance.now(); requestAnimationFrame(function tick(t) { clock += Math.min(0.06, (t - last) / 1000); last = t; ring.draw(); days.draw(); if (clock < 6.2) requestAnimationFrame(tick); else running = false; }); } else { ring.soon(); days.soon(); } }

  function words() {
    var raw = D.evenings[state.k], who = NAMES[state.who], real = one('.cc-real'), m = now.moves[state.who], T5 = now.limit[4], U5 = now.usual[4], can = state.k > 0;
    one('.cc-who').textContent = who; real.hidden = !can; if (can) real.textContent = 'What really happened, ' + NAMES[raw.who] + ' ' + pc(raw.move); real.setAttribute('aria-pressed', state.real ? 'true' : 'false'); one('.cc-if').hidden = !state.real;
    one('.cc-says').innerHTML = (told.checked ? 'If ' + who + ' falls by ' + pc(-m) + ' while the market moves by ' + pc(now.moves[0]) + ', ' : 'If ' + who + ' falls by ' + pc(-m) + ', ') + (now.typical[0] < -0.05 ? 'the other twelve typically lose <strong>' + pc(-now.typical[0]) + '</strong> with it on the same day. ' : 'the other twelve typically hardly move on that day. ') + 'In one week of twenty they lose more than <strong>' + pc(-T5) + '</strong>.' + (T5 / U5 > 1.04 ? ' This is ' + num(T5 / U5) + ' times the ordinary limit.' : '');
    var rows = [['The others on the first day, typical', pc(now.typical[0])], ['Limit for the first day', pc(now.limit[0])], ['Limit for five days', pc(T5)], ['Ordinary limit for five days', pc(U5)]]; if (state.real) rows.push(['What the others really did, first day', pc(raw.came[0]), 1], ['and after five days', pc(raw.came[4]), 1]);
    one('.cc-facts').innerHTML = rows.map(function (r) { return '<div' + (r[2] ? ' class="cc-was"' : '') + '><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join(''); hold();
  }
  function hold() {
    if (!now) return; var b = pain(), a = b / -now.limit[4] * 100, o = b / -now.usual[4] * 100, n = function (v) { return P.fmt(v >= 100 ? Math.round(v / 5) * 5 : Math.round(v)); }; if (!(now.limit[4] < -0.1)) { one('.cc-hold').textContent = ''; return; }
    one('.cc-hold').innerHTML = 'Then I can hold <strong>' + n(a) + ' crore</strong> of the other twelve after this fall.' + (o > a * 1.04 ? ' The ordinary limit would allow ' + n(o) + ' crore, and a bad week would cost ' + num(-now.limit[4] * o / 100, o * -now.limit[4] > 2000 ? 0 : 1) + ' crore instead of ' + P.fmt(b) + '.' : ''); }

  // the circle: a disc for the typical fall, and a pale one that grows with the days for the bad case
  var spots = [], ring = K.board(one('.cc-ring'), function (ctx, W, H) {
    if (!now) return; var slim = W < 520, sz = slim ? 11.5 : 14, top = slim ? 24 : Math.min(46, H * 0.07), cx = W / 2, cy = H / 2, rx = Math.min(W / 2 - (slim ? 38 : 84), H * 0.98), ry = H / 2 - top - 2.6 * sz, unit = slim ? 3.5 : Math.min(6.6, H * 0.0101), R = function (v) { return Math.min(top, unit * Math.sqrt(Math.max(0, -v))); }, t = clock, hit = span(t, 0.05, 0.6), day = K.clamp((t - 1.5) / 0.85, 0, 4), d0 = Math.floor(day), d1 = Math.min(4, d0 + 1), raw = D.evenings[state.k], pos = [];
    for (var i = 1; i < N; i++) { var a = -Math.PI / 2 + TAU * (i - 1) / (N - 1); pos[i] = [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; } spots = pos; var me = pos[state.who];
    for (i = 1; i < N; i++) if (i !== state.who) { var f = span(t, 0.5, 1.3), q = pos[i], v = Math.max(0, -now.typical[0] ? -now.each[0][i] : 0); line(ctx, [me, [mix(me[0], q[0], f), mix(me[1], q[1], f)]], 'rgba(100,116,229,' + (0.12 + Math.min(0.5, v / 26)).toFixed(3) + ')', 1 + Math.min(7, v * 0.42)); }
    for (i = 1; i < N; i++) { var p = pos[i], on = i === state.who, grow = span(t, 0.9, 1.5), typ = now.each[0][i], bad = mix(now.bad[d0][i], now.bad[d1][i], day - d0); if (!on) { K.dot(ctx, p[0], p[1], R(bad * grow), PALE); K.dot(ctx, p[0], p[1], Math.max(4, R(typ * grow)), C.blueMark, '#fff', 1.5); } }
    for (i = 1; i < N; i++) { p = pos[i]; on = i === state.who; typ = on ? now.moves[i] : now.each[0][i]; var name = slim ? SHORT[NAMES[i]] || NAMES[i] : NAMES[i], deep = on ? 0 : span(t, 0.9, 1.5), low = on ? R(typ) : R(now.bad[4][i]), up = p[1] < cy - ry * 0.35, y = up ? p[1] - Math.max(low, 11) - 6 - sz * 1.2 : p[1] + Math.max(low, 11) + sz + 3; if (on) { K.dot(ctx, p[0], p[1], Math.max(9, R(typ) * hit), C.redMark, '#fff', 2); } ctx.save(); ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.font = K.font(sz, 640); ctx.textAlign = 'center'; ctx.strokeText(name, p[0], y); ctx.restore(); text(ctx, name, p[0], y, { size: sz, weight: on ? 760 : 560, align: 'center', color: on ? C.redInk : C.ink }); var say = on ? pc(typ, state.real ? 0 : 0) : state.real ? 'really ' + pc(raw.each[i - 1], 0) : pc(typ, 0); fade(ctx, on ? hit : deep, function () { ctx.save(); ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.font = K.font(sz, 700); ctx.textAlign = 'center'; ctx.strokeText(say, p[0], y + sz * 1.18); ctx.restore(); text(ctx, say, p[0], y + sz * 1.18, { size: sz, weight: 700, align: 'center', color: on ? C.redInk : state.real ? C.ink : C.blueInk }); }); }
    var label = t < 1.5 ? 'Day 1' : 'Day ' + (Math.round(day) + 1); [[label, cy - 2, sz * 1.5, 700, C.ink], [told.checked ? 'NIFTY 50 ' + pc(now.moves[0]) : 'Press another lender', cy + sz * 1.5, sz, 450, C.ink2]].forEach(function (q) { ctx.save(); ctx.font = K.font(q[2], q[3]); ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.strokeText(q[0], cx, q[1]); ctx.restore(); text(ctx, q[0], cx, q[1], { size: q[2], weight: q[3], align: 'center', color: q[4] }); });
  });
  ring.canvas.addEventListener('click', function (ev) { var p = K.at(ring.canvas, ev), best = 0, near = 1e9; for (var i = 1; i < N; i++) { var d = Math.hypot(p[0] - spots[i][0], p[1] - spots[i][1]); if (d < near) { near = d; best = i; } } if (near < 74) choose(best); });

  var days = K.board(one('.cc-days'), function (ctx, W, H) {
    if (!now) return; var slim = W < 480, sz = slim ? 12 : 13.5, L = 44, Rr = W - (slim ? 54 : 66), raw = D.evenings[state.k], low = Math.min(now.limit[4], now.limit[0], now.usual[4], state.real ? Math.min.apply(null, raw.came) : 0) * 1.08, high = Math.max(0.5, now.typical[4], now.typical[0]) * 1.1, top = 14, foot = H - 26, X = function (d) { return L + (Rr - L) * d / 5; }, Y = function (v) { return top + (foot - top) * (high - v) / (high - low); }, far = K.clamp((clock - 0.6) / 0.85, 0, 5);
    P.ticks(low, high, 4).forEach(function (v) { line(ctx, [[L, Y(v)], [Rr, Y(v)]], v === 0 ? 'rgba(36,36,74,.5)' : T.THIN, 1); text(ctx, num(v, 0) + '%', L - 7, Y(v) + 4, { size: sz - 1, align: 'right' }); }); for (var d = 0; d <= 5; d++) text(ctx, d ? (slim ? d : 'day ' + d) : 'evening', X(d), H - 6, { size: sz - 1, align: d ? 'center' : 'left' });
    var way = function (v) { var pts = [[X(0), Y(0)]]; for (var i = 1; i <= 5; i++) { if (far >= i) pts.push([X(i), Y(v[i - 1])]); else { if (far > i - 1) { var a = i > 1 ? v[i - 2] : 0; pts.push([X(far), Y(mix(a, v[i - 1], far - i + 1))]); } break; } } return pts; }, end = [];
    [[now.usual, C.ink2, 2, [6, 5]], [now.limit, C.redMark, 3.2], [now.typical, C.blueMark, 3.2]].forEach(function (s) { line(ctx, way(s[0]), s[1], s[2], s[3]); if (far >= 5) end.push([Y(s[0][4]), pc(s[0][4]), s[1]]); });
    if (state.real) raw.came.forEach(function (v, i) { if (far >= i + 1) K.dot(ctx, X(i + 1), Y(v), 5.5, C.ink, '#fff', 1.5); }); if (state.real && far >= 5) end.push([Y(raw.came[4]), pc(raw.came[4]), C.ink]);
    end.sort(function (a, b) { return a[0] - b[0]; }); end.forEach(function (e, i) { if (i && e[0] < end[i - 1][0] + sz * 1.15) e[0] = end[i - 1][0] + sz * 1.15; }); end.forEach(function (e) { text(ctx, e[1], Rr + 9, e[0] + 4, { size: sz, weight: 700, color: e[2] === C.redMark ? C.redInk : e[2] === C.blueMark ? C.blueInk : e[2] }); });
  });

  P.segmented(one('.cc-when'), function (v) { state.k = +v; var r = D.evenings[state.k]; state.who = r.who; if (state.k) really(); else { state.real = false; told.checked = false; market(); set('#cc-fall', 10); count(WEEKS); start(); } });
  function set(q, v) { var n = one(q); n.value = v; one('output[for="' + n.id + '"]').textContent = n.id === 'cc-fall' ? n.value + '%' : (v > 0 ? '+' : '') + pc(v / 10); }
  function market() { one('.cc-market').hidden = !told.checked; }
  function really() { var r = D.evenings[state.k]; state.who = r.who; set('#cc-fall', Math.round(-r.move)); set('#cc-nifty', Math.round(10 * r.market)); state.real = true; count(WEEKS); start(); }
  one('.cc-real').addEventListener('click', really);
  told.addEventListener('change', function () { market(); count(WEEKS); });

  // ---------- 2. inside the copula ----------
  var A = 1, B = 3, shape = { family: 'student', scale: 'normal' }, pairs = null, field = null, seeds = (function () { var u = M.dice(12), out = []; for (var i = 0; i < 1100; i++) out.push([0.0005 + 0.999 * u(), 0.0005 + 0.999 * u()]); return out; })(), law = M.evening(0).laws, plain = D.evenings[0];
  var clampU = function (u) { return K.clamp(u, 1e-6, 1 - 1e-6); }, gain = function (i, u) { return 100 * Math.expm1((plain.mean[i] + plain.scale[i] * law[i].ppf(u)) / 100); }, back = function (i, r) { return law[i].cdf((100 * Math.log1p(r / 100) - plain.mean[i]) / plain.scale[i]); };
  var SCALES = {
    rank: { lo: 0, hi: 1, to: function (i, u) { return u; }, from: function (i, x) { return clampU(x); }, ticks: [0, 0.25, 0.5, 0.75, 1], say: function (v) { return num(100 * v, 0); }, name: 'rank, in percent', words: 'Every day is replaced by its rank, from the worst (0) to the best (100). Both distributions are flat now, and what is left is the <strong>copula</strong>.' },
    normal: { lo: -3.3, hi: 3.3, to: function (i, u) { return K.clamp(M.ppf(u), -3.3, 3.3); }, from: function (i, x) { return clampU(M.cdf(x)); }, ticks: [-3, -2, -1, 0, 1, 2, 3], say: function (v) { return num(v, 0); }, name: 'normal score', words: 'The same copula, drawn as if both securities were normal. This is the usual contour plot, since here the corners can be seen best. Where the lines reach into the lower left corner, both crash together.' },
    'return': { lo: -9, hi: 9, to: function (i, u) { return K.clamp(gain(i, u), -9, 9); }, from: function (i, x) { return clampU(back(i, x)); }, ticks: [-8, -4, 0, 4, 8], say: function (v) { return num(v, 0) + '%'; }, name: 'return of a day', words: 'The quantile functions turn the ranks back into returns in percent. This is what one sees in the market, and the copula inside is still the same.' }
  };
  var tau = P.slider('cc-tau', function (v) { return num(v / 100, 2); }, redo), nu = P.slider('cc-nu', function (v) { return v; }, redo), at = P.slider('cc-at', function (v) { var u = place(v); return u < 0.4 ? 'one of its worst ' + few(u) + ' in 100 days' : u > 0.6 ? 'one of its best ' + few(1 - u) + ' in 100 days' : 'an ordinary day'; }, function () { told2(); cloud.soon(); });
  function few(u) { var v = 100 * u; return v < 1 ? num(v, 1) : num(v, 0); } function place(v) { return M.cdf(-3.1 + 6.2 * v / 100); }
  function redo() { pairs = null; field = null; told2(); cloud.soon(); }
  function ready() {
    var S = SCALES[shape.scale]; if (!pairs) { var f = M.pair(shape.family, tau() / 100, nu()); pairs = { f: f, dots: seeds.map(function (s) { return [s[0], K.clamp(f.inverse(s[1], s[0]), 1e-6, 1 - 1e-6)]; }), both: f.both(0.05, 300) }; field = null; }
    if (!field) { // the density on a grid, and the levels that hold 25, 50, 75, 90 and 97 of 100 days
      var n = 76, g = [], U = [], V = [], i, j, step = (S.hi - S.lo) / n, du = [], dv = []; for (i = 0; i < n; i++) { var x = S.lo + (i + 0.5) * step; g.push(x); U.push(S.from(A, x)); V.push(S.from(B, x)); du.push(Math.max(0, S.from(A, x + step / 2) - S.from(A, x - step / 2)) / step); dv.push(Math.max(0, S.from(B, x + step / 2) - S.from(B, x - step / 2)) / step); }
      var z = new Float64Array(n * n), all = 0; for (j = 0; j < n; j++) for (i = 0; i < n; i++) { var c = pairs.f.density(U[i], V[j]) * du[i] * dv[j]; z[j * n + i] = isFinite(c) ? c : 0; all += z[j * n + i]; } var order = Float64Array.from(z).sort(), sum = 0, want = [0.25, 0.5, 0.75, 0.9, 0.97], levels = []; for (i = order.length - 1; i >= 0 && levels.length < want.length; i--) { sum += order[i]; while (levels.length < want.length && sum >= want[levels.length] * all) levels.push(order[i]); } field = { n: n, g: g, z: z, levels: levels };
    }
    return S;
  }
  function told2() {
    ready(); var u = place(at()), f = pairs.f, q5 = f.inverse(0.05, u), q50 = f.inverse(0.5, u), name = [NAMES[A], NAMES[B]], a = gain(A, u), lim = gain(B, q5), ord = gain(B, 0.05);
    one('.cc-given').innerHTML = name[0] + (a < 0 ? ' falls by ' + pc(-a) : ' rises by ' + pc(a)) + '. Then ' + name[1] + ' typically ' + (gain(B, q50) < 0 ? 'falls by ' + pc(-gain(B, q50)) : 'rises by ' + pc(gain(B, q50))) + ', and its limit moves to <strong>' + pc(lim) + '</strong>. If one doesn’t ask ' + name[0] + ', the limit is ' + pc(ord) + '.';
    var c = pairs.f.par, df = nu(), tail = shape.family === 'student' ? 2 * M.tcdf(-Math.sqrt((df + 1) * (1 - c) / (1 + c)), df + 1) : shape.family === 'clayton' ? Math.pow(2, -1 / c) : 0;
    one('.cc-corner').innerHTML = [['When State Bank has one of its worst 5 in 100 days, the other one has one too', num(100 * pairs.both, 0) + ' of 100'], ['The same at the very edge (tail dependence)', num(100 * tail, 0) + ' of 100'], ['If the two had nothing to do with each other', '5 and 0']].map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join('');
    one('.cc-scale-says').innerHTML = SCALES[shape.scale].words; one('.cc-free').hidden = shape.family !== 'student';
  }
  var box = { x: 0, s: 1 }, BANDS = ['#f1f3ff', '#dfe5ff', '#c8d1fc', '#aab7f6', '#8b9bef'];
  var cloud = K.board(one('.cc-cloud'), function (ctx, W, H) {
    var S = ready(), slim = W < 520, sz = slim ? 12 : 13.5, edge = slim ? 40 : 62, L = slim ? 42 : 62, foot = 46, w = Math.min(W - L - edge - 8, (H - foot - edge - 6) * 1.18), h = H - foot - edge - 6, x0 = L, y0 = edge + 4, X = function (v) { return x0 + (v - S.lo) / (S.hi - S.lo) * w; }, Y = function (v) { return y0 + h - (v - S.lo) / (S.hi - S.lo) * h; }, F = field, n = F.n, i, j; box = { x: x0, w: w };
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip(); ctx.fillStyle = '#fbfbff'; ctx.fillRect(x0, y0, w, h);
    // shades first, then the lines between them (marching squares)
    var cw = w / n + 0.7, ch = h / n + 0.7; for (j = 0; j < n; j++) for (i = 0; i < n; i++) { var v = F.z[j * n + i], k = 0; while (k < 5 && v < F.levels[k]) k++; if (k < 5) { ctx.fillStyle = BANDS[4 - k]; ctx.fillRect(x0 + i * w / n, y0 + h - (j + 1) * h / n, cw, ch); } }
    ctx.strokeStyle = C.blueInk; ctx.lineWidth = 1.2; F.levels.forEach(function (lv, k) { ctx.globalAlpha = 0.5 + 0.1 * (4 - k); ctx.beginPath(); for (j = 0; j < n - 1; j++) for (i = 0; i < n - 1; i++) { var a = F.z[j * n + i], b = F.z[j * n + i + 1], c = F.z[(j + 1) * n + i + 1], d = F.z[(j + 1) * n + i], pts = [], cut = function (p, q, xa, ya, xb, yb) { if ((p < lv) !== (q < lv)) { var t = (lv - p) / (q - p); pts.push([X(xa + (xb - xa) * t), Y(ya + (yb - ya) * t)]); } }, l = F.g[i], r = F.g[i + 1], o = F.g[j], u = F.g[j + 1]; cut(a, b, l, o, r, o); cut(b, c, r, o, r, u); cut(c, d, r, u, l, u); cut(d, a, l, u, l, o); for (var m = 0; m + 1 < pts.length; m += 2) { ctx.moveTo(pts[m][0], pts[m][1]); ctx.lineTo(pts[m + 1][0], pts[m + 1][1]); } } ctx.stroke(); }); ctx.globalAlpha = 1;
    pairs.dots.forEach(function (p) { var bad = p[0] < 0.05 && p[1] < 0.05; K.dot(ctx, X(S.to(A, p[0])), Y(S.to(B, p[1])), bad ? (slim ? 2.8 : 3.4) : (slim ? 1.5 : 1.9), bad ? C.redMark : 'rgba(65,78,187,.55)', bad ? '#fff' : null, 0.8); });
    // what the second one does for every day of the first one
    var q = function (p) { var pts = []; for (var i = 0; i <= 70; i++) { var u = clampU(S.from(A, S.lo + (S.hi - S.lo) * (i + 0.02) / 70.04)); var yy = S.to(B, clampU(pairs.f.inverse(p, u))); if (yy > S.lo + 1e-6 && yy < S.hi - 1e-6) pts.push([X(S.to(A, u)), Y(yy)]); } return pts; }; line(ctx, q(0.5), C.ink, 2, [7, 6]); line(ctx, q(0.05), C.redMark, 3);
    var ua = place(at()), xa = X(S.to(A, ua)); line(ctx, [[xa, y0], [xa, y0 + h]], C.ink, 1.6); var slice = [], most = 0; for (j = 0; j < n; j++) { v = pairs.f.density(ua, S.from(B, F.g[j])) * (S.from(B, F.g[j] + 0.01 * (S.hi - S.lo) / n) - S.from(B, F.g[j] - 0.01 * (S.hi - S.lo) / n)); v = isFinite(v) ? v : 0; slice.push(v); most = Math.max(most, v); } var wide = Math.min(w * 0.2, x0 + w - xa < w * 0.2 ? w * 0.2 : w * 0.2), side = xa + wide > x0 + w - 4 ? -1 : 1; ctx.beginPath(); ctx.moveTo(xa, Y(F.g[0])); slice.forEach(function (v, j) { ctx.lineTo(xa + side * wide * v / most, Y(F.g[j])); }); ctx.lineTo(xa, Y(F.g[n - 1])); ctx.closePath(); ctx.fillStyle = 'rgba(255,213,126,.72)'; ctx.fill(); ctx.strokeStyle = '#b98311'; ctx.lineWidth = 1.6; ctx.stroke();
    K.dot(ctx, xa, Y(S.to(B, clampU(pairs.f.inverse(0.05, ua)))), 6, C.redMark, '#fff', 2); ctx.restore(); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; ctx.strokeRect(x0, y0, w, h);
    // each one alone, at the edge
    var hist = function (k) { var b = 30, c = new Array(b).fill(0); pairs.dots.forEach(function (p) { c[Math.min(b - 1, Math.floor((S.to(k ? B : A, p[k]) - S.lo) / (S.hi - S.lo) * b))]++; }); return c; }; [0, 1].forEach(function (k) { var c = hist(k), m = Math.max.apply(null, c), b = c.length; ctx.fillStyle = '#b9c1f3'; c.forEach(function (v, i) { var t = v / Math.max(m, 60) * (edge - 10); if (k) ctx.fillRect(x0 + w + 5, y0 + h - (i + 1) * h / b + 0.7, t, h / b - 1.4); else ctx.fillRect(x0 + i * w / b + 0.7, y0 - 5 - t, w / b - 1.4, t); }); });
    S.ticks.forEach(function (v) { text(ctx, S.say(v), X(v), y0 + h + sz + 6, { size: sz - 1, align: 'center' }); text(ctx, S.say(v), x0 - 7, Y(v) + 4, { size: sz - 1, align: 'right' }); }); text(ctx, NAMES[A] + ', ' + S.name, x0 + w / 2, H - 7, { size: sz, weight: 640, align: 'center', color: C.ink }); text(ctx, NAMES[B], x0 + 8, y0 + sz + 6, { size: sz, weight: 640, color: C.ink });
  });
  (function () { var cv = cloud.canvas, on = false, go = function (ev) { var S = SCALES[shape.scale], x = K.at(cv, ev)[0], v = S.lo + (x - box.x) / box.w * (S.hi - S.lo), u = S.from(A, K.clamp(v, S.lo + 1e-3, S.hi - 1e-3)), n = one('#cc-at'); n.value = Math.round(100 * (M.ppf(u) + 3.1) / 6.2); n.dispatchEvent(new Event('input')); }; cv.addEventListener('pointerdown', function (e) { on = true; cv.setPointerCapture(e.pointerId); go(e); }); cv.addEventListener('pointermove', function (e) { if (on) go(e); }); ['pointerup', 'pointercancel'].forEach(function (k) { cv.addEventListener(k, function () { on = false; }); }); })();
  P.segmented(one('.cc-family'), function (v) { shape.family = v; redo(); }); P.segmented(one('.cc-scale'), function (v) { shape.scale = v; field = null; told2(); cloud.soon(); });

  P.segmented(one('.kind'), function (v) { one('.for-press').hidden = v !== 'press'; one('.for-copula').hidden = v !== 'copula'; if (v === 'copula') { told2(); cloud.size(); cloud.draw(); } else { ring.size(); days.size(); } });
  market(); var begun = false, begin = function () { if (!begun) { begun = true; count(WEEKS); start(); } }; if (window.IntersectionObserver) new IntersectionObserver(function (e) { if (e[e.length - 1].isIntersecting) begin(); }, { rootMargin: '200px' }).observe(root); else begin();
})();
