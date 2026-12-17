/* lab-learning.js: three machines learn who will default, trained here in the browser.
   Customers have two features in [0, 1]: x1, the share of their credit limit they use, and x2, years
   with the bank (20 years = 1). Truth: P(default) = s(9 (x1 - 0.30 - 0.45 sin(2.6 x2))).
   logit  penalised logistic regression, one gradient step a round
   trees  gradient boosting with Newton leaves (Friedman 2001; Chen and Guestrin 2016), step 0.15, L2 = 1
   net    two hidden tanh layers, Adam (Kingma and Ba 2015), one pass a round in 4 batches,
          trained a few milliseconds at a time so that the page never freezes
   Why:   exact Shapley values for two features, against the customers the model learned from. */
(function () {
  'use strict';
  var root = document.querySelector('[data-live="learning"]');
  if (!root) return;
  var P = window.PNP, C = P.C, $ = function (i) { return document.getElementById(i); }, ROUNDS = 200, G = 72, TEST = 1500, WIDTH = [2, 4, 8, 12, 18];
  var cv = root.querySelector('canvas'), ctx = cv.getContext('2d'), small = document.createElement('canvas'), sctx = small.getContext('2d'); small.width = small.height = G; var img = sctx.createImageData(G, G);
  var kind = 'trees', seed = 2, asked = [0.82, 0.18], M = {}, D = null, sig = function (x) { return 1 / (1 + Math.exp(-x)); };
  var truth = function (a, b) { return sig(9 * (a - 0.30 - 0.45 * Math.sin(2.6 * b))); };
  function flexWord(v) { return kind === 'net' ? WIDTH[v - 1] + ' a layer' : 'up to ' + v; }
  function later(f) { var t = 0; return function () { clearTimeout(t); t = setTimeout(f, 80); }; }
  var rounds = P.slider('ln-r', String, show), flex = P.slider('ln-c', flexWord, later(function () { M = {}; show(); })), size = P.slider('ln-n', P.fmt, later(function () { draw(); show(); }));
  P.segmented(root.querySelector('.kind'), function (v) { kind = v; $('ln-flex').hidden = v === 'logit'; $('ln-cw').textContent = v === 'net' ? 'Neurons' : 'Questions per tree'; root.querySelector('output[for="ln-c"]').textContent = flexWord($('ln-c').value); show(); });
  $('ln-new').addEventListener('click', function () { seed += 1; draw(); show(); });
  $('ln-best').addEventListener('click', function () { var m = model(kind); if (!m.done) return; setRound(m.best + 1); show(); });
  function setRound(r) { $('ln-r').value = r; root.querySelector('output[for="ln-r"]').textContent = r; }

  function sample(n, u) { var x = new Float64Array(2 * n), y = new Uint8Array(n); for (var i = 0; i < n; i++) { x[2 * i] = u(); x[2 * i + 1] = u(); y[i] = u() < truth(x[2 * i], x[2 * i + 1]) ? 1 : 0; } return { x: x, y: y, n: n }; }
  function draw() { D = { a: sample(size(), P.rng(seed * 71 + 9)), b: sample(TEST, P.rng(4001)) }; M = {}; var s = 0; for (var i = 0; i < TEST; i++) { var p = truth(D.b.x[2 * i], D.b.x[2 * i + 1]); s -= D.b.y[i] ? Math.log(p) : Math.log(1 - p); } D.floor = s / TEST; }
  var loss = function (F, d) { var s = 0; for (var i = 0; i < d.n; i++) { var z = d.y[i] ? F[i] : -F[i]; s += z > 30 ? 0 : z < -30 ? -z : Math.log(1 + Math.exp(-z)); } return s / d.n; };

  // ---------- the three learners: each gives scores for any points after any number of rounds ----------
  function logit(d) {
    var w = [0, 0, 0], keep = [], L = 0.002; for (var t = 0; t < ROUNDS; t++) { for (var k = 0; k < 4; k++) { var g = [0, L * w[1], L * w[2]]; for (var i = 0; i < d.n; i++) { var a = d.x[2 * i] - 0.5, b = d.x[2 * i + 1] - 0.5, e = (sig(w[0] + w[1] * a + w[2] * b) - d.y[i]) / d.n; g[0] += e; g[1] += e * a; g[2] += e * b; } w = [w[0] - 2 * g[0], w[1] - 8 * g[1], w[2] - 8 * g[2]]; } keep.push(w); }
    return { weights: keep, score: function (x, n, r) { var q = keep[r - 1], F = new Float64Array(n); for (var i = 0; i < n; i++) F[i] = q[0] + q[1] * (x[2 * i] - 0.5) + q[2] * (x[2 * i + 1] - 0.5); return F; } };
  }
  function trees(d, depth) {
    var BINS = 40, RATE = 0.15, L2 = 1, n = d.n, bin = new Uint8Array(2 * n), i, F = new Float64Array(n), all = [], pos = 0; for (i = 0; i < n; i++) pos += d.y[i]; var base = Math.log((pos + 1) / (n - pos + 1)); F.fill(base);
    for (i = 0; i < 2 * n; i++) bin[i] = Math.min(BINS - 1, Math.floor(d.x[i] * BINS));
    function grow(list, g, h, level) {
      var Gs = 0, Hs = 0, k, j; for (k = 0; k < list.length; k++) { Gs += g[list[k]]; Hs += h[list[k]]; } var leaf = { v: Gs / (Hs + L2) }; if (level === 0 || list.length < 8) return leaf;
      var best = 1e-6, cut = null; for (j = 0; j < 2; j++) { var hg = new Float64Array(BINS), hh = new Float64Array(BINS), hn = new Uint16Array(BINS); for (k = 0; k < list.length; k++) { var b = bin[2 * list[k] + j]; hg[b] += g[list[k]]; hh[b] += h[list[k]]; hn[b] += 1; } var gl = 0, hl = 0, nl = 0; for (k = 0; k < BINS - 1; k++) { gl += hg[k]; hl += hh[k]; nl += hn[k]; if (nl < 3 || list.length - nl < 3) continue; var gain = gl * gl / (hl + L2) + (Gs - gl) * (Gs - gl) / (Hs - hl + L2) - Gs * Gs / (Hs + L2); if (gain > best) { best = gain; cut = [j, k]; } } }
      if (!cut) return leaf; var l = [], r = []; list.forEach(function (m) { (bin[2 * m + cut[0]] <= cut[1] ? l : r).push(m); });
      return { f: cut[0], at: (cut[1] + 1) / BINS, l: grow(l, g, h, level - 1), r: grow(r, g, h, level - 1) };
    }
    var value = function (t, a, b) { while (t.l) t = (t.f ? b : a) < t.at ? t.l : t.r; return t.v; }, every = Array.from(Array(n).keys());
    for (var t = 0; t < ROUNDS; t++) { var g = new Float64Array(n), h = new Float64Array(n); for (i = 0; i < n; i++) { var p = sig(F[i]); g[i] = d.y[i] - p; h[i] = p * (1 - p); } var tree = grow(every, g, h, depth); all.push(tree); for (i = 0; i < n; i++) F[i] += RATE * value(tree, d.x[2 * i], d.x[2 * i + 1]); }
    return { trees: all, add: function (F, x, n, r) { for (var i = 0; i < n; i++) F[i] += RATE * value(all[r - 1], x[2 * i], x[2 * i + 1]); }, score: function (x, n, r) { var F = new Float64Array(n).fill(base); for (var i = 0; i < n; i++) for (var t = 0; t < r; t++) F[i] += RATE * value(all[t], x[2 * i], x[2 * i + 1]); return F; }, base: base };
  }
  function net(d, H) {
    var u = P.rng(77), n1 = 3 * H, n2 = (H + 1) * H, n3 = H + 1, size = n1 + n2 + n3, w = new Float64Array(size), i, j, k; for (i = 0; i < n1; i++) w[i] = u.normal() * 1.6; for (i = n1; i < n1 + n2; i++) w[i] = u.normal() / Math.sqrt(H); for (i = n1 + n2; i < size; i++) w[i] = u.normal() / Math.sqrt(H);
    var h1 = new Float64Array(H), h2 = new Float64Array(H), m = new Float64Array(size), v = new Float64Array(size), keep = [], step = 0, B = 4, self = { weights: keep, done: false };
    function forward(w, a, b) { a = 2 * a - 1; b = 2 * b - 1; for (j = 0; j < H; j++) h1[j] = Math.tanh(w[3 * j] + w[3 * j + 1] * a + w[3 * j + 2] * b); for (k = 0; k < H; k++) { var o = n1 + k * (H + 1), s = w[o]; for (j = 0; j < H; j++) s += w[o + 1 + j] * h1[j]; h2[k] = Math.tanh(s); } var o3 = n1 + n2, z = w[o3]; for (k = 0; k < H; k++) z += w[o3 + 1 + k] * h2[k]; return z; }
    self.round = function () {
      for (var part = 0; part < B; part++) {
        var from = Math.floor(part * d.n / B), to = Math.floor((part + 1) * d.n / B), g = new Float64Array(size), o3 = n1 + n2, d1 = new Float64Array(H); for (i = from; i < to; i++) { var a = d.x[2 * i], b = d.x[2 * i + 1], e = (sig(forward(w, a, b)) - d.y[i]) / (to - from); g[o3] += e; d1.fill(0); for (k = 0; k < H; k++) { g[o3 + 1 + k] += e * h2[k]; var q = e * w[o3 + 1 + k] * (1 - h2[k] * h2[k]), o = n1 + k * (H + 1); g[o] += q; for (j = 0; j < H; j++) { g[o + 1 + j] += q * h1[j]; d1[j] += q * w[o + 1 + j]; } } for (j = 0; j < H; j++) { var r = d1[j] * (1 - h1[j] * h1[j]); g[3 * j] += r; g[3 * j + 1] += r * (2 * a - 1); g[3 * j + 2] += r * (2 * b - 1); } }
        step += 1; var c1 = 1 - Math.pow(0.9, step), c2 = 1 - Math.pow(0.999, step); for (i = 0; i < size; i++) { m[i] = 0.9 * m[i] + 0.1 * g[i]; v[i] = 0.999 * v[i] + 0.001 * g[i] * g[i]; w[i] -= 0.015 * (m[i] / c1) / (Math.sqrt(v[i] / c2) + 1e-8); }
      }
      keep.push(Float64Array.from(w));
    };
    self.score = function (x, n, r) { var F = new Float64Array(n), q = keep[r - 1]; for (var i = 0; i < n; i++) F[i] = forward(q, x[2 * i], x[2 * i + 1]); return F; }; return self;
  }
  function model(k) {
    if (M[k]) return M[k]; if (k === 'net') return train(); var m = k === 'logit' ? logit(D.a) : trees(D.a, flex()), r, Fa, Fb; m.seen = []; m.fresh = [];
    if (m.add) { Fa = new Float64Array(D.a.n).fill(m.base); Fb = new Float64Array(TEST).fill(m.base); }
    for (r = 1; r <= ROUNDS; r++) { if (m.add) { m.add(Fa, D.a.x, D.a.n, r); m.add(Fb, D.b.x, TEST, r); } else { Fa = m.score(D.a.x, D.a.n, r); Fb = m.score(D.b.x, TEST, r); } m.seen.push(loss(Fa, D.a)); m.fresh.push(loss(Fb, D.b)); }
    m.best = m.fresh.indexOf(Math.min.apply(null, m.fresh)); m.done = true; M[k] = m; return m;
  }
  function train() { // the neural network, a slice at a time, drawn while it learns
    var m = net(D.a, WIDTH[flex() - 1]), drawn = 0; m.seen = []; m.fresh = []; m.best = 0; M.net = m;
    function slice() {
      if (M.net !== m) return; var end = performance.now() + 14;
      do { m.round(); var r = m.seen.length + 1; m.seen.push(loss(m.score(D.a.x, D.a.n, r), D.a)); m.fresh.push(loss(m.score(D.b.x, TEST, r), D.b)); if (m.fresh[r - 1] < m.fresh[m.best]) m.best = r - 1; m.done = r === ROUNDS; } while (!m.done && performance.now() < end);
      if (m.done || (kind === 'net' && performance.now() - drawn > 120)) { show(); drawn = performance.now(); } if (!m.done) setTimeout(slice, 0);
    }
    slice(); return m;
  }

  // ---------- pictures ----------
  var grid = new Float64Array(2 * G * G); for (var gy = 0; gy < G; gy++) for (var gx = 0; gx < G; gx++) { grid[2 * (gy * G + gx)] = (gx + 0.5) / G; grid[2 * (gy * G + gx) + 1] = 1 - (gy + 0.5) / G; }
  var LO = P.rgb('#b9c4fb'), MID = P.rgb('#faf7f7'), HI = P.rgb('#f7b7a4'), W = 0, EDGE = 0;
  function paint(m, r) {
    if (!W) return; var F = m.score(grid, G * G, r); for (var i = 0; i < G * G; i++) { var p = sig(F[i]), t = Math.abs(p - 0.5) * 2, to = p > 0.5 ? HI : LO; for (var k = 0; k < 3; k++) img.data[4 * i + k] = MID[k] + (to[k] - MID[k]) * Math.pow(t, 0.8); img.data[4 * i + 3] = 255; }
    sctx.putImageData(img, 0, 0); ctx.clearRect(0, 0, W, W); var L = EDGE, S = W - EDGE - 2; ctx.imageSmoothingEnabled = true; ctx.drawImage(small, L, 0, S, S);
    // the line where the model is undecided, found between neighbouring cells
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); var c = S / G, at = function (x, y) { return F[y * G + x]; }; for (var y = 0; y < G - 1; y++) for (var x = 0; x < G - 1; x++) { var q = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)], hit = [], C4 = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]]; for (k = 0; k < 4; k++) { var a = q[k], b = q[(k + 1) % 4]; if ((a > 0) !== (b > 0)) { var z = a / (a - b), u = C4[k], v = C4[(k + 1) % 4]; hit.push([L + (u[0] + (v[0] - u[0]) * z + 0.5) * c, (u[1] + (v[1] - u[1]) * z + 0.5) * c]); } } for (k = 0; k + 1 < hit.length; k += 2) { ctx.moveTo(hit[k][0], hit[k][1]); ctx.lineTo(hit[k + 1][0], hit[k + 1][1]); } } ctx.stroke();
    for (i = 0; i < D.a.n; i++) { ctx.beginPath(); ctx.arc(L + D.a.x[2 * i] * S, (1 - D.a.x[2 * i + 1]) * S, 3.2, 0, 7); ctx.fillStyle = D.a.y[i] ? C.redInk : '#fff'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = D.a.y[i] ? '#fff' : C.blueInk; ctx.stroke(); }
    ctx.beginPath(); ctx.arc(L + asked[0] * S, (1 - asked[1]) * S, 9, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = C.ink; ctx.stroke(); ctx.beginPath(); ctx.arc(L + asked[0] * S, (1 - asked[1]) * S, 6, 0, 7); ctx.fillStyle = C.sun; ctx.fill();
    ctx.fillStyle = C.ink2; ctx.font = '13px Archivo, sans-serif'; ctx.textAlign = 'right'; ctx.fillText('share of credit limit used, 0 to 100%', W - 2, W - 6); ctx.save(); ctx.translate(13, 0); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'right'; ctx.fillText('years with the bank, 0 to 20', 0, 0); ctx.restore();
  }
  function shapley(m, r, x) { // exact, with the training customers standing in for "unknown"
    var n = D.a.n, one = m.score(Float64Array.from(x), 1, r)[0], p1 = new Float64Array(2 * n), p2 = new Float64Array(2 * n); for (var i = 0; i < n; i++) { p1[2 * i] = x[0]; p1[2 * i + 1] = D.a.x[2 * i + 1]; p2[2 * i] = D.a.x[2 * i]; p2[2 * i + 1] = x[1]; }
    var mean = function (z) { var F = m.score(z, n, r), s = 0; for (var i = 0; i < n; i++) s += sig(F[i]); return s / n; }, v0 = mean(D.a.x), v1 = mean(p1), v2 = mean(p2), v12 = sig(one);
    return { base: v0, all: v12, use: 0.5 * (v1 - v0 + v12 - v2), time: 0.5 * (v2 - v0 + v12 - v1) };
  }
  function why(m, r) {
    var s = shapley(m, r, asked), bx = $('ln-why'), pc = function (v) { return Math.round(v * 100) + '%'; }, f = P.frame(bx, { h: 170, x: [0, 1], y: [0, 4], yTicks: [], xTicks: [0, 0.25, 0.5, 0.75, 1], xFmt: pc, m: { t: 6, l: 150, r: 46 }, xLabel: 'chance of default', label: 'How each feature moves the prediction' });
    var rows = [['Average customer', 0, s.base, C.greyMark], ['Credit used, ' + pc(asked[0]), s.base, s.base + s.use, s.use > 0 ? C.redMark : C.blueMark], ['With us ' + Math.round(asked[1] * 20) + ' years', s.base + s.use, s.all, s.time > 0 ? C.redMark : C.blueMark], ['This customer', 0, s.all, C.ink]];
    rows.forEach(function (q, i) { var y = f.sy(4 - i) + 6, h = (f.sy(0) - f.sy(1)) - 11, a = Math.max(0, Math.min(1, Math.min(q[1], q[2]))), b = Math.max(0, Math.min(1, Math.max(q[1], q[2]))), t = P.el('text', { x: f.m.l - 10, y: y + h / 2 + 4, 'text-anchor': 'end', fill: C.ink }, f.g); t.textContent = q[0]; P.el('rect', { x: f.sx(a), y: y, width: Math.max(2, f.sx(b) - f.sx(a)), height: h, fill: q[3] }, f.g); var v = P.el('text', { x: f.sx(b) + 6, y: y + h / 2 + 4, fill: C.ink, 'font-weight': 640 }, f.g), d = q[2] - q[1]; v.textContent = i === 0 || i === 3 ? pc(q[2]) : (d < 0 ? '−' : '+') + Math.abs(Math.round(d * 100)); });
    var big = Math.abs(s.use) > Math.abs(s.time); $('ln-whyw').innerHTML = 'The bars are Shapley values. They add up exactly to the prediction, and here <b>' + (big ? 'how much credit they use' : 'how long they have been with us') + '</b> matters most.'; return s;
  }
  function show() {
    if (!D) return; var m = model(kind), r = Math.min(rounds(), m.seen.length), bx = $('ln-loss'), top = Math.min(0.95, Math.max(0.72, Math.max.apply(null, m.fresh) * 1.03)), f = P.frame(bx, { h: 230, x: [1, ROUNDS], y: [0, top], m: { t: 30, l: 40 }, xTicks: [1, 50, 100, 150, 200], yn: 4, yFmt: function (v) { return v.toFixed(1); }, xLabel: 'rounds of training', yLabel: 'error (log loss)', label: 'Error on customers seen and not seen, by round' });
    var line = function (v, c) { P.el('path', { d: P.path(v.map(function (y, i) { return [f.sx(i + 1), f.sy(Math.min(top, y))]; })), fill: 'none', stroke: c, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, f.g); };
    P.el('line', { x1: f.m.l, x2: f.w - f.m.r, y1: f.sy(D.floor), y2: f.sy(D.floor), stroke: C.ink, 'stroke-width': 1.8, 'stroke-dasharray': '1.5 5', 'stroke-linecap': 'round' }, f.g); line(m.seen, C.blueMark); line(m.fresh, C.redMark);
    P.el('line', { x1: f.sx(r), x2: f.sx(r), y1: f.m.t, y2: f.h - f.m.b, stroke: C.ink, 'stroke-width': 1.5 }, f.g); P.el('circle', { cx: f.sx(m.best + 1), cy: f.sy(m.fresh[m.best]), r: 6, fill: C.sun, stroke: C.ink, 'stroke-width': 2 }, f.g);
    P.hover(bx, f, function (x) { var i = Math.max(0, Math.min(m.seen.length - 1, Math.round(x) - 1)); return { html: 'Round ' + (i + 1) + '<br><i class="c-blue"></i>Seen ' + m.seen[i].toFixed(3) + '<br><i class="c-red"></i>Not seen ' + m.fresh[i].toFixed(3), x: f.sx(i + 1), y: f.sy(Math.min(top, Math.max(m.seen[i], m.fresh[i]))) }; });
    paint(m, r); why(m, r); words(m, r);
  }
  function right(F, d) { var s = 0; for (var i = 0; i < d.n; i++) if ((F[i] > 0) === !!d.y[i]) s += 1; return s / d.n; }
  function words(m, r) {
    var a = m.seen[r - 1], b = m.fresh[r - 1], best = m.fresh[m.best], w = root.querySelector('.c-words'), n3 = function (v) { return v.toFixed(2); }, gap = b - a, txt = 'After ' + r + (r === 1 ? ' round' : ' rounds') + ' the error is <b class="t-blue">' + n3(a) + '</b> on customers it has seen and <b class="t-red">' + n3(b) + '</b> on customers it hasn’t. ';
    if (!m.done && r < rounds()) txt += 'Still training…'; else if (kind === 'logit') txt += 'It can only draw a straight line, so it never memorises, and it never learns the bend either.'; else if (b > best + 0.03 && r > m.best + 1) txt += 'It has started to memorise. Round ' + (m.best + 1) + ' was better, at ' + n3(best) + '.'; else if (r < (m.best + 1) * 0.6) txt += 'It is still learning. Give it more rounds.'; else txt += gap < 0.12 ? 'This is about as far as training helps.' : 'It fits what it saw much better than what it didn’t. More customers would help most.';
    w.innerHTML = txt; var row = function (k, name) { var q = model(k), R = k === kind ? r : q.best + 1; if (!q.done && k !== kind) return '<tr><td>' + name + '</td><td>training…</td><td></td><td></td><td></td></tr>'; return '<tr><td>' + name + (k === kind ? ' (shown)' : '') + '</td><td>' + R + '</td><td>' + q.seen[R - 1].toFixed(3) + '</td><td>' + q.fresh[R - 1].toFixed(3) + '</td><td>' + Math.round(right(q.score(D.b.x, TEST, R), D.b) * 100) + '%</td></tr>'; };
    var bestRight = 0; for (var i = 0; i < TEST; i++) if ((truth(D.b.x[2 * i], D.b.x[2 * i + 1]) > 0.5) === !!D.b.y[i]) bestRight += 1;
    $('ln-table').innerHTML = '<tr><th>Model</th><th>Rounds</th><th>Error, seen</th><th>Error, not seen</th><th>Right on new customers</th></tr>' + row('logit', 'Logistic regression') + row('trees', 'Boosted trees') + row('net', 'Neural network') + '<tr><td>Best possible</td><td></td><td></td><td>' + D.floor.toFixed(3) + '</td><td>' + Math.round(bestRight / TEST * 100) + '%</td></tr>';
  }
  cv.addEventListener('click', function (e) { var b = cv.getBoundingClientRect(), S = W - EDGE - 2, x = (e.clientX - b.left - EDGE) / S, y = 1 - (e.clientY - b.top) / S; if (x < 0 || x > 1 || y < 0 || y > 1) return; asked = [x, y]; var m = model(kind), r = Math.min(rounds(), m.seen.length); paint(m, r); why(m, r); });
  function sizeUp() { var b = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); W = b.width; EDGE = 24; cv.width = W * d; cv.height = W * d; ctx.setTransform(d, 0, 0, d, 0, 0); if (D) show(); }
  window.LearnLab = { truth: truth, data: function () { return D; }, model: model, shapley: function (x, r) { return shapley(model(kind), r, x); }, loss: loss, sig: sig };
  draw(); if (window.ResizeObserver) { var w0 = 0; new ResizeObserver(function () { var w = Math.round(cv.getBoundingClientRect().width); if (w && Math.abs(w - w0) > 2) { w0 = w; sizeUp(); } }).observe(cv); } else sizeUp();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (W) show(); });
})();
