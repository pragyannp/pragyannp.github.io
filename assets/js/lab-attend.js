/* lab-attend.js: attention, trained here in the browser, learns which earlier purchase matters for the next one.
   World:  20 kinds of purchase. Four are events (a new flat, a newborn, a flight, a puppy), each followed over time by
           its own three things. In between come coffee, groceries, bus tickets and lunches.
           Next step: 55% everyday, 7% a new event, 38% one of the things the latest event still lacks.
   Model:  x_i = E[token] + R[distance from now], d = 12. Two heads of 6:
           a_i = softmax(q'k_i / (sqrt(6) t)), c = sum a_i v_i, with q = Wq x_last + b, k = Wk x, v = Wv x.
           P(next) = softmax(U [c1, c2] + S[last] + b0). Log loss, Adam, 32 new histories at a time,
           96,000 in all. t = 1 while training.
   Others: everyone the same, only the last purchase (counts), and the same network that may not choose where to look. */
(function () {
  'use strict';
  var P = window.PNP;
  var WORDS = ['Coffee', 'Groceries', 'Bus ticket', 'Lunch out', 'New flat', 'Paint', 'Sofa', 'Lamp', 'Newborn', 'Cot', 'Pram', 'Nappies', 'Flight', 'Hotel', 'Sun cream', 'Guidebook', 'Puppy', 'Dog food', 'Lead', 'Vet visit'];
  var V = WORDS.length, LONG = 9, D = 12, HD = 6, EVENTS = [4, 8, 12, 16], isEvent = function (t) { return t >= 4 && t % 4 === 0; };

  /* The true chances of the next purchase after a history */
  function truth(h, out) {
    out = out || new Float64Array(V); out.fill(0); var e = -1, i, k, left = []; for (i = h.length - 1; i >= 0; i--) if (isEvent(h[i])) { e = h[i]; break; }
    if (e >= 0) for (k = 1; k < 4; k++) if (h.indexOf(e + k, i) < 0) left.push(e + k); var day = 0.55, event = 0.07; if (!left.length) { if (e < 0) event = 0.25; day = 1 - event; }
    for (k = 0; k < 4; k++) { out[k] = day / 4; out[EVENTS[k]] += event / 4; } left.forEach(function (t) { out[t] += 0.38 / left.length; }); return out;
  }
  function draw(p, u) { var r = u(), s = 0; for (var i = 0; i < V - 1; i++) { s += p[i]; if (r < s) return i; } return V - 1; }
  function world(n, u) { var out = [], p = new Float64Array(V); if (typeof u === 'number') u = P.rng(u); for (var i = 0; i < n; i++) { var long = 3 + Math.floor(7 * u()), h = []; while (h.length < long) h.push(draw(truth(h, p), u)); out.push({ h: h, next: draw(truth(h, p), u) }); } return out; }

  var oE = 0, oR = V * D, oQ = oR + LONG * D, oQb = oQ + 2 * HD * D, oK = oQb + 2 * HD, oV = oK + 2 * HD * D, oU = oV + 2 * HD * D, oS = oU + V * 2 * HD, oB = oS + V * V, SIZE = oB + V;
  function Model(seed, blind) {
    var u = P.rng(seed), w = new Float64Array(SIZE), me = { w: w, steps: 0 }, M1 = new Float64Array(SIZE), M2 = new Float64Array(SIZE), g = new Float64Array(SIZE), i;
    for (i = 0; i < oU; i++) w[i] = (i < oQ ? 0.4 : 1 / Math.sqrt(D)) * u.normal(); for (i = oU; i < oS; i++) w[i] = 0.1 * u.normal();
    var X = new Float64Array(LONG * D), Q = new Float64Array(2 * HD), Ky = new Float64Array(LONG * 2 * HD), Va = new Float64Array(LONG * 2 * HD), A = new Float64Array(2 * LONG), Cx = new Float64Array(2 * HD), p = new Float64Array(V), dC = new Float64Array(2 * HD), dX = new Float64Array(LONG * D), dQ = new Float64Array(2 * HD);
    me.look = A; me.p = p;
    me.run = function (h, W, heat) {
      W = W || w; heat = heat || 1; var n = h.length, i, k, d, s, H, last = n - 1; for (i = 0; i < n; i++) for (d = 0; d < D; d++) X[i * D + d] = W[oE + h[i] * D + d] + W[oR + (last - i) * D + d];
      for (k = 0; k < 2 * HD; k++) { s = W[oQb + k]; for (d = 0; d < D; d++) s += W[oQ + k * D + d] * X[last * D + d]; Q[k] = s; for (i = 0; i < n; i++) { var a = 0, b = 0; for (d = 0; d < D; d++) { a += W[oK + k * D + d] * X[i * D + d]; b += W[oV + k * D + d] * X[i * D + d]; } Ky[i * 2 * HD + k] = a; Va[i * 2 * HD + k] = b; } }
      for (H = 0; H < 2; H++) { var top = -1e9; for (i = 0; i < n; i++) { s = 0; for (k = H * HD; k < (H + 1) * HD; k++) s += Q[k] * Ky[i * 2 * HD + k]; s = blind ? 0 : s / Math.sqrt(HD) / heat; A[H * LONG + i] = s; if (s > top) top = s; } s = 0; for (i = 0; i < n; i++) s += A[H * LONG + i] = Math.exp(A[H * LONG + i] - top); for (i = 0; i < n; i++) A[H * LONG + i] /= s; for (k = H * HD; k < (H + 1) * HD; k++) { s = 0; for (i = 0; i < n; i++) s += A[H * LONG + i] * Va[i * 2 * HD + k]; Cx[k] = s; } }
      var most = -1e9; for (i = 0; i < V; i++) { s = W[oB + i] + W[oS + h[last] * V + i]; for (k = 0; k < 2 * HD; k++) s += W[oU + i * 2 * HD + k] * Cx[k]; p[i] = s; if (s > most) most = s; } s = 0; for (i = 0; i < V; i++) s += p[i] = Math.exp(p[i] - most); for (i = 0; i < V; i++) p[i] /= s; return p;
    };
    me.one = function (h, next, G) {
      me.run(h); var n = h.length, last = n - 1, i, k, d, H, e; dC.fill(0); dX.fill(0); dQ.fill(0);
      for (i = 0; i < V; i++) { e = p[i] - (i === next ? 1 : 0); G[oB + i] += e; G[oS + h[last] * V + i] += e; for (k = 0; k < 2 * HD; k++) { G[oU + i * 2 * HD + k] += e * Cx[k]; dC[k] += e * w[oU + i * 2 * HD + k]; } }
      for (H = 0; H < 2; H++) {
        var mean = 0, pull = []; for (i = 0; i < n; i++) { e = 0; for (k = H * HD; k < (H + 1) * HD; k++) e += dC[k] * Va[i * 2 * HD + k]; pull.push(e); mean += A[H * LONG + i] * e; }
        for (i = 0; i < n; i++) { var a = A[H * LONG + i], s = blind ? 0 : a * (pull[i] - mean) / Math.sqrt(HD); for (k = H * HD; k < (H + 1) * HD; k++) { var gv = dC[k] * a, gk = s * Q[k]; dQ[k] += s * Ky[i * 2 * HD + k]; for (d = 0; d < D; d++) { var x = X[i * D + d]; G[oV + k * D + d] += gv * x; G[oK + k * D + d] += gk * x; dX[i * D + d] += gv * w[oV + k * D + d] + gk * w[oK + k * D + d]; } } }
      }
      for (k = 0; k < 2 * HD; k++) { G[oQb + k] += dQ[k]; for (d = 0; d < D; d++) { G[oQ + k * D + d] += dQ[k] * X[last * D + d]; dX[last * D + d] += dQ[k] * w[oQ + k * D + d]; } }
      for (i = 0; i < n; i++) for (d = 0; d < D; d++) { G[oE + h[i] * D + d] += dX[i * D + d]; G[oR + (last - i) * D + d] += dX[i * D + d]; } return -Math.log(Math.max(1e-12, p[next]));
    };
    me.batch = function (data, from, to) {
      g.fill(0); var loss = 0, i, n = to - from; for (i = from; i < to; i++) loss += me.one(data[i].h, data[i].next, g); me.steps++; var c1 = 1 - Math.pow(0.9, me.steps), c2 = 1 - Math.pow(0.999, me.steps), rate = 0.02 * Math.min(1, 600 / me.steps);
      for (i = 0; i < SIZE; i++) { var x = g[i] / n + 1e-5 * w[i]; M1[i] = 0.9 * M1[i] + 0.1 * x; M2[i] = 0.999 * M2[i] + 0.001 * x * x; w[i] -= rate * (M1[i] / c1) / (Math.sqrt(M2[i] / c2) + 1e-8); } return loss / n;
    };
    me.test = function (data, W, heat) { var s = 0; data.forEach(function (q) { s -= Math.log(Math.max(1e-12, me.run(q.h, W, heat)[q.next])); }); return s / data.length; };
    return me;
  }
  function simple(train, test) { var one = new Float64Array(V).fill(0.5), two = new Float64Array(V * V).fill(0.2), s1 = 0, s2 = 0, s3 = 0, sum = function (a, f, n) { var s = 0; for (var i = f; i < f + n; i++) s += a[i]; return s; }; train.forEach(function (q) { one[q.next]++; two[q.h[q.h.length - 1] * V + q.next]++; for (var i = 1; i < q.h.length; i++) two[q.h[i - 1] * V + q.h[i]]++; }); var n1 = sum(one, 0, V); test.forEach(function (q) { var l = q.h[q.h.length - 1]; s1 -= Math.log(one[q.next] / n1); s2 -= Math.log(two[l * V + q.next] / sum(two, l * V, V)); s3 -= Math.log(truth(q.h)[q.next]); }); return { same: s1 / test.length, last: s2 / test.length, best: s3 / test.length, two: two }; }
  window.PNP_ATTEND = { WORDS: WORDS, V: V, LONG: LONG, SIZE: SIZE, truth: truth, world: world, Model: Model, simple: simple };

  // ---------- the figure ----------
  var root = document.querySelector('[data-live="attend"]'); if (!root) return;
  var K = window.PNP_K, C = P.C, $ = function (i) { return document.getElementById(i); }, ROUNDS = 40, train = world(12000, 31), fresh = world(1000, 77), base = simple(train, fresh), M = Model(5), B = Model(5, true), keep = [Float64Array.from(M.w)], loss = [M.test(fresh)], plain = [B.test(fresh)], age = K.calm ? ROUNDS : 0, pick = 8, t = 0, shown = null, HEAD = [C.redMark, C.blueMark];
  var history = [1, 4, 0, 5, 2, 0, 1, 3, 0];
  var PRESETS = { flat: [1, 4, 0, 5, 2, 0, 1, 3, 0], baby: [8, 1, 9, 0, 11, 0, 2, 1, 1], both: [4, 5, 1, 0, 12, 1, 14, 0, 2], none: [0, 1, 2, 0, 3, 1, 0, 2, 1] };
  var rounds = P.slider('at-t', function (v) { return v >= ROUNDS ? 'all ' + ROUNDS + ' rounds' : v + (v === 1 ? ' round' : ' rounds'); }, function () { play.set(false); age = Math.min(keep.length - 1, rounds()); show(); }), HEAT = [0.25, 0.5, 0.75, 1, 1.5, 2.5, 5, 12], heat = P.slider('at-h', function (v) { return v === 3 ? 'as it learned' : v < 3 ? 'cheaper' : v > 6 ? 'very costly' : 'costlier'; }, function () { show(); });
  root.querySelectorAll('.people button').forEach(function (b) { b.addEventListener('click', function () { history = (PRESETS[b.dataset.value] || (function () { var u = P.rng(Date.now()), h = [], p; while (h.length < LONG) { p = truth(h); h.push(draw(p, u)); } return h; })()).slice(); show(); }); });
  $('at-row').innerHTML = history.map(function (_, i) { return '<button type="button" data-i="' + i + '"></button>'; }).join('') + '<b>?</b>';
  $('at-row').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; pick = +b.dataset.i; show(); });
  $('at-words').innerHTML = [0, 4, 8, 12, 16].map(function (f) { return '<div>' + [0, 1, 2, 3].map(function (k) { return '<button type="button" data-w="' + (f + k) + '"' + (f && !k ? ' class="event"' : '') + '>' + WORDS[f + k] + '</button>'; }).join('') + '</div>'; }).join('');
  $('at-words').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; history[pick] = +b.dataset.w; show(); });

  // 40 rounds of 75 batches, a few milliseconds at a time. The network without attention learns from the same histories
  var stream = P.rng(31), batch = 0; (function slice() {
    var end = performance.now() + 15; while (keep.length <= ROUNDS && performance.now() < end) { var some = world(32, stream); M.batch(some, 0, 32); B.batch(some, 0, 32); if (++batch % 75 === 0) { keep.push(Float64Array.from(M.w)); loss.push(M.test(fresh)); plain.push(B.test(fresh)); } }
    if (K.calm) age = keep.length - 1; if (keep.length <= ROUNDS) { setTimeout(slice, 4); return; } show();
  })();
  var weights = function () { return keep[Math.min(keep.length - 1, Math.round(age))]; };

  var arcs = K.board($('at-arcs'), function (ctx, W, H) { // what the question mark looks at: one head above the row, one below
    if (!shown) return; var n = LONG + 1, cw = W / n, x = function (i) { return cw * (i + 0.5); }, mid = H / 2, half = W < 700 ? 60 : 42; [0, 1].forEach(function (h) { var up = h === 0 ? -1 : 1, y0 = mid + up * half; for (var i = 0; i < LONG; i++) { var a = shown[h][i]; if (a < 0.004) continue; var x0 = x(LONG), x1 = x(i), tall = Math.min(mid - half - 16, 18 + (x0 - x1) * 0.22); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.bezierCurveTo(x0, y0 + up * tall * 1.3, x1, y0 + up * tall * 1.3, x1, y0); ctx.lineWidth = 1 + 13 * a; ctx.strokeStyle = h === 0 ? 'rgba(224,106,80,' + (0.25 + 0.65 * a) + ')' : 'rgba(100,116,229,' + (0.25 + 0.65 * a) + ')'; ctx.stroke(); if (a > 0.08 && !K.calm) { var q = (t * 0.45 + h * 0.5) % 1, s = 1 - q, px = s * s * s * x1 + 3 * s * s * q * x1 + 3 * s * q * q * x0 + q * q * q * x0, py = y0 + up * tall * 1.3 * 3 * s * q; K.dot(ctx, px, py, 3 + 3 * a, C.ink); } if (a > 0.07) K.text(ctx, Math.round(100 * a) + '%', x1 + (x1 > 38 ? -1 : 1) * (6 + 7 * a), y0 + up * 14 + (up > 0 ? 4 : 0), { align: x1 > 38 ? 'right' : 'left', size: 12.5, weight: 680, color: h === 0 ? C.redInk : C.blueInk }); } });
  });
  function grids() { // the same question asked after every step: rows look back along columns
    var W = weights(), T = HEAT[heat()], A = [[], []]; for (var r = 1; r <= LONG; r++) { M.run(history.slice(0, r), W, T); for (var h = 0; h < 2; h++) A[h].push(Array.from(M.look.slice(h * LONG, h * LONG + r))); } return A;
  }
  var tiles = K.board($('at-grid'), function (ctx, W, H) {
    if (!shown) return; var A = shown.all, side = W < 520, name = side ? 70 : 78, g = side ? 14 : 26, c = Math.min((W - name - g) / 2 / LONG, (H - 34) / LONG), h, r, i; for (h = 0; h < 2; h++) { var x0 = name + h * (c * LONG + g), rgb = P.rgb(HEAD[h]); K.text(ctx, h ? 'Second head' : 'First head', x0, 14, { weight: 640, color: h ? C.blueInk : C.redInk }); for (r = 0; r < LONG; r++) { for (i = 0; i <= r; i++) { ctx.fillStyle = K.css(K.mix([250, 247, 249], rgb, Math.pow(A[h][r][i], 0.75))); ctx.fillRect(x0 + i * c + 0.5, 24 + r * c + 0.5, c - 1, c - 1); } if (!h) K.text(ctx, WORDS[history[r]], name - 7, 24 + r * c + c / 2 + 4, { align: 'right', size: side ? 11 : 12, weight: isEvent(history[r]) ? 680 : 400, color: C.ink }); } }
  });
  function chart() {
    var W = weights(), T = HEAT[heat()], p = Array.from(M.run(history, W, T)), q = truth(history), l = history[LONG - 1], sum = 0, j, order = WORDS.map(function (_, j) { return j; }).sort(function (a, b) { return Math.max(p[b], q[b]) - Math.max(p[a], q[a]); }).slice(0, 8); for (j = 0; j < V; j++) sum += base.two[l * V + j];
    var box = $('at-next'), rows = 8, big = Math.max.apply(null, order.map(function (j) { return Math.max(p[j], q[j], base.two[l * V + j] / sum); })) * 1.1, f = P.frame(box, { h: 290, x: [0, big], y: [0, rows], yTicks: [], xn: 4, xFmt: function (v) { return Math.round(100 * v) + '%'; }, xLabel: 'chance of being next', m: { t: 4, l: 88, r: 10 }, label: 'Chances of the next purchase' }); f.svg.querySelectorAll('.grid').forEach(function (g) { g.remove(); });
    order.forEach(function (j, i) { var y = f.sy(rows - i) + 5, h = f.sy(0) - f.sy(1) - 10, n = P.el('text', { x: f.m.l - 9, y: y + h / 2 + 4, 'text-anchor': 'end', fill: C.ink }, f.g); n.textContent = WORDS[j]; P.el('rect', { x: f.sx(0), y: y, width: Math.max(1, f.sx(p[j]) - f.sx(0)), height: h, fill: C.redMark }, f.g); P.el('line', { x1: f.sx(q[j]), x2: f.sx(q[j]), y1: y - 3, y2: y + h + 3, stroke: C.ink, 'stroke-width': 2.6 }, f.g); P.el('circle', { cx: f.sx(base.two[l * V + j] / sum), cy: y + h / 2, r: 4.5, fill: '#fff', stroke: C.ink, 'stroke-width': 1.8 }, f.g); }); return { p: p, q: q, order: order };
  }
  function curve() {
    var box = $('at-curve'), n = keep.length, f = P.frame(box, { h: 290, x: [0, ROUNDS], y: [Math.floor(base.best * 10 - 1) / 10, Math.ceil(loss[0] * 10) / 10], yn: 5, yFmt: function (v) { return v.toFixed(1); }, xLabel: 'rounds of practice', yLabel: 'error on new histories', m: { l: 42, t: 30, r: 12 }, label: 'Error on new histories by rounds of practice' });
    [[base.same, 'the same guess for everyone', '2 4'], [base.last, 'only the last purchase', '7 5'], [base.best, 'best possible', '1.5 5']].forEach(function (b) { P.el('line', { x1: f.m.l, x2: f.w - f.m.r, y1: f.sy(b[0]), y2: f.sy(b[0]), stroke: C.ink, 'stroke-width': 1.7, 'stroke-dasharray': b[2], 'stroke-linecap': 'round' }, f.g); var x = P.el('text', { x: f.w - f.m.r, y: f.sy(b[0]) + (b[1] === 'best possible' ? 16 : -6), 'text-anchor': 'end', class: 'ref-t' }, f.g); x.textContent = b[1]; });
    [[plain, C.greyMark], [loss, C.redMark]].forEach(function (z) { P.el('path', { d: P.path(z[0].map(function (v, i) { return [f.sx(i), f.sy(v)]; })), fill: 'none', stroke: z[1], 'stroke-width': 2.8, 'stroke-linejoin': 'round' }, f.g); });
    var r = Math.min(n - 1, Math.round(age)); P.el('circle', { cx: f.sx(r), cy: f.sy(loss[r]), r: 7, fill: C.sun, stroke: C.ink, 'stroke-width': 2 }, f.g);
    P.hover(box, f, function (v) { var i = Math.max(0, Math.min(n - 1, Math.round(v))); return { html: 'Round ' + i + '<br><i class="c-red"></i>With attention ' + loss[i].toFixed(3) + '<br><i class="c-grey"></i>Without ' + plain[i].toFixed(3), x: f.sx(i), y: f.sy(loss[i]) }; });
  }
  function show() {
    var W = weights(), T = HEAT[heat()], r = Math.round(age); M.run(history, W, T); shown = [Array.from(M.look.slice(0, LONG)), Array.from(M.look.slice(LONG, 2 * LONG))]; shown.all = grids(); arcs.draw(); tiles.draw(); var c = chart(); curve(); $('at-t').value = r; root.querySelector('output[for="at-t"]').textContent = r >= ROUNDS ? 'all ' + ROUNDS + ' rounds' : r + (r === 1 ? ' round' : ' rounds');
    Array.from($('at-row').querySelectorAll('button')).forEach(function (b, i) { b.innerHTML = '<span>' + WORDS[history[i]] + '</span>'; b.className = isEvent(history[i]) ? 'event' : ''; b.setAttribute('aria-pressed', i === pick ? 'true' : 'false'); }); $('at-words').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.w === history[pick] ? 'true' : 'false'); });
    var e = -1, i, low = function (j) { return WORDS[j].toLowerCase(); }, err = M.test(fresh, W, T), top = [0, 1].map(function (h) { var a = shown[h], m = a.indexOf(Math.max.apply(null, a)); return [m, a[m]]; }); for (i = LONG - 1; i >= 0; i--) if (isEvent(history[i])) { e = i; break; }
    var best = c.order.slice().sort(function (a, b) { return c.p[b] - c.p[a]; }), named = best.filter(function (j) { return j > 3; }), eye = (function () { var fam = e < 0 ? -1 : Math.floor(history[e] / 4), score = [0, 1].map(function (h) { var s = 0; for (var i = e; i < LONG && e >= 0; i++) if (Math.floor(history[i] / 4) === fam) s += shown[h][i]; return s; }), h = score[0] >= score[1] ? 0 : 1; return { h: h, at: top[h][0], a: top[h][1], fam: fam }; })(), ago = LONG - eye.at, back = ago === 1 ? 'the last purchase' : ago + ' purchases back';
    var say = r < 3 ? 'It has hardly practised, so it looks everywhere at once and knows nothing yet. ' : e < 0 ? 'Nothing special has happened here, so there is little to look back at. ' : Math.floor(history[eye.at] / 4) !== eye.fam ? 'It hasn’t found what matters yet. ' : 'One head puts <strong>' + Math.round(100 * eye.a) + '%</strong> of its attention on the <strong>' + low(history[eye.at]) + '</strong>, ' + back + (eye.at === e ? ', because that event shapes what comes next. ' : '. That is enough to know about the ' + low(history[e]) + '. ');
    if (r >= 3) say += 'After everyday things, it expects the <strong>' + low(named[0]) + '</strong> with a chance of ' + Math.round(100 * c.p[named[0]]) + '%. The truth is ' + Math.round(100 * c.q[named[0]]) + '%. '; if (heat() !== 3) say += (heat() > 3 ? 'Looking is expensive now, so it spreads itself thin' : 'Looking is cheap, so it stares at one thing') + ', and its error on new histories is ' + err.toFixed(2) + ' instead of ' + loss[Math.min(r, loss.length - 1)].toFixed(2) + '.';
    root.querySelector('.c-words').innerHTML = say; $('at-table').innerHTML = '<thead><tr><th scope="col">Who guesses</th><th scope="col">What it may use</th><th scope="col">Error on new histories</th></tr></thead><tbody>' + [['Same for everyone', 'how common each thing is', base.same], ['Last purchase only', 'one step back', base.last], ['The network without attention', 'everything, all equally', plain[Math.min(r, plain.length - 1)]], ['The network with attention', 'everything, and it chooses where to look', err], ['Best possible', 'the rule that made the data', base.best]].map(function (q) { return '<tr><th scope="row">' + q[0] + '</th><td>' + q[1] + '</td><td>' + q[2].toFixed(3) + '</td></tr>'; }).join('') + '</tbody>'; root.dataset.ready = '1';
  }
  var play = K.player(root, $('at-play'), function (dt) { t += dt; if (age < ROUNDS) { var was = Math.round(age); age = Math.min(keep.length - 1, age + dt * (1.2 + 0.22 * age)); if (Math.round(age) !== was) show(); } arcs.draw(); }, { words: ['Watch it learn', 'Pause'], click: function (on) { if (!on && age >= ROUNDS) { age = 0; show(); } } });
  P.fit(root, show);
})();
