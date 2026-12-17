/* lab-bend.js: a neural network bends a flat sheet of customers until one straight cut separates them.
   Net:   2 inputs, L hidden layers of H neurons, one score. p = s(w'h_L + b), log loss, full batches.
   Back:  d_L+1 = p - y,  d_l = (W_l+1' d_l+1) * f'(z_l),  dLoss/dW_l = mean of d_l h_l-1'.
   Steps: plain descent, momentum (0.9) or Adam. Every step is kept, so the sliders can go back and forth.
   Sheet: what layer l does to the plane, seen from one side. Height is the best straight read-out of the
          final score from that layer, the two floor directions the best straight read-outs of the inputs.
   Loss:  the error on the plane through the two main directions of the path (Li and others, 2018). */
(function () {
  'use strict';
  var P = window.PNP, sig = function (x) { return x > 30 ? 1 : x < -30 ? 1e-13 : 1 / (1 + Math.exp(-x)); };
  // Each bend, and its slope written in terms of the value it gave
  var F = {
    none: [function (z) { return z; }, function () { return 1; }],
    sigmoid: [sig, function (h) { return h * (1 - h); }],
    tanh: [Math.tanh, function (h) { return 1 - h * h; }],
    relu: [function (z) { return z > 0 ? z : 0; }, function (h) { return h > 0 ? 1 : 0; }]
  };

  function points(shape, n, u) {
    var x = new Float64Array(2 * n), y = new Uint8Array(n), i = 0, a, b, c, r;
    while (i < n) {
      if (shape === 'island') { a = 2 * u() - 1; b = 2 * u() - 1; r = Math.hypot(a, b); if (r > 0.44 && r < 0.58) continue; c = r < 0.5 ? 1 : 0; if (c !== i % 2 && u() < 0.7) continue; }
      else if (shape === 'either') { a = 2 * u() - 1; b = 2 * u() - 1; if (Math.abs(a) < 0.07 || Math.abs(b) < 0.07) continue; c = a * b < 0 ? 1 : 0; }
      else if (shape === 'moons') { c = i % 2; r = Math.PI * u(); a = c ? 0.5 - 0.62 * Math.cos(r) - 0.22 : 0.62 * Math.cos(r) - 0.28; b = c ? 0.22 - 0.66 * Math.sin(r) : 0.66 * Math.sin(r) - 0.22; a += 0.07 * u.normal(); b += 0.07 * u.normal(); }
      else { c = i % 2; r = 0.1 + 0.86 * Math.sqrt(u()); var t = 7.4 * r + (c ? Math.PI : 0); a = r * Math.cos(t) + 0.02 * u.normal(); b = r * Math.sin(t) + 0.02 * u.normal(); }
      if (Math.abs(a) > 1 || Math.abs(b) > 1) continue;
      x[2 * i] = a; x[2 * i + 1] = b; y[i++] = c;
    }
    return { x: x, y: y, n: n };
  }

  /* The network. All weights sit in one list: layer l, neuron j, its inputs and then its constant. */
  function Net(L, H, kind) {
    var S = [2], l, off = [0]; for (l = 0; l < L; l++) S.push(H); S.push(1);
    for (l = 1; l < S.length; l++) off.push(off[l - 1] + S[l] * (S[l - 1] + 1));
    var me = { S: S, off: off, size: off[S.length - 1], depth: S.length - 1, kind: kind }, f = F[kind][0], df = F[kind][1], D = me.depth;
    var h = S.map(function (s) { return new Float64Array(s); }), d = S.map(function (s) { return new Float64Array(s); });
    me.h = h;
    me.start = function (u) { var w = new Float64Array(me.size); for (var l = 1; l <= D; l++) { var a = S[l - 1], g = l === D ? 1 : kind === 'relu' ? Math.SQRT2 : 1; for (var j = 0; j < S[l]; j++) { for (var i = 0; i < a; i++) w[off[l - 1] + j * (a + 1) + i] = u.normal() * g / Math.sqrt((l === 1 ? 1 : a)); w[off[l - 1] + j * (a + 1) + a] = l === D ? 0 : kind === 'relu' ? 0.15 * Math.abs(u.normal()) : 0.5 * u.normal(); } } return w; };
    me.run = function (w, a, b) {
      h[0][0] = a; h[0][1] = b;
      for (var l = 1; l <= D; l++) { var n = S[l - 1], o = off[l - 1], q = h[l - 1]; for (var j = 0; j < S[l]; j++) { var s = w[o + n]; for (var i = 0; i < n; i++) s += w[o + i] * q[i]; h[l][j] = l === D ? s : f(s); o += n + 1; } }
      return h[D][0];
    };
    /* error and its slope for every weight, averaged over the customers */
    me.slope = function (w, data, g) {
      g.fill(0); var loss = 0, ok = 0, n = data.n, c, l, j, i;
      for (c = 0; c < n; c++) {
        var s = me.run(w, data.x[2 * c], data.x[2 * c + 1]), y = data.y[c], m = y ? s : -s; loss += m > 30 ? 0 : m < -30 ? -m : Math.log(1 + Math.exp(-m)); if ((s > 0) === !!y) ok++;
        d[D][0] = (sig(s) - y) / n;
        for (l = D; l >= 1; l--) {
          var a = S[l - 1], q = h[l - 1], e = d[l], low = d[l - 1]; if (l > 1) low.fill(0);
          for (j = 0; j < S[l]; j++) { var r = e[j], o = off[l - 1] + j * (a + 1); if (r === 0) continue; for (i = 0; i < a; i++) { g[o + i] += r * q[i]; if (l > 1) low[i] += r * w[o + i]; } g[o + a] += r; }
          if (l > 1) for (i = 0; i < a; i++) low[i] *= df(h[l - 1][i]);
        }
      }
      return [loss / n, ok / n];
    };
    me.loss = function (w, data, every) { var s = 0, k = 0; for (var c = 0; c < data.n; c += every || 1) { var v = me.run(w, data.x[2 * c], data.x[2 * c + 1]), m = data.y[c] ? v : -v; s += m > 30 ? 0 : m < -30 ? -m : Math.log(1 + Math.exp(-m)); k++; } return s / k; };
    return me;
  }

  /* Trains for as long as it is given, so the page never freezes. T.more(ms) says whether there is work left. */
  function train(o, data, seed) {
    var net = Net(o.L, o.H, o.kind), w = net.start(P.rng(seed)), g = new Float64Array(net.size), m = new Float64Array(net.size), v = new Float64Array(net.size), T = { net: net, w: [], loss: [], right: [], flow: [], opt: o, last: -1, done: false };
    function one(t) {
      var r = net.slope(w, data, g), i; T.w.push(Float64Array.from(w)); T.loss.push(r[0]); T.right.push(r[1]); T.last = t;
      T.flow.push(net.S.slice(1).map(function (_, l) { var a = net.off[l], b = net.off[l + 1], s = 0; for (var i = a; i < b; i++) s += g[i] * g[i]; return Math.sqrt(s / (b - a)); }));
      if (!(r[0] < 40)) { T.lost = T.done = true; return; } if (t === o.steps) { T.done = true; return; }
      for (i = 0; i < w.length; i++) {
        if (o.rule === 'adam') { m[i] = 0.9 * m[i] + 0.1 * g[i]; v[i] = 0.999 * v[i] + 0.001 * g[i] * g[i]; w[i] -= o.rate * (m[i] / (1 - Math.pow(0.9, t + 1))) / (Math.sqrt(v[i] / (1 - Math.pow(0.999, t + 1))) + 1e-8); }
        else if (o.rule === 'momentum') { m[i] = 0.9 * m[i] + g[i]; w[i] -= o.rate * m[i]; }
        else w[i] -= o.rate * g[i];
      }
    }
    T.more = function (ms) { var end = performance.now() + ms; while (!T.done && performance.now() < end) one(T.last + 1); return !T.done; };
    return T;
  }

  /* The straight read-outs of layer l: score, x1 and x2 from its neurons, by least squares */
  function readout(net, w, l, data) {
    var K = window.PNP_K, H = net.S[l], n = H + 1, A = new Float64Array(n * n), B = [0, 1, 2].map(function () { return new Float64Array(n); }), c, i, j, q = new Float64Array(n); q[H] = 1;
    for (c = 0; c < data.n; c++) { var s = net.run(w, data.x[2 * c], data.x[2 * c + 1]); for (i = 0; i < H; i++) q[i] = net.h[l][i]; var y = [s, data.x[2 * c], data.x[2 * c + 1]]; for (i = 0; i < n; i++) { for (j = 0; j <= i; j++) A[i * n + j] += q[i] * q[j]; for (j = 0; j < 3; j++) B[j][i] += q[i] * y[j]; } }
    for (i = 0; i < H; i++) A[i * n + i] += 0.02 * data.n; for (i = 0; i < n; i++) for (j = 0; j < i; j++) A[j * n + i] = A[i * n + j];
    if (l === net.depth - 1) { var o = net.off[l], top = new Float64Array(n); for (i = 0; i < n; i++) top[i] = w[o + i]; return [top, K.solve(Float64Array.from(A), B[1], n), K.solve(A, B[2], n)]; }
    return [K.solve(Float64Array.from(A), B[0], n), K.solve(Float64Array.from(A), B[1], n), K.solve(A, B[2], n)];
  }

  /* Two main directions of the path the weights took, seen from where they ended */
  function plane(T) {
    var n = T.net.size, end = T.w[T.last], pick = [], i, j, k, M = Math.min(60, T.last); for (i = 0; i < M; i++) pick.push(Math.round(i * (T.last - 1) / Math.max(1, M - 1)));
    var X = pick.map(function (t) { var d = new Float64Array(n); for (var i = 0; i < n; i++) d[i] = T.w[t][i] - end[i]; return d; }), G = X.map(function (a) { return X.map(function (b) { var s = 0; for (var i = 0; i < n; i++) s += a[i] * b[i]; return s; }); }), dirs = [];
    for (k = 0; k < 2; k++) {
      var v = X.map(function (_, i) { return 1 + 0.37 * Math.sin(7 * i + k); }), L = 0; for (var it = 0; it < 120; it++) { var q = G.map(function (r) { var s = 0; for (var j = 0; j < M; j++) s += r[j] * v[j]; return s; }); L = Math.sqrt(q.reduce(function (a, b) { return a + b * b; }, 0)) || 1; v = q.map(function (a) { return a / L; }); }
      var d = new Float64Array(n); for (i = 0; i < M; i++) for (j = 0; j < n; j++) d[j] += v[i] * X[i][j]; var len = Math.sqrt(d.reduce(function (a, b) { return a + b * b; }, 0)) || 1; for (j = 0; j < n; j++) d[j] /= len; dirs.push(d);
      for (i = 0; i < M; i++) for (j = 0; j < M; j++) G[i][j] -= L * v[i] * v[j];
    }
    var put = function (w) { var a = 0, b = 0; for (var i = 0; i < n; i++) { var e = w[i] - end[i]; a += e * dirs[0][i]; b += e * dirs[1][i]; } return [a, b]; }, path = T.w.map(put);
    var lo = [0, 1].map(function (k) { return Math.min.apply(null, path.map(function (p) { return p[k]; })); }), hi = [0, 1].map(function (k) { return Math.max.apply(null, path.map(function (p) { return p[k]; })); }), wide = Math.max(hi[0] - lo[0], hi[1] - lo[1], 1e-6), mid = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2], R = [0, 1].map(function (k) { return 0.8 * Math.max(hi[k] - lo[k], 0.8 * wide); });
    return { dirs: dirs, path: path, mid: mid, R: R, end: end, put: put, at: function (a, b) { var w = new Float64Array(n); for (var i = 0; i < n; i++) w[i] = end[i] + (mid[0] + a * R[0]) * dirs[0][i] + (mid[1] + b * R[1]) * dirs[1][i]; return w; } };
  }
  window.PNP_BEND = { F: F, points: points, Net: Net, train: train, readout: readout, plane: plane, sig: sig };

  // ---------- the figure ----------
  var root = document.querySelector('[data-live="bend"]'); if (!root) return;
  var K = window.PNP_K, C = P.C, $ = function (i) { return document.getElementById(i); }, N = 220, STEPS = 400, SIDE = 25;
  var RATES = { plain: [0.03, 0.1, 0.3, 1, 3, 10], momentum: [0.003, 0.01, 0.03, 0.1, 0.3, 1], adam: [0.001, 0.003, 0.01, 0.03, 0.1, 0.4] };
  var shape = 'island', kind = 'tanh', rule = 'adam', data, T, step = 0, clock = 0, slope, who = 0, pick = -1, sheet = null, hill = null, surf = null, bend = 1, bending = 0;
  var YES = P.rgb('#f7b7a4'), NO = P.rgb('#b9c4fb'), PALE = P.rgb('#faf7f7'), INK = P.rgb(C.ink);
  var tint = function (p) { var t = Math.pow(Math.abs(p - 0.5) * 2, 0.8); return K.mix(PALE, p > 0.5 ? YES : NO, t); };
  var layers = P.slider('bd-l', String, K.later(learn)), wide = P.slider('bd-h', String, K.later(learn)), rate = P.slider('bd-r', function (v) { return String(RATES[rule][v]); }, K.later(learn)), at = P.slider('bd-t', P.fmt, function () { play.set(false); step = Math.min(T.last, at()); show(); }), far = P.slider('bd-b', function (v) { return v <= 0 ? 'flat' : v >= 1 ? 'all of it' : Math.round(100 * v) + '%'; }, function () { bending = 0; bend = far(); sheetBoard.draw(); });
  P.segmented(root.querySelector('.shape'), function (v) { shape = v; learn(); });
  P.segmented(root.querySelector('.kind'), function (v) { kind = v; learn(); });
  P.segmented(root.querySelector('.rule'), function (v) { rule = v; root.querySelector('output[for="bd-r"]').textContent = RATES[rule][$('bd-r').value]; learn(); });
  $('bd-fold').addEventListener('click', function () { bending = 1e-6; bend = 0; sheetBoard.draw(); if (K.calm) { bending = 0; bend = 1; setBend(); sheetBoard.draw(); } });
  function setBend() { $('bd-b').value = bend; root.querySelector('output[for="bd-b"]').textContent = bend <= 0 ? 'flat' : bend >= 1 ? 'all of it' : Math.round(100 * bend) + '%'; }

  function learn() {
    data = points(shape, N, P.rng(shape === 'spiral' ? 11 : 5)); var mine = T = train({ L: layers(), H: wide(), kind: kind, rule: rule, rate: RATES[rule][rate()], steps: STEPS }, data, 3); slope = new Float64Array(T.net.size);
    surf = null; pick = -1; step = 0; T.more(25); $('bd-t').max = STEPS; play.set(!K.calm); show();
    (function slice() { if (mine !== T) return; if (T.more(14)) { setTimeout(slice, 4); return; } $('bd-t').max = T.last; if (K.calm) { step = T.last; show(); } ground(); })();
  }
  function ground() { // the 3D landscape is worked out once, after the training
    var G = plane(T), Z = new Float64Array(SIDE * SIDE), i, j; for (j = 0; j < SIDE; j++) for (i = 0; i < SIDE; i++) Z[j * SIDE + i] = T.net.loss(G.at(2 * i / (SIDE - 1) - 1, 2 * j / (SIDE - 1) - 1), data, 2);
    var top = Math.max(0.4, 1.35 * Math.max.apply(null, T.loss)); surf = { G: G, Z: Z, top: top }; hillBoard.draw();
  }

  // ---------- 1. the flat plane ----------
  var flat = K.board($('bd-flat'), function (ctx, W, H) {
    if (!T) return; var w = T.w[step], M = 46, S = Math.min(W, H) - 22, x0 = 22, c = S / M, i, j, v = new Float64Array(M * M);
    for (j = 0; j < M; j++) for (i = 0; i < M; i++) { v[j * M + i] = T.net.run(w, 2 * (i + 0.5) / M - 1, 1 - 2 * (j + 0.5) / M); ctx.fillStyle = K.css(tint(sig(v[j * M + i]))); ctx.fillRect(x0 + i * c - 0.4, j * c - 0.4, c + 0.8, c + 0.8); }
    ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, S, S); ctx.clip();
    // one crease for each neuron of the first layer
    if (kind !== 'none') { ctx.strokeStyle = '#24244a66'; ctx.lineWidth = 1.2; ctx.setLineDash([5, 5]); for (i = 0; i < T.net.S[1]; i++) { var a = w[3 * i], b = w[3 * i + 1], k = w[3 * i + 2], n = Math.hypot(a, b); if (n < 1e-6) continue; var px = -k * a / n / n, py = -k * b / n / n; ctx.beginPath(); ctx.moveTo(x0 + (px - 4 * b / n + 1) * S / 2, (1 - py - 4 * a / n) * S / 2); ctx.lineTo(x0 + (px + 4 * b / n + 1) * S / 2, (1 - py + 4 * a / n) * S / 2); ctx.stroke(); } ctx.setLineDash([]); }
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2.6; ctx.beginPath(); for (j = 0; j < M - 1; j++) for (i = 0; i < M - 1; i++) { var q = [v[j * M + i], v[j * M + i + 1], v[(j + 1) * M + i + 1], v[(j + 1) * M + i]], C4 = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], hit = []; for (k = 0; k < 4; k++) { a = q[k]; b = q[(k + 1) % 4]; if ((a > 0) !== (b > 0)) { var t = a / (a - b), m = C4[k], o = C4[(k + 1) % 4]; hit.push([x0 + (m[0] + (o[0] - m[0]) * t + 0.5) * c, (m[1] + (o[1] - m[1]) * t + 0.5) * c]); } } for (k = 0; k + 1 < hit.length; k += 2) { ctx.moveTo(hit[k][0], hit[k][1]); ctx.lineTo(hit[k + 1][0], hit[k + 1][1]); } } ctx.stroke();
    for (i = 0; i < N; i++) K.dot(ctx, x0 + (data.x[2 * i] + 1) * S / 2, (1 - data.x[2 * i + 1]) * S / 2, 3.6, data.y[i] ? C.redMark : C.blueMark, '#fff', 1);
    K.dot(ctx, x0 + (data.x[2 * who] + 1) * S / 2, (1 - data.x[2 * who + 1]) * S / 2, 8, C.sun, C.ink, 2.4); ctx.restore();
    K.text(ctx, 'how often they travel', x0 + S, S + 17, { align: 'right' }); ctx.save(); ctx.translate(14, 0); ctx.rotate(-Math.PI / 2); K.text(ctx, 'how much they spend', 0, 0, { align: 'right' }); ctx.restore();
  });
  $('bd-flat').addEventListener('click', function (e) { var p = K.at(this, e), S = Math.min(flat.W, flat.H) - 22, a = (p[0] - 22) / S * 2 - 1, b = 1 - p[1] / S * 2, best = 9; for (var i = 0; i < N; i++) { var d = Math.hypot(data.x[2 * i] - a, data.x[2 * i + 1] - b); if (d < best) { best = d; who = i; } } show(); });

  // ---------- 2. the sheet, bent layer by layer ----------
  var camA = K.camera({ az: -0.55, el: 0.42, zoom: 1.14, dy: -0.01 }), Q = 26;
  function bendSheet() { // where every grid point and every customer is after each layer
    var w = T.w[step], net = T.net, L = net.depth - 1, stops = [], l, i, j, place = function (R, l) { var h = net.h[l], n = net.S[l], o = [R[0][n], R[1][n], R[2][n]]; for (var i = 0; i < n; i++) { o[0] += R[0][i] * h[i]; o[1] += R[1][i] * h[i]; o[2] += R[2][i] * h[i]; } return [o[1], o[2], o[0]]; };
    var all = []; for (j = 0; j < Q; j++) for (i = 0; i < Q; i++) all.push([2 * i / (Q - 1) - 1, 2 * j / (Q - 1) - 1]); for (i = 0; i < N; i++) all.push([data.x[2 * i], data.x[2 * i + 1]]);
    stops.push(all.map(function (p) { return [p[0], p[1], 0]; }));
    var reads = []; for (l = 1; l <= L; l++) { reads.push(readout(net, w, l, data)); stops.push([]); }
    var p = all.map(function (a) { var s = net.run(w, a[0], a[1]); for (var l = 1; l <= L; l++) stops[l].push(place(reads[l - 1], l)); return sig(s); });
    for (l = 1; l <= L; l++) { var z = stops[l].map(function (q) { return Math.abs(q[2]); }).sort(function (a, b) { return a - b; }), top = Math.max(z[Math.floor(0.97 * z.length)], 0.35); stops[l].forEach(function (q) { q[0] = K.clamp(q[0], -1.5, 1.5); q[1] = K.clamp(q[1], -1.5, 1.5); q[2] = 0.78 * K.clamp(q[2] / top, -1.25, 1.25); }); }
    sheet = { stops: stops, p: p, step: step, T: T };
  }
  var sheetBoard = K.board($('bd-sheet'), function (ctx, W, H) {
    if (!T) return; if (!sheet || sheet.step !== step || sheet.T !== T) bendSheet();
    var L = sheet.stops.length - 1, u = bend * L, l = Math.min(L - 1, Math.floor(u)), t = K.ease(u - l), A = sheet.stops[l], B = sheet.stops[l + 1], see = K.view(camA, W, H), cut = K.clamp(u * 1.4, 0, 1);
    var pts = A.map(function (a, i) { var b = B[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }), scr = pts.map(function (p) { return see(p[0], p[1], p[2]); }), under = camA.el > 0;
    var floor = [[-1.08, -1.08], [1.08, -1.08], [1.08, 1.08], [-1.08, 1.08]].map(function (q) { return see(q[0], q[1], 0); }), glass = function () { if (!cut) return; ctx.beginPath(); floor.forEach(function (q, i) { ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); ctx.closePath(); ctx.fillStyle = 'rgba(255,213,126,' + 0.36 * cut + ')'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(36,36,74,' + 0.75 * cut + ')'; ctx.stroke(); };
    var side = function (above) { K.mesh(ctx, scr, Q, Q, function (q) { var z = (pts[q[0]][2] + pts[q[1]][2] + pts[q[2]][2] + pts[q[3]][2]) / 4; if ((z >= 0) !== above) return null; var p = (sheet.p[q[0]] + sheet.p[q[2]]) / 2; return K.css(K.mix(tint(0.5 + (p - 0.5) * (0.25 + 0.75 * cut)), [255, 255, 255], 0.05), 0.95); }, 'rgba(36,36,74,0.22)'); var list = []; for (var i = 0; i < N; i++) if ((pts[Q * Q + i][2] >= 0) === above) list.push(i); list.sort(function (a, b) { return scr[Q * Q + b][2] - scr[Q * Q + a][2]; }).forEach(function (i) { var s = scr[Q * Q + i]; K.dot(ctx, s[0], s[1], i === who ? 7.5 : 3.3, i === who ? C.sun : data.y[i] ? C.redMark : C.blueMark, i === who ? C.ink : '#fff', i === who ? 2.2 : 0.9); }); };
    side(!under); glass(); side(under); if (!cut) return;
    K.text(ctx, 'the flat cut', floor[under ? 1 : 2][0], floor[1][1] + 18, { align: 'center', color: C.ink, weight: 600 });
  });
  K.turn($('bd-sheet'), camA, function () { sheetBoard.draw(); });

  // ---------- 3. the network, signals forward and blame backward ----------
  var spots = [], web = K.board($('bd-web'), function (ctx, W, H) {
    if (!T) return; var net = T.net, w = T.w[step], D = net.depth, S = net.S, foot = 74, x = function (l) { return 34 + (W - 76) * l / D; }, y = function (l, j) { var n = S[l], gap = Math.min(40, (H - foot - 26) / Math.max(1, n - 1)); return (H - foot) / 2 + 4 + (j - (n - 1) / 2) * gap; }, big = 0, gmax = 0, i, j, l, o, k;
    net.run(w, data.x[2 * who], data.x[2 * who + 1]); var act = net.h.map(function (h) { return Array.from(h); });
    for (i = 0; i < net.size; i++) { big = Math.max(big, Math.abs(w[i])); gmax = Math.max(gmax, Math.abs(slope[i])); } spots = [];
    var fwd = clock % 4 < 2, t = (clock % 2) / 2, best = -1;
    for (l = 1; l <= D; l++) for (j = 0; j < S[l]; j++) for (i = 0; i < S[l - 1]; i++) {
      o = net.off[l - 1] + j * (S[l - 1] + 1) + i; var a = [x(l - 1) + 9, y(l - 1, i)], b = [x(l) - 9, y(l, j)], v = w[o]; spots.push([a, b, o, l, i, j]); if (pick < 0 && Math.abs(slope[o]) >= gmax) best = o;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineWidth = 0.4 + 3.2 * Math.abs(v) / (big || 1); ctx.strokeStyle = v > 0 ? 'rgba(224,106,80,0.34)' : 'rgba(100,116,229,0.34)'; ctx.stroke();
    }
    var chosen = pick < 0 ? best : pick; me.pick = chosen; spots.forEach(function (s) { if (s[2] !== chosen) return; ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); ctx.lineWidth = 5; ctx.strokeStyle = C.ink; ctx.stroke(); ctx.lineWidth = 2.6; ctx.strokeStyle = C.sun; ctx.stroke(); });
    // a wave from left to right carries the signal, then one from right to left carries the slopes
    if (!K.calm && T) spots.forEach(function (s) { var front = fwd ? t * D - (s[3] - 1) : (1 - t) * D - (s[3] - 1); if (front < 0 || front > 1) return; var r = fwd ? 3.4 * Math.sqrt(Math.min(1, Math.abs(w[s[2]] * act[s[3] - 1][s[4]]) / (0.6 * big || 1))) : 4.6 * Math.sqrt(Math.abs(slope[s[2]]) / (gmax || 1)); if (r < 0.5) return; K.dot(ctx, s[0][0] + (s[1][0] - s[0][0]) * front, s[0][1] + (s[1][1] - s[0][1]) * front, r, fwd ? C.ink : C.redInk); });
    for (l = 0; l <= D; l++) for (j = 0; j < S[l]; j++) { var h = l === D ? sig(act[l][0]) * 2 - 1 : kind === 'sigmoid' && l ? act[l][j] * 2 - 1 : Math.tanh(act[l][j]); K.dot(ctx, x(l), y(l, j), 9, K.css(K.mix([255, 255, 255], h > 0 ? YES : NO, Math.min(1, Math.abs(h) * 1.1))), C.ink, 1.5); }
    K.text(ctx, 'spend', x(0) - 10, y(0, 1) + 26, { size: 12 }); K.text(ctx, 'travel', x(0) - 10, y(0, 0) - 16, { size: 12 }); K.text(ctx, Math.round(100 * sig(act[D][0])) + '%', x(D) + 4, y(D, 0) - 16, { align: 'center', color: C.ink, weight: 680, size: 14 });
    // how much of the message reaches each layer, on a scale where each line is ten times less
    var f = T.flow[step], top = Math.log10(Math.max.apply(null, f) || 1e-9), base = H - 22, tall = foot - 34, span = 5; K.text(ctx, fwd ? 'Forward: the signal' : 'Backward: the slopes', W - 8, 14, { align: 'right', color: fwd ? C.ink : C.redInk, weight: 640 });
    for (k = 0; k < D; k++) { var bx = x(k) + 12, bw = x(k + 1) - x(k) - 24, g = f[k] > 0 ? K.clamp(1 + (Math.log10(f[k]) - top) / span, 0.02, 1) : 0.02; ctx.fillStyle = '#24244a14'; ctx.fillRect(bx, base - tall, bw, tall); ctx.fillStyle = C.redMark; ctx.fillRect(bx, base - tall * g, bw, tall * g); K.text(ctx, f[k] >= 0.095 ? f[k].toFixed(2) : f[k] > 0 ? f[k].toExponential(0).replace('e-', ' × 10⁻').replace(/⁻(\d+)$/, function (_, d) { return '⁻' + d.split('').map(function (c) { return '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]; }).join(''); }) : '0', bx + bw / 2, H - 6, { align: 'center', size: 11.5, color: C.ink }); }
  }), me = { pick: -1 };
  $('bd-web').addEventListener('click', function (e) { var p = K.at(this, e), best = 14, hit = -1; spots.forEach(function (s) { var a = s[0], b = s[1], dx = b[0] - a[0], dy = b[1] - a[1], t = K.clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy), 0, 1), d = Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]); if (d < best) { best = d; hit = s[2]; } }); if (hit >= 0) { pick = hit; show(); } });

  // ---------- 4. walking downhill ----------
  var camB = K.camera({ az: 0.7, el: 0.56, zoom: 1.06, mid: 0.5 }), heat = K.ramp(['#8f9df0', '#c0a8ea', '#f5b1c4', '#ffc49f', '#ffe9b0']);
  var hillBoard = K.board($('bd-hill'), function (ctx, W, H) {
    if (!T) return; if (!surf) { K.text(ctx, 'Working out the landscape…', W / 2, H / 2, { align: 'center' }); return; }
    var G = surf.G, top = surf.top, high = function (v) { return 1.15 * Math.pow(K.clamp(v / top, 0, 1), 0.8); }, see = K.view(camB, W, H), pts = [], i, j;
    for (j = 0; j < SIDE; j++) for (i = 0; i < SIDE; i++) pts.push(see(2 * i / (SIDE - 1) - 1, 2 * j / (SIDE - 1) - 1, high(surf.Z[j * SIDE + i])));
    K.mesh(ctx, pts, SIDE, SIDE, function (q) { var z = (surf.Z[q[0]] + surf.Z[q[1]] + surf.Z[q[2]] + surf.Z[q[3]]) / 4; return K.css(heat(Math.pow(K.clamp(z / top, 0, 1), 0.8)), 0.94); }, 'rgba(36,36,74,0.13)');
    var spot = function (t) { var p = G.path[t], a = (p[0] - G.mid[0]) / G.R[0], b = (p[1] - G.mid[1]) / G.R[1]; return [a, b, high(T.loss[t]) + 0.02]; }; ctx.lineWidth = 3; ctx.strokeStyle = C.ink; ctx.beginPath(); for (i = 0; i <= step; i++) { var q = spot(i), s = see(q[0], q[1], q[2]); ctx[i ? 'lineTo' : 'moveTo'](s[0], s[1]); } ctx.stroke();
    var me = spot(step), end = see(me[0], me[1], me[2]), g = [0, 0]; for (i = 0; i < slope.length; i++) { g[0] -= slope[i] * G.dirs[0][i]; g[1] -= slope[i] * G.dirs[1][i]; } g[0] /= G.R[0]; g[1] /= G.R[1]; var n = Math.hypot(g[0], g[1]);
    if (n > 1e-9) { var r = 0.34, a1 = me[0] + r * g[0] / n, b1 = me[1] + r * g[1] / n, tip = see(a1, b1, me[2] - 0.02), ang = Math.atan2(tip[1] - end[1], tip[0] - end[0]); ctx.lineWidth = 3; ctx.strokeStyle = C.redInk; ctx.beginPath(); ctx.moveTo(end[0], end[1]); ctx.lineTo(tip[0] - 8 * Math.cos(ang), tip[1] - 8 * Math.sin(ang)); ctx.stroke(); K.head(ctx, tip[0], tip[1], ang, 13, C.redInk); }
    var first = see.apply(null, spot(0)); K.dot(ctx, first[0], first[1], 4.5, '#fff', C.ink, 2); K.text(ctx, 'start', first[0] + 9, first[1] - 7, { color: C.ink, weight: 600 }); K.dot(ctx, end[0], end[1], 8, C.sun, C.ink, 2.4); K.text(ctx, 'height: the error', 8, 16, {});
  });
  K.turn($('bd-hill'), camB, function () { hillBoard.draw(); });

  // ---------- words and numbers ----------
  function show() {
    if (!T) return; var r = T.net.slope(T.w[step], data, slope), lost = T.lost && step === T.last, f = T.flow[step], n3 = function (v) { return (v < 0 ? '−' : '') + Math.abs(v).toFixed(3); }, fade = T.flow[0][0] / (T.flow[0][f.length - 1] || 1e-12);
    $('bd-t').value = step; root.querySelector('output[for="bd-t"]').textContent = step; flat.draw(); sheetBoard.draw(); web.draw(); hillBoard.draw();
    var say = 'After <strong>' + step + '</strong> steps the network is right about <strong>' + Math.round(100 * r[1]) + '%</strong> of the customers, with an error of ' + (r[0] < 0.005 ? 'nearly zero' : r[0].toFixed(2)) + '. ', done = step > 0.7 * (T.done ? T.last : STEPS);
    if (lost) say += 'The steps were so large that it jumped out of the valley for good. Make them smaller.';
    else if (kind === 'none') say += 'Without a bend, every layer only turns and stretches the sheet. It stays flat, however many layers you add, so the cut stays a straight line.';
    else if (done && r[1] < 0.9 && fade < 0.02) say += 'The message faded on the way back. At the start the first layer heard about 1/' + P.fmt(+(1 / fade).toPrecision(1)) + ' of what the last one heard, so it never learned to tell people apart. After the last layer everyone sits in nearly the same spot, and there is nothing to cut.';
    else if (done && r[1] < 0.9) say += 'It hasn’t found a shape that works. Try more neurons, another step size or another bend.';
    else if (done) say += 'The sheet is bent so that one flat cut now separates the two groups. Back on the plane, that cut is the curved line.';
    else say += 'Each step bends the sheet a little more.';
    root.querySelector('.c-words').innerHTML = say;
    var o = me.pick, w0 = T.w[step][o], g = slope[o], next = T.w[Math.min(T.last, step + 1)][o], eta = T.opt.rate;
    $('bd-one').innerHTML = o < 0 ? '' : '<b>One weight, followed</b> (the yellow line). It is <b>' + n3(w0) + '</b> and the error climbs with it at a rate of <b class="t-red">' + n3(g) + '</b>. ' + (T.done && step === T.last ? 'Training stops here.' : rule === 'plain' ? 'Next: ' + n3(w0) + ' − ' + eta + ' × (' + n3(g) + ') = <b>' + n3(next) + '</b>.' : 'Next: <b>' + n3(next) + '</b>, a step of ' + n3(next - w0) + (rule === 'momentum' ? ', which still carries the speed of the steps before.' : ', scaled by how steep this weight usually is.'));
    var net = T.net, awake = [], i, c, l; for (l = 1; l < net.depth; l++) awake.push(0); for (c = 0; c < N; c++) { net.run(T.w[step], data.x[2 * c], data.x[2 * c + 1]); for (l = 1; l < net.depth; l++) { var m = 0; for (i = 0; i < net.S[l]; i++) { var h = net.h[l][i], d = kind === 'sigmoid' ? h * (1 - h) : kind === 'tanh' ? 1 - h * h : kind === 'relu' ? (h > 0 ? 1 : 0) : 1; m += d; } awake[l - 1] += m / net.S[l] / N; } }
    $('bd-table').innerHTML = '<thead><tr><th scope="col">Layer</th><th scope="col">Weights</th><th scope="col">Average slope of the bend</th><th scope="col">Size of the message that arrives</th></tr></thead><tbody>' + f.map(function (v, k) { return '<tr><th scope="row">' + (k === net.depth - 1 ? 'The final cut' : 'Hidden layer ' + (k + 1)) + '</th><td>' + (net.off[k + 1] - net.off[k]) + '</td><td>' + (k === net.depth - 1 ? '' : awake[k].toFixed(2)) + '</td><td>' + (v >= 1e-4 ? v.toFixed(4) : v.toExponential(1).replace('e-', ' × 10^−').replace(/\^−(\d+)/, '<sup>−$1</sup>')) + '</td></tr>'; }).join('') + '</tbody>';
    root.dataset.ready = '1';
  }
  var speed = 0, play = K.player(root, $('bd-play'), function (dt) {
    clock += dt; if (bending) { bending = Math.min(1, bending + dt / 3.2); bend = bending; setBend(); if (bending >= 1) bending = 0; sheetBoard.draw(); }
    if (step < T.last) { speed += dt * (24 + 110 * step / STEPS); if (speed >= 1) { step = Math.min(T.last, step + Math.floor(speed)); speed = 0; show(); } else web.draw(); }
    else { web.draw(); if (performance.now() - (camA.touched || 0) > 4000 && !bending) { camA.az += dt * 0.12; sheetBoard.draw(); } }
  }, { words: ['Play', 'Pause'], click: function (on) { if (!on && T.done && step >= T.last) { step = 0; show(); } } });
  learn();
})();
