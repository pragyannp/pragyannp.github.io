/* lab-efficiency.js: who gets the most from the least.
   one    data envelopment analysis with one input and one output, input-oriented. Constant returns: the best
          ratio y/x. Variable returns: the upper hull of the branches, with free disposal (Banker, Charnes, Cooper 1984)
   two    Farrell's diagram (1957): two inputs per unit of output. Technical x allocative = cost efficiency
   noise  stochastic frontier ln y = a + b ln x + v - u, v ~ N(0, sv^2), u ~ |N(0, su^2)|, by maximum likelihood
          (Aigner, Lovell, Schmidt 1977), each branch's efficiency as E[exp(-u) | e] (Battese, Coelli 1988)
   years  Malmquist index from the four distances, split into catching up and moving the frontier (Fare et al. 1994) */
(function () {
  'use strict';
  var P = window.PNP;

  // ---------- the mathematics (no page needed) ----------
  // Upper hull of (x, y), from the smallest input to the largest output
  function hull(pts) {
    var s = pts.slice().sort(function (a, b) { return a.x - b.x || b.y - a.y; }), h = [];
    s.forEach(function (p) {
      if (h.length && p.y <= h[h.length - 1].y) return;
      while (h.length > 1) { var a = h[h.length - 2], b = h[h.length - 1]; if ((b.y - a.y) * (p.x - a.x) <= (p.y - a.y) * (b.x - a.x)) h.pop(); else break; }
      h.push(p);
    });
    return h;
  }
  // Least input that still gives y, and the branches that show it can be done
  function least(h, y) {
    if (y <= h[0].y) return { x: h[0].x, peers: [[h[0], 1]] };
    for (var i = 1; i < h.length; i++) if (y <= h[i].y + 1e-12) { var a = h[i - 1], b = h[i], w = (y - a.y) / (b.y - a.y); return { x: a.x + w * (b.x - a.x), peers: w > 1 - 1e-9 ? [[b, 1]] : [[a, 1 - w], [b, w]] }; }
    return { x: NaN, peers: [] };
  }
  function oneInput(pts) {
    var h = hull(pts), best = Math.max.apply(null, pts.map(function (p) { return p.y / p.x; }));
    return { hull: h, best: best, at: pts.map(function (p) { var v = least(h, p.y), c = p.y / best; return { vrs: v.x / p.x, crs: c / p.x, scale: c / v.x, peers: v.peers }; }) };
  }
  // Lower-left hull of input use (a, b) per unit of output, with free disposal
  function isoquant(pts) {
    var s = pts.slice().sort(function (p, q) { return p.a - q.a || p.b - q.b; }), h = [];
    s.forEach(function (p) {
      if (h.length && p.b >= h[h.length - 1].b) return;
      while (h.length > 1) { var u = h[h.length - 2], v = h[h.length - 1]; if ((v.b - u.b) * (p.a - u.a) >= (p.b - u.b) * (v.a - u.a)) h.pop(); else break; }
      h.push(p);
    });
    return h;
  }
  // Share of its inputs a branch at (a, b) would need on that frontier. Above 1 means it lies beyond the frontier.
  function radial(h, p) {
    var t = h[0].a / p.a, i; if (p.b * t >= h[0].b - 1e-12) return t; // the ray meets the upright edge
    for (i = 1; i < h.length; i++) { var u = h[i - 1], v = h[i], da = v.a - u.a, db = v.b - u.b, k = (u.a * db - u.b * da) / (p.a * db - p.b * da), q = (k * p.a - u.a) / da; if (q >= -1e-9 && q <= 1 + 1e-9) return k; }
    return h[h.length - 1].b / p.b;
  }
  function farrell(pts, w) { // w: price of a when b costs 1
    var h = isoquant(pts), c = Math.min.apply(null, h.map(function (p) { return w * p.a + p.b; }));
    return { hull: h, cost: c, at: pts.map(function (p) { var te = radial(h, p), ce = c / (w * p.a + p.b); return { te: te, ce: ce, ae: ce / te }; }) };
  }
  function malmquist(p0, p1) {
    var h0 = isoquant(p0), h1 = isoquant(p1);
    return { h0: h0, h1: h1, at: p0.map(function (a, i) { var b = p1[i], d00 = radial(h0, a), d01 = radial(h0, b), d10 = radial(h1, a), d11 = radial(h1, b); return { m: Math.sqrt(d01 / d00 * d11 / d10), catchup: d11 / d00, frontier: Math.sqrt(d01 / d11 * d00 / d10), before: d00, after: d11 }; }) };
  }
  // Log of the normal distribution function; far in the tail by its continued fraction
  var lnPhi = function (z) { if (z > -2.5) return Math.log(P.Phi(z)); var x = -z, d = x; for (var k = 28; k > 0; k--) d = x + k / d; return -z * z / 2 - 0.9189385332046727 - Math.log(d); };
  function simplex(f, x0, step) { // Nelder and Mead, 1965
    var n = x0.length, S = [x0.slice()], i, t; for (i = 0; i < n; i++) { var p = x0.slice(); p[i] += step[i]; S.push(p); } S = S.map(function (p) { return { p: p, f: f(p) }; });
    var order = function () { S.sort(function (a, b) { return a.f - b.f; }); };
    for (t = 0; t < 900; t++) {
      order(); if (Math.abs(S[n].f - S[0].f) < 1e-10 && t > 60) break;
      var c = x0.map(function (_, j) { var s = 0; for (var k = 0; k < n; k++) s += S[k].p[j]; return s / n; }), go = function (r) { var q = c.map(function (v, j) { return v + r * (v - S[n].p[j]); }); return { p: q, f: f(q) }; }, r = go(1);
      if (r.f < S[0].f) { var e = go(2); S[n] = e.f < r.f ? e : r; } else if (r.f < S[n - 1].f) S[n] = r;
      else { var m = go(r.f < S[n].f ? 0.5 : -0.5); if (m.f < Math.min(r.f, S[n].f)) S[n] = m; else for (i = 1; i <= n; i++) { S[i].p = S[i].p.map(function (v, j) { return (v + S[0].p[j]) / 2; }); S[i].f = f(S[i].p); } }
    }
    order(); return S[0];
  }
  function frontier(X, Y) { // logs of input and output
    var n = X.length, mx = 0, my = 0, i; for (i = 0; i < n; i++) { mx += X[i] / n; my += Y[i] / n; } var sxx = 0, sxy = 0; for (i = 0; i < n; i++) { sxx += (X[i] - mx) * (X[i] - mx); sxy += (X[i] - mx) * (Y[i] - my); }
    var b = sxy / sxx, m2 = 0; for (i = 0; i < n; i++) { var e = Y[i] - my - b * (X[i] - mx); m2 += e * e / n; }
    var minus = function (q) { var s = Math.sqrt(Math.exp(2 * q[2]) + Math.exp(2 * q[3])), l = Math.exp(q[3] - q[2]), sum = 0; for (var k = 0; k < n; k++) { var r = (Y[k] - q[0] - q[1] * (X[k] - mx)) / s; sum += Math.log(2 / s) - 0.9189385332046727 - r * r / 2 + lnPhi(-r * l); } return -sum; };
    var sd = Math.sqrt(m2), best = null; [[0.8, 0.8], [0.35, 1.5], [1, 0.2]].forEach(function (g) { var r = simplex(minus, [my + 0.8 * g[1] * sd, b, Math.log(g[0] * sd), Math.log(g[1] * sd)], [0.1, 0.1, 0.4, 0.4]); r = simplex(minus, r.p, [0.02, 0.02, 0.2, 0.2]); if (!best || r.f < best.f) best = r; });
    var q = best.p, sv = Math.exp(q[2]), su = Math.exp(q[3]), s2 = sv * sv + su * su, ss = su * sv / Math.sqrt(s2);
    return { a: q[0] - q[1] * mx, b: q[1], sv: sv, su: su, ll: -best.f, eff: X.map(function (x, k) { var e = Y[k] - q[0] - q[1] * (x - mx), mu = -e * su * su / s2; return Math.exp(ss * ss / 2 - mu + lnPhi(mu / ss - ss) - lnPhi(mu / ss)); }) };
  }
  window.PNP_EFF = { hull: hull, oneInput: oneInput, isoquant: isoquant, radial: radial, farrell: farrell, malmquist: malmquist, frontier: frontier };

  // ---------- the figure ----------
  var root = document.querySelector('[data-live="efficiency"]'); if (!root) return;
  var C = P.C, $ = function (i) { return document.getElementById(i); }, NAMES = 'ABCDEFGHIJK'.split(''), mode = 'one', rts = 'v', seed = 1, pick = 4, one = [], two = [], gain = [], A0 = 2.5, B0 = 0.6, dragging = false, wait = 0;
  var pct = function (v) { return Math.round(100 * v) + '%'; }, changeOf = function (v) { var r = Math.round(100 * (v - 1)); return r === 0 ? 'no change' : (r > 0 ? '+' : '−') + Math.abs(r) + '%'; };
  function fresh() {
    var u = P.rng(seed * 97 + 5);
    one = NAMES.map(function (n, i) { var x = 6 + 3.5 * i + 3 * u(), f = 6.1 * x * Math.pow(x, 0.75) / (Math.pow(x, 0.75) + 9); return { n: n, x: x, y: f * (i % 4 === 1 ? 0.98 : 0.5 + 0.47 * u()) }; });
    two = NAMES.map(function (n, i) { var t = 0.16 + 0.68 * (i + u() * 0.6) / 11, waste = i % 4 === 1 ? 1 : 1 + 0.75 * u(), k = Math.pow(t / (1 - t), 0.55); return { n: n, a: 1.25 * k * waste, b: 1.25 / k * waste }; });
    gain = two.map(function () { return 0.5 + u(); }); pick = 4;
  }
  fresh();
  function later() { cancelAnimationFrame(wait); wait = requestAnimationFrame(show); }
  var two2 = function (v) { return v.toFixed(2); }, whole = function (v) { return v + '%'; };
  var price = P.slider('ef-p', function (v) { var r = Math.pow(2, v); return '× ' + r.toFixed(r >= 1 ? 1 : 2); }, later), su = P.slider('ef-u', two2, later), sv = P.slider('ef-v', two2, later), tech = P.slider('ef-t', whole, later), close = P.slider('ef-k', whole, later);
  P.segmented(root.querySelector('.kind'), function (v) { mode = v; show(); }); P.segmented($('ef-rts'), function (v) { rts = v; show(); });
  $('ef-new').addEventListener('click', function () { seed += 1; fresh(); show(); });

  var say = function (t) { root.querySelector('.c-words').innerHTML = t; }, key = function (list) { $('ef-key').innerHTML = list.map(function (k) { return '<span><i class="' + k[0] + '"></i>' + k[1] + '</span>'; }).join(''); };
  var put = function (g, x, y, cls, text) { var t = P.el('text', { x: x, y: y, class: cls }, g); t.textContent = text; return t; };
  function dot(f, x, y, name, on, colour) {
    var g = P.el('g', { class: 'pt', 'data-n': name || null }, f.g); if (on) P.el('circle', { cx: x, cy: y, r: 13, fill: 'none', stroke: C.ink, 'stroke-width': 1.5 }, g);
    P.el('circle', { cx: x, cy: y, r: name ? 7.5 : 4, fill: colour, stroke: name ? C.ink : C.greyMark, 'stroke-width': 1.3 }, g); if (name) put(g, x + 11, y - 9, 'ref-t halo', name); return g;
  }
  function tap(f) { f.g.querySelectorAll('.pt[data-n]').forEach(function (g) { g.style.cursor = 'pointer'; g.addEventListener('click', function () { pick = NAMES.indexOf(g.dataset.n); show(); }); }); }
  // A row for each branch, worst first; click one to choose it
  function rows(f, list, fill) { list.forEach(function (r, i) { var y = 10 + 26 * i, g = P.el('g', { class: 'pt', 'data-n': r.n }, f.g); P.el('rect', { x: 0, y: y - 4, width: f.w, height: 26, fill: r.n === NAMES[pick] ? C.straw : 'transparent' }, g); put(g, 8, y + 13, 'ref-t', r.n); fill(g, r, y); }); tap(f); }
  function bars(title, list, note) {
    $('ef-sideh').textContent = title; $('ef-note').textContent = note; var f = P.frame($('ef-side'), { h: 26 * list.length + 44, x: [0, 1], y: [0, 1], yTicks: [], xTicks: [0, 0.25, 0.5, 0.75, 1], xFmt: pct, m: { l: 34, r: 48, t: 6 }, label: title });
    rows(f, list.slice().sort(function (a, b) { return a.v - b.v; }), function (g, r, y) { var x = f.sx(Math.min(1, r.v)); P.el('rect', { x: f.sx(0), y: y, width: Math.max(0, x - f.sx(0)), height: 18, fill: r.v > 0.9995 ? C.greenMark : C.blueMark }, g); put(g, x + 7, y + 14, 'lab-t', pct(r.v)); });
  }
  // Branches can be dragged; the frontier follows
  function drag(f, list, set) {
    var clamp = function (s, v) { var a = s.domain[0], b = s.domain[1]; return Math.max(a + 0.03 * (b - a), Math.min(b - 0.01 * (b - a), v)); };
    f.g.querySelectorAll('.pt[data-n]').forEach(function (g) {
      g.style.cursor = 'grab'; g.style.touchAction = 'none';
      g.addEventListener('pointerdown', function (e) {
        e.preventDefault(); pick = NAMES.indexOf(g.dataset.n); dragging = true; var me = list[pick], x0 = e.clientX, y0 = e.clientY, far = false;
        var move = function (v) { if (!far && Math.abs(v.clientX - x0) + Math.abs(v.clientY - y0) < 4) return; far = true; var r = $('ef-main').querySelector('svg').getBoundingClientRect(), k = f.w / r.width; set(me, clamp(f.sx, f.sx.inv((v.clientX - r.left) * k)), clamp(f.sy, f.sy.inv((v.clientY - r.top) * k))); later(); };
        var end = function () { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); dragging = false; show(); };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
      });
    });
  }
  function table(head, list) { $('ef-table').innerHTML = '<thead><tr>' + head.map(function (t) { return '<th scope="col">' + t + '</th>'; }).join('') + '</tr></thead><tbody>' + list.map(function (r) { return '<tr>' + r.map(function (t, i) { return i ? '<td>' + t + '</td>' : '<th scope="row">' + t + '</th>'; }).join('') + '</tr>'; }).join('') + '</tbody>'; }
  var line = function (f, pts, o) { return P.el('path', Object.assign({ d: P.path(pts), fill: 'none' }, o), f.g); };

  function showOne() {
    var r = oneInput(one), me = one[pick], at = r.at[pick], v = rts === 'v', eff = v ? at.vrs : at.crs, goal = me.x * eff, h = r.hull, f = P.frame($('ef-main'), { h: 430, x: [0, 48], y: [0, 190], xLabel: 'People working there', yLabel: 'Accounts served a day', m: { t: 30 }, label: 'Branches by staff and accounts served, under the frontier of the best' });
    var edge = [[f.sx(h[0].x), f.sy(0)]].concat(h.map(function (p) { return [f.sx(p.x), f.sy(p.y)]; }), [[f.sx(48), f.sy(h[h.length - 1].y)]]), ray = Math.min(48, 190 / r.best);
    line(f, v ? edge.concat([[f.sx(48), f.sy(0)]]) : [[f.sx(0), f.sy(0)], [f.sx(ray), f.sy(ray * r.best)], [f.sx(48), f.sy(Math.min(190, 48 * r.best))], [f.sx(48), f.sy(0)]], { fill: v ? C.blue : C.red, opacity: 0.5 });
    line(f, edge, { stroke: C.blueInk, 'stroke-width': v ? 3 : 1.5, 'stroke-dasharray': v ? null : '5 4' }); line(f, [[f.sx(0), f.sy(0)], [f.sx(ray), f.sy(ray * r.best)]], { stroke: C.redMark, 'stroke-width': v ? 1.5 : 3, 'stroke-dasharray': v ? '5 4' : null });
    if (eff < 0.9995) { line(f, [[f.sx(me.x), f.sy(me.y)], [f.sx(goal), f.sy(me.y)]], { stroke: C.ink, 'stroke-width': 2 }); P.el('circle', { cx: f.sx(goal), cy: f.sy(me.y), r: 5, fill: C.ink }, f.g); }
    one.forEach(function (p, i) { dot(f, f.sx(p.x), f.sy(p.y), p.n, i === pick, (v ? r.at[i].vrs : r.at[i].crs) > 0.9995 ? C.greenMark : C.sun); }); drag(f, one, function (p, x, y) { p.x = x; p.y = y; });
    key([['dot c-green', 'Sets the standard'], ['c-blue', 'Best of its size'], ['c-red', 'Best of any size']]);
    var peers = at.peers.filter(function (p) { return p[1] > 0.005 && p[0] !== me; }).map(function (p) { return p[0].n; });
    say('<strong>Branch ' + me.n + '</strong> has ' + me.x.toFixed(0) + ' people and serves ' + me.y.toFixed(0) + ' accounts a day. ' + (eff > 0.9995 ? 'Nobody here does as well with fewer, so it sets the standard. Drag it and watch the others’ scores change.' : v ? 'Going by ' + (peers.length === 2 ? 'branches ' + peers.join(' and ') : 'branch ' + peers[0]) + ', the same work needs <strong>' + goal.toFixed(1) + '</strong>. It is <strong>' + pct(eff) + '</strong> efficient for its size.' : 'At the best ratio seen anywhere it would need <strong>' + goal.toFixed(1) + '</strong>. Two things explain that: it is run at ' + pct(at.vrs) + ' of what its size allows, and its size allows ' + pct(at.scale) + ' of the best ratio.'));
    bars('How efficient is each branch?', one.map(function (p, i) { return { n: p.n, v: v ? r.at[i].vrs : r.at[i].crs }; }), 'Drag a branch in the chart, or click a bar to choose one.');
    table(['Branch', 'Well run (variable returns)', 'Right size (scale)', 'Both (constant returns)'], one.map(function (p, i) { return [p.n, pct(r.at[i].vrs), pct(r.at[i].scale), pct(r.at[i].crs)]; }));
  }
  var TOP = 4.8, plane = function (label) { return P.frame($('ef-main'), { h: 430, x: [0, TOP], y: [0, TOP], xLabel: 'People for every 10 accounts', yLabel: 'Machines for every 10 accounts', m: { t: 30 }, label: label }); };
  var isoLine = function (f, h) { return [[f.sx(h[0].a), f.sy(TOP)]].concat(h.map(function (p) { return [f.sx(p.a), f.sy(p.b)]; }), [[f.sx(TOP), f.sy(h[h.length - 1].b)]]); };
  function showTwo() {
    var w = Math.pow(2, price()), r = farrell(two, w), me = two[pick], at = r.at[pick], f = plane('Branches by the two inputs they use for the same work, with the frontier of least use'), edge = isoLine(f, r.hull);
    line(f, edge.concat([[f.sx(TOP), f.sy(TOP)]]), { fill: C.blue, opacity: 0.5 }); line(f, edge, { stroke: C.blueInk, 'stroke-width': 3 });
    var a0 = Math.max(0, (r.cost - TOP) / w), a1 = Math.min(TOP, r.cost / w); line(f, [[f.sx(a0), f.sy(r.cost - w * a0)], [f.sx(a1), f.sy(r.cost - w * a1)]], { stroke: C.redMark, 'stroke-width': 2 });
    var best = r.hull.reduce(function (m, p) { return w * p.a + p.b < w * m.a + m.b ? p : m; }); line(f, [[f.sx(0), f.sy(0)], [f.sx(me.a), f.sy(me.b)]], { stroke: C.ink, 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }); if (at.te < 0.9995) P.el('circle', { cx: f.sx(me.a * at.te), cy: f.sy(me.b * at.te), r: 5, fill: C.ink }, f.g);
    two.forEach(function (p, i) { dot(f, f.sx(p.a), f.sy(p.b), p.n, i === pick, r.at[i].te > 0.9995 ? C.greenMark : C.sun); }); drag(f, two, function (p, x, y) { p.a = x; p.b = y; });
    key([['dot c-green', 'Wastes nothing'], ['c-blue', 'Least that will do'], ['c-red', 'Every mix at the lowest cost']]);
    say('Everyone here does the same work with a different mix of people and machines. <strong>Branch ' + me.n + '</strong> ' + (at.te > 0.9995 ? 'wastes nothing' : 'could do it with <strong>' + pct(at.te) + '</strong> of both') + (at.ae > 0.9995 ? ', and its mix is the cheapest at these prices.' : ', but at these prices its mix leans too far towards ' + (me.a / me.b > best.a / best.b ? 'people' : 'machines') + '.') + ' Its work could cost <strong>' + pct(at.ce) + '</strong> of what it does now.');
    bars('What share of its cost is needed?', two.map(function (p, i) { return { n: p.n, v: r.at[i].ce }; }), 'Move the price and the order changes, although nobody works any differently.');
    table(['Branch', 'No waste (technical)', 'Right mix (allocative)', 'Cost efficiency'], two.map(function (p, i) { return [p.n, pct(r.at[i].te), pct(r.at[i].ae), pct(r.at[i].ce)]; }));
  }
  function showNoise() {
    var u = P.rng(seed * 131 + 17), n = 90, X = [], Y = [], T = [], pts = [], i, SU = su(), SV = sv(); for (i = 0; i < n; i++) { var x = Math.log(5) + (Math.log(45) - Math.log(5)) * u(), w = SU * Math.abs(u.normal()), v = SV * u.normal(); X.push(x); T.push(Math.exp(-w)); Y.push(A0 + B0 * x + v - w); pts.push({ x: Math.exp(x), y: Math.exp(Y[i]) }); }
    var m = frontier(X, Y), dea = hull(pts), top = Math.ceil(Math.max.apply(null, pts.map(function (p) { return p.y; })) / 20) * 20 + 10, f = P.frame($('ef-main'), { h: 430, x: [0, 46], y: [0, top], xLabel: 'People working there', yLabel: 'Accounts served a day', m: { t: 30 }, label: 'Ninety branches with the true frontier, the frontier of the best and the estimated frontier' });
    var curve = function (a, b) { var o = []; for (var k = 0; k <= 40; k++) { var q = 5 + k, y = Math.exp(a + b * Math.log(q)); if (y <= top) o.push([f.sx(q), f.sy(y)]); } return o; };
    pts.forEach(function (p) { P.el('circle', { cx: f.sx(p.x), cy: f.sy(p.y), r: 3.6, fill: C.sun, stroke: C.ink, 'stroke-width': 0.8 }, f.g); });
    line(f, [[f.sx(dea[0].x), f.sy(0)]].concat(dea.map(function (p) { return [f.sx(p.x), f.sy(p.y)]; }), [[f.sx(46), f.sy(dea[dea.length - 1].y)]]), { stroke: C.redMark, 'stroke-width': 2.5 }); line(f, curve(m.a, m.b), { stroke: C.blueInk, 'stroke-width': 3 }); line(f, curve(A0, B0), { stroke: C.ink, 'stroke-width': 1.5, 'stroke-dasharray': '5 4' });
    key([['dash', 'The truth'], ['c-red', 'Taking the best at face value (DEA)'], ['c-blue', 'Allowing for luck (SFA)']]);
    var mean = function (a) { return a.reduce(function (s, v) { return s + v; }, 0) / a.length; }, hard = pts.map(function (p) { var k = 0; while (k < dea.length - 1 && dea[k + 1].x <= p.x) k++; var a = dea[k], b = dea[k + 1]; return Math.min(1, p.y / (b ? a.y + (b.y - a.y) * (p.x - a.x) / (b.x - a.x) : a.y)); }), truth = mean(T), D = mean(hard), S = mean(m.eff), none = m.su < 0.06 * Math.max(m.sv, 0.05);
    say('The average branch truly reaches <strong>' + pct(truth) + '</strong> of what it could. Judged against the luckiest, it seems to reach <strong>' + pct(D) + '</strong>. Splitting luck from waste gives <strong>' + pct(S) + '</strong>. ' + (none ? (SU < 0.05 ? 'There is almost no waste here, and the estimate says so.' : 'In this draw luck hides the waste completely, so the estimate sees none. That is a known weakness. Draw new branches.') : D < truth - 0.05 ? 'The lucky few push the red line up, and everyone else is called wasteful.' : 'With this little luck, both ways land close to the truth.'));
    $('ef-sideh').textContent = 'Does it rate each branch fairly?'; var g = P.frame($('ef-side'), { h: 330, x: [0, 1], y: [0, 1], xTicks: [0, 0.25, 0.5, 0.75, 1], yTicks: [0, 0.25, 0.5, 0.75, 1], xFmt: pct, yFmt: pct, xLabel: 'True efficiency', yLabel: 'Estimated', m: { t: 30 }, label: 'Estimated against true efficiency for each branch' }); line(g, [[g.sx(0), g.sy(0)], [g.sx(1), g.sy(1)]], { stroke: C.ink, 'stroke-dasharray': '5 4' });
    T.forEach(function (t, k) { P.el('circle', { cx: g.sx(t), cy: g.sy(hard[k]), r: 3.4, fill: 'none', stroke: C.redMark, 'stroke-width': 1.5 }, g.g); P.el('circle', { cx: g.sx(t), cy: g.sy(m.eff[k]), r: 3.4, fill: C.blueMark }, g.g); }); $('ef-note').textContent = 'On the dashed line the estimate is exactly right. Blue allows for luck, coral doesn’t.';
    table(['', 'The truth', 'Allowing for luck (SFA)'], [['Extra accounts from 1% more staff', B0.toFixed(2) + '%', m.b.toFixed(2) + '%'], ['Spread of luck, σ<sub>v</sub>', SV.toFixed(2), m.sv.toFixed(2)], ['Spread of waste, σ<sub>u</sub>', SU.toFixed(2), m.su.toFixed(2)], ['Average efficiency', pct(truth), pct(S)]]);
  }
  // Next year: those who set the standard find a way to use fewer people; the others close part of their gap to last year's standard
  function nextYear() { var h = isoquant(two), w = tech() / 100, k = close() / 100; return two.map(function (p, i) { var te = radial(h, p), lead = te > 0.9995, g = gain[i], s = lead ? 1 : te / (te + (1 - te) * Math.min(1, k * g)), t = lead ? w * (0.6 + 0.4 * g) : 0; return { n: p.n, a: p.a * s * (1 - t), b: p.b * s * (1 - 0.35 * t) }; }); }
  function showYears() {
    var now = nextYear(), r = malmquist(two, now), at = r.at[pick], me = two[pick], f = plane('Each branch last year and this year, with both frontiers');
    line(f, isoLine(f, r.h0), { stroke: C.ink, 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }); line(f, isoLine(f, r.h1), { stroke: C.blueInk, 'stroke-width': 3 });
    two.forEach(function (p, i) { var q = now[i], on = i === pick; line(f, [[f.sx(p.a), f.sy(p.b)], [f.sx(q.a), f.sy(q.b)]], { stroke: on ? C.ink : C.greyMark, 'stroke-width': on ? 2.5 : 1.5 }); dot(f, f.sx(p.a), f.sy(p.b), '', false, '#fff'); dot(f, f.sx(q.a), f.sy(q.b), p.n, on, r.at[i].after > 0.9995 ? C.greenMark : C.sun); }); tap(f);
    key([['dash', 'Last year’s frontier'], ['c-blue', 'This year’s frontier'], ['dot ring-dot', 'Where it was last year']]);
    say('<strong>Branch ' + me.n + '</strong> gets ' + (changeOf(at.m) === 'no change' ? 'as much as last year' : '<strong>' + Math.abs(100 * (at.m - 1)).toFixed(0) + '% ' + (at.m > 1 ? 'more' : 'less') + '</strong>') + ' from the same people and machines. The best branches raised the standard' + (changeOf(at.frontier) === 'no change' ? ' by nothing' : at.frontier > 1 ? ' by ' + Math.abs(100 * (at.frontier - 1)).toFixed(0) + '%' : ', but not for a mix like this one') + ', and this one ' + (changeOf(at.catchup) === 'no change' ? 'kept its distance from them' : (at.catchup > 1 ? 'came ' : 'fell ') + Math.abs(100 * (at.catchup - 1)).toFixed(0) + '% ' + (at.catchup > 1 ? 'closer' : 'further behind')) + '. ' + (at.m > 1.005 && at.catchup < 0.995 ? 'It did improve. It looks worse only because the best improved more.' : at.catchup < 0.995 ? 'It stood still while the best moved on, so its score fell.' : 'One efficiency score a year can’t tell these two apart.'));
    $('ef-sideh').textContent = 'Where did the growth come from?'; $('ef-note').innerHTML = '<span class="keydot c-blue"></span>The frontier moved <span class="keydot c-green" style="margin-left:14px"></span>It caught up, or fell behind. The index multiplies the two.';
    var list = r.at.map(function (a, i) { return { n: two[i].n, c: Math.log(a.catchup), t: Math.log(a.frontier), m: Math.log(a.m) }; }).sort(function (a, b) { return a.m - b.m; }), all = list.reduce(function (s, x) { return s.concat(x.c, x.t); }, [0.06, -0.03]), g = P.frame($('ef-side'), { h: 26 * list.length + 44, x: [Math.min.apply(null, all) * 1.1, Math.max.apply(null, all) * 1.1], y: [0, 1], yTicks: [], xTicks: [-0.4, -0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.4, 0.5].filter(function (v) { var z = Math.log(1 + v); return z >= Math.min.apply(null, all) * 1.1 && z <= Math.max.apply(null, all) * 1.1; }).map(function (v) { return Math.log(1 + v); }), xFmt: function (v) { return changeOf(Math.exp(v)).replace('no change', '0%'); }, m: { l: 34, r: 14, t: 6 }, label: 'Growth of each branch, split in two' });
    rows(g, list, function (q, x, y) { [[x.t, C.blueMark, 0], [x.c, C.greenMark, 9]].forEach(function (b) { P.el('rect', { x: Math.min(g.sx(0), g.sx(b[0])), y: y + b[2], width: Math.abs(g.sx(b[0]) - g.sx(0)), height: 9, fill: b[1] }, q); }); }); P.el('line', { x1: g.sx(0), x2: g.sx(0), y1: 4, y2: g.h - 30, stroke: C.ink }, g.g);
    table(['Branch', 'Productivity', 'Caught up', 'Frontier moved'], r.at.map(function (a, i) { return [two[i].n, changeOf(a.m), changeOf(a.catchup), changeOf(a.frontier)]; }));
  }
  function show() { root.querySelectorAll('[data-for]').forEach(function (n) { n.hidden = n.dataset.for !== mode; }); ({ one: showOne, two: showTwo, noise: showNoise, years: showYears })[mode](); root.dataset.ready = '1'; }
  P.fit($('ef-main'), show);
})();
