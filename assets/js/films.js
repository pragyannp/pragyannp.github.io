/* films.js: a small copy of the film recommendation project, which runs in the visitor's own browser. It knows 800 films.
   encoder-decoder   a few films go in, a position z among the segments comes out, and from it what is chosen next
   ALS               the member's half of a round: least squares for one person, with the films held fixed
   choice model      weighs the six opinions about every film; the prices then keep a film from being on every list
   The live figure (films-live.js) and the moving pictures of the vertical slides use it. Everything it has learnt is in
   films-data.js, which the project wrote with scripts/export_for_website.py. Nothing a visitor chooses leaves the page. */
(function () {
  'use strict';
  var D = window.PNP_FILMDATA, K = window.PNP_K, P = window.PNP; if (!D || !K) return;
  var N = D.films.length, G = D.pi.length, C = P.C;

  // ---------- the learnt numbers, one byte each ----------
  function bytes(s, Kind) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Kind(u.buffer); }
  function open(p) { var r = bytes(p.b, Int8Array), out = new Float64Array(r.length); for (var i = 0; i < r.length; i++) out[i] = r[i] * p.s[i % p.n]; return { a: out, n: p.n, rows: r.length / p.n }; }
  var M = {}; ['t0', 't1', 'v', 'cw', 'cb', 'b1', 'b2', 'bb', 'mw', 'mb', 'w', 'b', 'aw', 'ab', 'x', 'mu', 'var', 'q', 'pull', 'conf', 'lift', 'campaign', 'lately', 'price'].forEach(function (k) { M[k] = open(D[k]); });
  var partner = bytes(D.partner, Uint16Array), near = partner.length / N, community = bytes(D.community, Int8Array), loved = bytes(D.loved, Uint16Array), at = bytes(D.at, Int16Array);
  function row(m, i) { return m.a.subarray(i * m.n, (i + 1) * m.n); }
  function dot(a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
  function times(m, x, plus) { var out = new Float64Array(m.rows); for (var i = 0; i < m.rows; i++) out[i] = dot(row(m, i), x) + (plus ? plus.a[i] : 0); return out; }

  // ---------- the encoder: what somebody loved, and what not, becomes a position ----------
  function encode(yes, no) {
    var bag = new Float64Array(M.v.n), size = [Math.log(1 + yes.length), Math.log(1 + no.length)];
    [[yes, M.t0], [no, M.t1]].forEach(function (p) { p[0].forEach(function (f) { var t = row(p[1], f); for (var i = 0; i < bag.length; i++) bag[i] += t[i] / Math.sqrt(p[0].length + 1); }); });
    var h = times(M.v, bag); for (var i = 0; i < h.length; i++) h[i] = Math.tanh(h[i] + size[0] * M.cw.a[i] + size[1] * M.cw.a[M.cw.n + i] + M.cb.a[i]);
    var g = new Float64Array(M.b1.n); for (i = 0; i < h.length; i++) for (var j = 0; j < g.length; j++) g[j] += h[i] * M.b1.a[i * g.length + j];
    return times(M.mw, times(M.b2, g, M.bb).map(Math.tanh), M.mb);
  }
  // how much of a person belongs to every segment: the rule of Bayes on the bells of the mixture
  function shares(z) {
    var v = D.pi.map(function (p, k) { var m = row(M.mu, k), w = row(M['var'], 0), s = Math.log(p); for (var i = 0; i < z.length; i++) s -= 0.5 * (w[i] + (z[i] - m[i]) * (z[i] - m[i]) / Math.exp(w[i])); return s; });
    var top = Math.max.apply(null, v), e = v.map(function (x) { return Math.exp(x - top); }), sum = e.reduce(function (a, b) { return a + b; }, 0); return e.map(function (x) { return x / sum; });
  }
  // the member's half of an ALS round: (Q'Q + lambda n I) p = Q'(r - mean - b_i), with 4.5 stars for a loved film and 2 for the others
  function als(yes, no) {
    var all = yes.concat(no), n = M.q.n, A = new Float64Array(n * n), b = new Float64Array(n);
    all.forEach(function (f, k) { var q = Array.prototype.slice.call(row(M.q, f)), e = (k < yes.length ? 4.5 : 2) - D.mean - q[n - 1]; q[n - 1] = 1; for (var i = 0; i < n; i++) { b[i] += q[i] * e; for (var j = 0; j < n; j++) A[i * n + j] += q[i] * q[j]; } });
    if (!all.length) return b; for (var i = 0; i < n; i++) A[i * n + i] += D.ridge * all.length;
    return K.solve(A, b, n);
  }

  /* Everything about one person. limit: the place in D.limits, or -1 for none. */
  function ask(yes, no, limit, count) {
    var z = encode(yes, no), part = shares(z), p = als(yes, no), n = M.q.n, out = [], x = [0, 1, 2, 3, 4, 5].map(function () { return new Float64Array(N); }), known = {}, i, k;
    yes.concat(no).forEach(function (f) { known[f] = 1; });
    var a = times(M.aw, z, M.ab), of = new Float64Array(N), from = new Int16Array(N).fill(-1), best = new Float64Array(N), visits = D.size.map(function () { return 0; });
    yes.forEach(function (f) { for (var j = 0; j < near; j++) { var t = partner[f * near + j], v = M.pull.a[f * near + j]; of[t] += v; if (v > best[t]) { best[t] = v; from[t] = f; } } visits[(community[f] + D.size.length) % D.size.length]++; });
    var often = D.size.map(function (s, c) { return c === D.size.length - 1 ? 0 : Math.log((visits[c] + 5 * s) / (yes.length + 5) / s); });
    for (i = 0; i < N; i++) {
      x[0][i] = dot(row(M.w, i), z) + M.b.a[i] + dot(row(M.x, i), a);
      var q = row(M.q, i), s = D.mean + p[n - 1] + q[n - 1]; for (k = 0; k < n - 1; k++) s += q[k] * p[k]; x[1][i] = s;
      x[2][i] = of[i] / Math.sqrt(Math.max(1, yes.length)); x[3][i] = often[(community[i] + often.length) % often.length]; x[4][i] = dot(row(M.campaign, i), part); x[5][i] = M.lately.a[i];
    }
    var v = new Float64Array(N), top = -Infinity, sum = 0; for (i = 0; i < N; i++) { for (k = 0; k < 6; k++) v[i] += D.weight[k] * x[k][i]; if (!known[i] && v[i] > top) top = v[i]; }
    for (i = 0; i < N; i++) if (!known[i]) sum += Math.exp(v[i] - top); sum = Math.log(sum) + top + D.rest;
    var usual = x.map(function (c) { return c.reduce(function (a, b) { return a + b; }, 0) / N; });
    for (i = 0; i < N; i++) if (!known[i]) { var c = 1 / (1 + Math.exp(-(D.sure[0] + D.sure[1] * (v[i] - sum) + D.sure[2] * Math.log(1 + yes.length)))); out.push({ film: i, chance: c, worth: c - (limit >= 0 ? M.price.a[i * M.price.n + limit] : 0), stars: x[1][i], from: from[i], pull: best[i], adds: x.map(function (c, k) { return D.weight[k] * (c[i] - usual[k]); }) }); }
    out.sort(function (a, b) { return b.worth - a.worth; });
    return { z: z, part: function (f) { return v[f] - sum; }, shares: part, segment: part.indexOf(Math.max.apply(null, part)), list: out.slice(0, count || 10), flat: flat(z) };
  }
  /* Which of the loved films speaks most for each recommendation: the model is asked again without it, and what the
     recommendation loses is the answer. The project's recommender.py does the same. Only the last twelve films are tried. */
  function reasons(yes, no, said) {
    var last = yes.slice(-12).map(function (f) { return [f, ask(yes.filter(function (g) { return g !== f; }), no, -1, 1)]; });
    return said.list.map(function (r) { var best = { film: -1, adds: 0 }, whole = said.part(r.film); last.forEach(function (l) { var d = whole - l[1].part(r.film); if (d > best.adds) best = { film: l[0], adds: d }; }); return best; });
  }
  function flat(z) { return D.flat.to.map(function (t) { var s = 0; for (var i = 0; i < z.length; i++) s += t[i] * (z[i] - D.flat.middle[i]); return s; }); } // the two directions in which the segments differ most
  var find = {}; D.films.forEach(function (f, i) { find[f[0].toLowerCase()] = i; });
  var F = {
    N: N, ask: ask, reasons: reasons, community: community, partner: partner, near: near, loved: loved, M: M, title: function (i) { return D.films[i][0]; }, year: function (i) { return D.films[i][1]; }, find: function (t) { t = find[t.toLowerCase()]; return t === undefined ? -1 : t; },
    place: function (w, h, m) { var out = []; for (var i = 0; i < N; i++) out.push([m + at[2 * i] / 1000 * (w - 2 * m), m + at[2 * i + 1] / 1000 * (h - 2 * m)]); return out; },
    TONE: ['#6474e5', '#e06a50', '#2b9b88', '#b98a1f', '#a45bb0', '#3b8fc4', '#8a8f3a', '#c4577f'],
    hue: function (c) { return F.TONE[(c * 5) % 8]; }, // two communities may share a colour, so they carry their names too
    // the bells of the segments in a box of w by h: middles, half axes, and a function that places a position
    bells: function (w, h, m) {
      var r = 1.15, x = [], y = []; D.flat.at.forEach(function (c, k) { var s = D.flat.wide; x.push(c[0] - r * s[0], c[0] + r * s[0]); y.push(c[1] - r * s[1], c[1] + r * s[1]); });
      var x0 = Math.min.apply(null, x), x1 = Math.max.apply(null, x), y0 = Math.min.apply(null, y), y1 = Math.max.apply(null, y), a = (w - 2 * m) / (x1 - x0), b = (h - 2 * m) / (y1 - y0), to = function (p) { return [K.clamp(m + (p[0] - x0) * a, 9, w - 9), K.clamp(h - m - (p[1] - y0) * b, 9, h - 9)]; };
      return { to: to, at: D.flat.at.map(function (c, k) { var q = to(c); return [q[0], q[1], D.flat.wide[0] * a, D.flat.wide[1] * b]; }) };
    },
    // draws them, the chosen ones stronger, each with its name
    draw: function (ctx, B, w, how) {
      B.at.forEach(function (c, k) { var s = how.strong ? how.strong[k] : 0; for (var r = 1; r > 0.2; r -= 0.3) { ctx.globalAlpha = 0.07 + 0.16 * s; ctx.fillStyle = F.TONE[k % 8]; ctx.beginPath(); ctx.ellipse(c[0], c[1], c[2] * r, c[3] * r, 0, 0, 6.2832); ctx.fill(); } }); ctx.globalAlpha = 1;
      if (how.names === false) return; var taken = [], px = how.size || 13.5; ctx.font = K.font(px, 640);
      B.at.map(function (c, k) { return [c, k]; }).sort(function (a, b) { return a[0][1] - b[0][1]; }).forEach(function (q) {
        var t = D.segments[q[1]].name, l = ctx.measureText(t).width / 2, x = K.clamp(q[0][0], l + 4, w - l - 4), y = q[0][1]; while (taken.some(function (o) { return Math.abs(o[0] - x) < o[2] + l + 6 && Math.abs(o[1] - y) < px + 4; })) y += 4;
        taken.push([x, y, l]); ctx.globalAlpha = how.strong ? 0.55 + 0.45 * Math.min(1, 2 * how.strong[q[1]]) : 1; K.text(ctx, t, x, y, { size: px, weight: 640, align: 'center', base: 'middle', color: C.ink }); ctx.globalAlpha = 1;
      });
    }
  };
  window.PNP_FILM = F;

  // the names of the largest communities, each in the middle of its films and never on top of another
  var seats = {};
  F.names = function (ctx, Q, w, h, alpha, most, px, only) {
    var key = [Math.round(w), Math.round(h), most, px].join(), list = seats[key]; ctx.font = K.font(px, 680);
    if (!list) {
      list = seats[key] = []; D.communities.map(function (c) { var x = [], y = []; for (var i = 0; i < N; i++) if (community[i] === c.id) { x.push(Q[i][0]); y.push(Q[i][1]); } return { c: c, x: x, y: y }; }).filter(function (c) { return c.x.length > 7; }).sort(function (a, b) { return b.x.length - a.x.length; }).slice(0, most).forEach(function (c) {
        var mid = function (v) { return v.slice().sort(function (a, b) { return a - b; })[v.length >> 1]; }, l = ctx.measureText(c.c.name).width / 2, X = K.clamp(mid(c.x), l + 6, w - l - 6), Y = mid(c.y), best = null, cost = Infinity;
        for (var dy = -70; dy <= 70; dy += 5) for (var dx = -60; dx <= 60; dx += 15) { var x = K.clamp(X + dx, l + 6, w - l - 6), y = K.clamp(Y + dy, px, h - px); if (list.some(function (o) { return Math.abs(o.x - x) < o.l + l + 8 && Math.abs(o.y - y) < px + 7; })) continue; var e = Math.abs(dy) + Math.abs(x - X); if (e < cost) { cost = e; best = [x, y]; } }
        if (best) list.push({ id: c.c.id, name: c.c.name, x: best[0], y: best[1], l: l });
      });
    }
    ctx.save(); list.forEach(function (o) { if (only !== undefined && only !== null && o.id !== only) return; ctx.globalAlpha = 0.86 * alpha; ctx.fillStyle = '#fff'; ctx.fillRect(o.x - o.l - 4, o.y - px * 0.72, 2 * o.l + 8, px * 1.4); ctx.globalAlpha = alpha; K.text(ctx, o.name, o.x, o.y + 0.5, { size: px, weight: 680, align: 'center', base: 'middle', color: C.ink }); }); ctx.restore();
  };

  // ---------- the films of the slides (stages.js plays them) ----------
  window.PNP_FILMS = window.PNP_FILMS || {};
  var kept = new Map();
  function show(name, len, make) { // one canvas, painted as a function of the time that has passed; still, it shows the end
    var get = function (cv) { if (!kept.has(cv)) { var f = { t: len }, paint = make(); f.board = K.board(cv, function (ctx, w, h) { paint(ctx, w, h, f.t); }); f.board.size(); kept.set(cv, f); } return kept.get(cv); };
    window.PNP_FILMS[name] = function (cv) { var f = get(cv); return { len: len, at: function (t) { f.t = t; f.board.draw(); }, end: function () { f.t = len; f.board.draw(); } }; };
    [].slice.call(document.querySelectorAll('canvas[data-play="' + name + '"]')).forEach(get);
  }
  var cut = function (ctx, t, w) { if (ctx.measureText(t).width <= w) return t; while (t.length > 4 && ctx.measureText(t + '…').width > w) t = t.slice(0, -1); return t.replace(/[ :,]+$/, '') + '…'; };
  var span = function (t, a, b) { return K.ease((t - a) / (b - a)); };

  // The films somebody loved go in one by one, the position moves with each of them, and then the next films come out
  show('position', 8.3, function () {
    var likes = D.example.map(F.find).filter(function (i) { return i >= 0; }), after = likes.map(function (_, k) { return ask(likes.slice(0, k + 1), [], -1, 10); }), first = ask([], [], -1), last = after[after.length - 1];
    return function (ctx, w, h, t) { // from top to bottom: the past, the space of the encoder-decoder, the next films
      var slim = w < 520, px = slim ? 12.5 : 14, cols = 2, line = slim ? 21 : 24, wide = w / cols, rows = Math.ceil(likes.length / cols), many = slim ? 6 : 10, under = Math.ceil(many / cols), top = 20 + line * rows, low = h - 22 - line * under, box = [0, top + 4, w, low - top - 14];
      var B = F.bells(box[2], box[3], slim ? 8 : 12), step = 0.85, k = Math.min(likes.length, Math.floor(t / step)), u = k < likes.length ? span(t - k * step, 0.35, step) : 1, from = k ? after[k - 1] : first, to = k < likes.length ? after[k] : last, a = B.to(from.flat), b = B.to(to.flat), me = [box[0] + a[0] + (b[0] - a[0]) * u, box[1] + a[1] + (b[1] - a[1]) * u];
      var spot = function (i, y0) { return [wide * (i % cols), y0 + line * Math.floor(i / cols)]; };
      ctx.save(); ctx.translate(box[0], box[1]); F.draw(ctx, B, box[2], { size: slim ? 11.5 : 13, strong: from.shares.map(function (s, i) { return s + (to.shares[i] - s) * u; }) }); ctx.restore();
      K.text(ctx, 'Loved until now', 0, 11, { size: 13, weight: 700 });
      likes.forEach(function (f, i) {
        var q = spot(i, 30), v = span(t, i * step, i * step + 0.35), go = K.clamp((t - i * step - 0.1) / 0.5, 0, 1); ctx.font = K.font(px, 600); ctx.globalAlpha = 0.25 + 0.75 * v; K.dot(ctx, q[0] + 5, q[1], 4.5, C.blueMark); K.text(ctx, cut(ctx, F.title(f), wide - 24), q[0] + 15, q[1] + 0.5, { size: px, weight: 600, base: 'middle', color: C.ink });
        if (go > 0 && go < 1) { var e = K.ease(go); ctx.globalAlpha = 0.85; K.dot(ctx, q[0] + 5 + (me[0] - q[0] - 5) * e, q[1] + (me[1] - q[1]) * e, 4.5, C.blueMark); } ctx.globalAlpha = 1;
      });
      var out = likes.length * step + 0.5, y0 = low + 24; K.dot(ctx, me[0], me[1], 9, C.ink, '#fff', 2.5);
      ctx.globalAlpha = 0.25 + 0.75 * span(t, out - 0.4, out); K.text(ctx, slim ? 'The next films' : 'The next ten films', 0, low + 5, { size: 13, weight: 700 }); ctx.globalAlpha = 1;
      last.list.slice(0, many).forEach(function (f, i) {
        var q = spot(i, y0), go = K.clamp((t - out - 0.33 * i) / 0.5, 0, 1), e = K.ease(go), v = span(go, 0.6, 1); if (go > 0 && go < 1) K.dot(ctx, me[0] + (q[0] + 5 - me[0]) * e, me[1] + (q[1] - me[1]) * e, 4.5, C.redMark);
        ctx.globalAlpha = v; K.dot(ctx, q[0] + 5, q[1], 4.5, C.redMark); ctx.font = K.font(px, 600); K.text(ctx, cut(ctx, F.title(f.film), wide - 24), q[0] + 15, q[1] + 0.5, { size: px, weight: 600, base: 'middle', color: C.ink }); ctx.globalAlpha = 1;
      });
    };
  });

  // Five members and six films, an example with invented stars. ALS really solves it here, one side after the other, and then draws the links that were missing
  show('links', 8.5, function () {
    var R = [[5, 4, 0, 1, 0, 2], [4, 0, 5, 0, 1, 0], [0, 1, 2, 5, 4, 0], [1, 0, 0, 4, 0, 5], [5, 5, 0, 0, 2, 0]], m = 5, n = 6, d = 2, lam = 0.05, mean = 0, c = 0, i, j, seed = 5, u = function () { seed = seed * 48271 % 2147483647; return seed / 2147483647 - 0.5; };
    R.forEach(function (r) { r.forEach(function (v) { if (v) { mean += v; c++; } }); }); mean /= c;
    var p = R.map(function () { return [0, 0]; }), q = R[0].map(function () { return [u(), u()]; }), path = [];
    var fit = function (X, Y, get) { X.forEach(function (_, a) { var A = [0, 0, 0, 0], b = [0, 0], k = 0; Y.forEach(function (y, o) { var v = get(a, o); if (!v) return; k++; v -= mean; A[0] += y[0] * y[0]; A[1] += y[0] * y[1]; A[3] += y[1] * y[1]; b[0] += y[0] * v; b[1] += y[1] * v; }); A[0] += lam * k; A[3] += lam * k; A[2] = A[1]; var z = A[0] * A[3] - A[1] * A[2]; X[a] = [(A[3] * b[0] - A[1] * b[1]) / z, (A[0] * b[1] - A[2] * b[0]) / z]; }); };
    var miss = function () { var s = 0; R.forEach(function (r, a) { r.forEach(function (v, b) { if (v) s += Math.pow(v - mean - p[a][0] * q[b][0] - p[a][1] * q[b][1], 2); }); }); return Math.sqrt(s / c); };
    for (i = 0; i < 6; i++) { fit(p, q, function (a, b) { return R[a][b]; }); path.push(miss()); fit(q, p, function (a, b) { return R[b][a]; }); path.push(miss()); }
    var guess = []; R.forEach(function (r, a) { r.forEach(function (v, b) { if (!v) guess.push([a, b, K.clamp(mean + p[a][0] * q[b][0] + p[a][1] * q[b][1], 1, 5)]); }); }); guess = guess.filter(function (g) { return g[2] > 3.6; }).sort(function (a, b) { return b[2] - a[2]; }).slice(0, 5);
    return function (ctx, w, h, t) {
      var x0 = Math.max(76, w * 0.17), x1 = w - x0, top = 40, low = h - 78, Y = function (k, of) { return top + (low - top) * (k + 0.5) / of; }, half = Math.floor((t - 1.8) / 0.42), left = half >= 0 && half < 12 && half % 2 === 0, right = half >= 0 && half < 12 && half % 2 === 1;
      K.text(ctx, 'Members', x0, 16, { size: 13.5, weight: 640, align: 'center' }); K.text(ctx, 'Films', x1, 16, { size: 13.5, weight: 640, align: 'center' });
      R.forEach(function (r, a) { r.forEach(function (v, b) { if (!v) return; var s = span(t, 0.05 * (a * n + b), 0.05 * (a * n + b) + 0.4); if (!s) return; ctx.strokeStyle = v > 3 ? C.blueMark : C.greyMark; ctx.globalAlpha = v > 3 ? 0.8 : 0.55; ctx.lineWidth = 0.6 + v * 0.75; ctx.beginPath(); ctx.moveTo(x0, Y(a, m)); ctx.lineTo(x0 + (x1 - x0) * s, Y(a, m) + (Y(b, n) - Y(a, m)) * s); ctx.stroke(); }); }); ctx.globalAlpha = 1;
      guess.forEach(function (g, k) { var s = span(t, 7 + 0.35 * k, 7.6 + 0.35 * k); if (!s) return; ctx.strokeStyle = C.redMark; ctx.lineWidth = 3; ctx.setLineDash([2, 7]); var ya = Y(g[0], m), yb = Y(g[1], n); ctx.beginPath(); ctx.moveTo(x0, ya); ctx.lineTo(x0 + (x1 - x0) * s, ya + (yb - ya) * s); ctx.stroke(); ctx.setLineDash([]); if (s < 1) return; var f = 0.3 + 0.13 * (k % 4), X = x0 + (x1 - x0) * f, Z = ya + (yb - ya) * f; K.round(ctx, X - 17, Z - 11, 34, 22, 0); ctx.fillStyle = '#fff'; ctx.fill(); K.text(ctx, g[2].toFixed(1), X, Z + 1, { size: 14, weight: 700, align: 'center', base: 'middle', color: C.redInk }); });
      var node = function (x, y, on, s, solid) { K.dot(ctx, x, y, on ? 17 : 14, on ? C.sun : '#fff', C.ink, 2); K.text(ctx, s, x, y + 1, { size: 13, weight: 700, align: 'center', base: 'middle', color: C.ink }); };
      for (i = 0; i < m; i++) node(x0, Y(i, m), left, 'ABCDE'[i]); for (j = 0; j < n; j++) node(x1, Y(j, n), right, String(j + 1));
      if (half >= 0) { var now = Math.min(11, half), say = half < 12 ? (left ? 'Films are fixed, members are solved' : 'Members are fixed, films are solved') : 'The missing links appear, with the stars they would get'; K.text(ctx, say, w / 2, h - 36, { size: w < 420 ? 13 : 15, weight: 640, align: 'center', color: C.ink }); K.text(ctx, 'Error after ' + (now + 1) + ' half rounds, ' + path[now].toFixed(2) + ' stars', w / 2, h - 13, { size: 13.5, align: 'center' }); }
    };
  });

  // Every film is linked to every other at first. Only the pairs that chance can't explain stay, and the films find their communities
  show('thinning', 7.1, function () {
    var seed = 11, u = function () { seed = seed * 48271 % 2147483647; return seed / 2147483647; }, start = [], all = [], stay = [];
    for (var i = 0; i < N; i++) { var a = 6.2832 * u(), r = Math.sqrt(u()); start.push([0.5 + 0.44 * r * Math.cos(a), 0.5 + 0.44 * r * Math.sin(a)]); }
    for (i = 0; i < 2600; i++) all.push([Math.floor(u() * N), Math.floor(u() * N), u()]);
    for (i = 0; i < N; i++) for (var j = 0; j < 5; j++) if (M.pull.a[i * near + j] > 0) stay.push([i, partner[i * near + j]]);
    return function (ctx, w, h, t) {
      var go = span(t, 3, 6), Q = F.place(w, h, 14), at = start.map(function (s, i) { return [s[0] * w + (Q[i][0] - s[0] * w) * go, s[1] * h + (Q[i][1] - s[1] * h) * go]; }), full = span(t, 0, 0.8), drop = K.clamp((t - 1.1) / 2.2, 0, 1);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 0.6; ctx.globalAlpha = 0.17 * full; ctx.beginPath(); all.forEach(function (l) { if (l[2] < drop) return; ctx.moveTo(at[l[0]][0], at[l[0]][1]); ctx.lineTo(at[l[1]][0], at[l[1]][1]); }); ctx.stroke();
      ctx.strokeStyle = C.blueMark; ctx.lineWidth = 0.9; ctx.globalAlpha = 0.3 * span(t, 1.6, 3.4); ctx.beginPath(); stay.forEach(function (l) { ctx.moveTo(at[l[0]][0], at[l[0]][1]); ctx.lineTo(at[l[1]][0], at[l[1]][1]); }); ctx.stroke(); ctx.globalAlpha = 1;
      for (i = 0; i < N; i++) K.dot(ctx, at[i][0], at[i][1], 1.8 + Math.sqrt(loved[i] / 100) * 0.27, C.blueMark, '#fff', 0.7);
      if (go) { ctx.globalAlpha = go; for (i = 0; i < N; i++) if (community[i] >= 0) K.dot(ctx, at[i][0], at[i][1], 1.8 + Math.sqrt(loved[i] / 100) * 0.27, F.hue(community[i]), '#fff', 0.7); ctx.globalAlpha = 1; } // each community in its own colour
      F.names(ctx, Q, w, h, span(t, 6, 7), w < 480 ? 7 : 14, w < 480 ? 11.5 : 13);
    };
  });

  // First the evals of the project (reports/evals.csv), one after the other, and then the plan of the A/B test: a crowd is divided at random and compared after eight weeks
  show('release', 8.2, function () {
    var evals = [['Better than the popular list', '+14.2 points'], ['The encoder-decoder adds to it', '+5.6 points'], ['The highest chances are kept', '2.0 points off'], ['Short and long histories gain', '+8.2 points'], ['No film crowds out the others', '5.0% of lists'], ['Still better with that limit', '+10.4 points'], ['Questions help new members', '−0.5 points']];
    var seed = 23, u = function () { seed = seed * 48271 % 2147483647; return seed / 2147483647; }, crowd = [], n = 64, i; for (i = 0; i < n; i++) crowd.push([u(), u(), u()]);
    crowd.map(function (c, k) { return [c[2], k]; }).sort(function (a, b) { return a[0] - b[0]; }).forEach(function (c, place) { crowd[c[1]].push(place < n / 2 ? 0 : 1, place % (n / 2)); }); // drawn at random: one half goes to A, the other to B
    return function (ctx, w, h, t) {
      var slim = w < 460, px = slim ? 12.5 : 14.5, line = Math.min(30, (h * 0.5) / 7), top = line * 0.6;
      evals.forEach(function (e, k) {
        var v = span(t, 0.38 * k, 0.38 * k + 0.35), y = top + line * k, no = k === 6; ctx.globalAlpha = 0.25 + 0.75 * v; K.dot(ctx, 9, y, 8 * (0.5 + 0.5 * v), no ? C.redMark : C.greenMark);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); if (no) { ctx.moveTo(6, y - 3); ctx.lineTo(12, y + 3); ctx.moveTo(12, y - 3); ctx.lineTo(6, y + 3); } else { ctx.moveTo(5.2, y + 0.2); ctx.lineTo(8, y + 3); ctx.lineTo(12.8, y - 3); } ctx.globalAlpha = v; ctx.stroke(); ctx.globalAlpha = 0.25 + 0.75 * v;
        K.text(ctx, e[0], 26, y + 0.5, { size: px, weight: 600, base: 'middle', color: C.ink }); K.text(ctx, e[1], w, y + 0.5, { size: px, weight: 700, base: 'middle', align: 'right', color: no ? C.redInk : C.ink }); ctx.globalAlpha = 1;
      });
      var y1 = top + line * 7 + 12, low = h - 48, cols = 8, rows = 4, half = w / 2, pad = 10, gx = (half - 2 * pad - 24) / (cols - 1), y2 = y1 + 40, gy = Math.min(38, (low - 26 - y2) / (rows - 1)), go = span(t, 3.9, 5.4), said = span(t, 4.9, 5.5);
      ['A keeps the popular list', 'B gets their own ten'].forEach(function (s, g) { ctx.globalAlpha = said; K.text(ctx, slim ? s.replace('keeps the', 'the').replace('gets their', 'their') : s, half * g + pad + (g ? 12 : 0), y1 + 14, { size: px, weight: 700, color: g ? C.redInk : C.blueInk }); ctx.globalAlpha = 1; });
      crowd.forEach(function (c, k) {
        var v = span(t, 2.9 + 0.008 * k, 3.3 + 0.008 * k), x0 = w * (0.28 + 0.44 * c[0]), z0 = y2 + (rows - 1) * gy * c[1], g = c[3], at = c[4], x = half * g + pad + (g ? 12 : 0) + 6 + gx * (at % cols), z = y2 + gy * Math.floor(at / cols); if (!v) return;
        ctx.globalAlpha = v; K.dot(ctx, x0 + (x - x0) * go, z0 + (z - z0) * go, slim ? 5 : 8, go < 0.5 ? C.greyMark : g ? C.redMark : C.blueMark, '#fff', 1.2); ctx.globalAlpha = 1;
      });
      var a = span(t, 5.4, 5.8), run = K.clamp((t - 5.7) / 1.9, 0, 1), x9 = w - 12, yb = h - 27; if (!a) return; ctx.globalAlpha = a; ctx.lineWidth = 3; ctx.strokeStyle = C.greyMark; ctx.beginPath(); ctx.moveTo(10, yb); ctx.lineTo(x9, yb); ctx.stroke(); ctx.strokeStyle = C.ink; ctx.beginPath(); ctx.moveTo(10, yb); ctx.lineTo(10 + (x9 - 10) * run, yb); ctx.stroke();
      for (i = 0; i <= 8; i++) K.dot(ctx, 10 + (x9 - 10) * i / 8, yb, i === 8 ? 8 : 4, run >= i / 8 ? (i === 8 ? C.sun : C.ink) : '#fff', run >= i / 8 ? C.ink : C.greyMark, 2);
      K.text(ctx, 'Eight weeks', 4, h - 5, { size: px - 1, weight: 600 }); ctx.globalAlpha = span(t, 7.4, 7.9); K.text(ctx, 'and only here the result is read', w, h - 5, { size: px - 1, weight: 700, align: 'right', color: C.ink }); ctx.globalAlpha = 1;
    };
  });
})();
