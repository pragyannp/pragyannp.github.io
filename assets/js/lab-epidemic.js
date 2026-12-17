/* lab-epidemic.js: an SIR epidemic on a network of N = 220 people, a closed town.
   Link coefficients: b_ij = beta * w_ij, w_ij = A_ij (c_i c_j)^(kappa/2), scaled so that the average
   link has weight 1. c is Katz-Bonacich centrality. Each person is a continuous-time Markov chain:
     S -> I at rate sum_j b_ij 1{j is I},   I -> R at rate gamma,
   simulated exactly, event by event (Gillespie 1977).
   Stochastic equations: people are put into K groups by centrality. With
     L_k = beta S_k sum_l C_kl I_l,   C_kl = average of w_ij between group k and group l,
     dS_k = -L_k dt - sqrt(L_k) dB_k
     dI_k = (L_k - g I_k) dt + sqrt(L_k) dB_k - sqrt(g I_k) dB'_k
     dR_k = g I_k dt + sqrt(g I_k) dB'_k,   so S + I + R never changes.
   Fit: with n infections and m recoveries seen by day D, the likelihood is
     beta^n gamma^m exp(-beta E - gamma F),  E = integral of sum w_ij S_i I_j,  F = integral of I,
   which gives beta^ = n/E (standard error beta^/sqrt n) and, with gamma priors, gamma posteriors. */
(function () {
  'use strict';
  var root = document.querySelector('[data-live="epidemic"]');
  if (!root) return;
  var P = window.PNP, C = P.C, N = 220, K = 5, SEEDS = 3, $ = function (i) { return document.getElementById(i); };
  var cv = root.querySelector('canvas'), ctx = cv.getContext('2d'), W = 0, H = 0;
  var COL = [C.blueMark, C.redMark, C.greenMark, '#fff'], kind = 'hubs', who = 'random', behind = 'sde', seed = 3, hover = -1;
  var net = null, run = null, extra = null, T = 60, now = 0, playing = true, pc = function (v) { return Math.round(v * 100) + '%'; };
  function later(f) { var t = 0; return function () { clearTimeout(t); t = setTimeout(f, 90); }; }

  var again = later(start), links = P.slider('ep-k', String, later(town)), kappa = P.slider('ep-c', function (v) { return v === 0 ? 'none' : v.toFixed(1); }, later(weigh));
  var beta = P.slider('ep-b', function (v) { return (v * 100).toFixed(1) + '% a day'; }, again), days = P.slider('ep-g', function (v) { return v + ' days'; }, again);
  var share = P.slider('ep-v', pc, again), D = P.slider('ep-d', function (v) { return v + ' days'; }, later(fit));
  var dayIn = $('ep-day'), dayOut = root.querySelector('output[for="ep-day"]');
  dayIn.addEventListener('input', function () { play(false); now = +dayIn.value * T; frame(); });
  P.segmented(root.querySelector('.kind'), function (v) { kind = v; town(); });
  P.segmented(root.querySelector('.who'), function (v) { who = v; if (share() === 0) { $('ep-v').value = 0.1; root.querySelector('output[for="ep-v"]').textContent = '10%'; } start(); });
  P.segmented(root.querySelector('.behind'), function (v) { behind = v; chart(); });
  $('ep-new').addEventListener('click', function () { seed += 1; start(); });
  $('ep-play').addEventListener('click', function () { if (!playing && now >= T) now = 0; play(!playing); });
  function play(on) { playing = on; $('ep-play').textContent = on ? 'Pause' : now >= T ? 'Play again' : 'Play'; }

  // ---------- the town ----------
  function wire(kind, k, seed) {
    var u = P.rng(seed * 131 + kind.length * 17), E = Math.round(N * k / 2), near = [], has = {}, list = [], i, j, tries = 0;
    for (i = 0; i < N; i++) near.push([]);
    function join(a, b) { if (a === b) return false; var q = a < b ? a + '-' + b : b + '-' + a; if (has[q]) return false; has[q] = 1; list.push([a, b]); near[a].push(b); near[b].push(a); return true; }
    if (kind === 'hubs') { // newcomers prefer people who already have many links
      var bag = [0, 1, 1, 2, 2, 0]; join(0, 1); join(1, 2); join(0, 2);
      for (i = 3; i < N; i++) {
        var want = Math.max(1, Math.round((E - list.length) / (N - i) + u() - 0.5)), t = 0, got = 0, add = [];
        while (got < want && t < 80) { t += 1; j = bag[Math.floor(u() * bag.length)]; if (join(i, j)) { got += 1; add.push(i, j); } }
        bag = bag.concat(add);
      }
    } else if (kind === 'groups') {
      while (list.length < E && tries++ < 40000) { i = Math.floor(u() * N); j = u() < 0.94 ? (i % 5) + 5 * Math.floor(u() * N / 5) : Math.floor(u() * N); join(i, j); }
    } else if (kind === 'small') {
      for (i = 0; i < N; i++) for (var d = 1; d <= Math.ceil(k / 2); d++) { if (d > k / 2 && i % 2) continue; if (u() < 0.07) join(i, Math.floor(u() * N)); else join(i, (i + d) % N); }
    } else while (list.length < E && tries++ < 40000) join(Math.floor(u() * N), Math.floor(u() * N));
    for (i = 0; i < N; i++) if (!near[i].length) join(i, (i + 5) % N);
    return { near: near, list: list };
  }
  function largest(near, w) { // largest eigenvalue of a symmetric matrix without negative entries; adding 1 to the diagonal keeps the iteration from flipping
    var v = new Float64Array(N).fill(1), l = 1;
    for (var t = 0; t < 600; t++) {
      var x = new Float64Array(N), s = 0, i;
      for (i = 0; i < N; i++) { var a = v[i]; for (var q = 0; q < near[i].length; q++) a += (w ? w[i][q] : 1) * v[near[i][q]]; x[i] = a; s += a * a; }
      s = Math.sqrt(s); for (i = 0; i < N; i++) x[i] /= s;
      if (t > 20 && Math.abs(s - l) < 1e-9) { l = s; break; } l = s; v = x;
    }
    return l - 1;
  }
  function centrality(near) {
    var phi = 0.85 / largest(near), x = new Float64Array(N).fill(1);
    for (var t = 0; t < 160; t++) { var y = new Float64Array(N); for (var i = 0; i < N; i++) { var s = 1; for (var q = 0; q < near[i].length; q++) s += phi * x[near[i][q]]; y[i] = s; } x = y; }
    var m = x.reduce(function (a, b) { return a + b; }, 0) / N; return x.map(function (v) { return v / m; });
  }
  function weights(net, kap) {
    var sum = 0, n = 0, w = net.near.map(function (list, i) { return list.map(function (j) { var v = Math.pow(net.c[i] * net.c[j], kap / 2); sum += v; n += 1; return v; }); });
    return w.map(function (r) { return r.map(function (v) { return v * n / sum; }); });
  }
  function town() { net = wire(kind, links(), 4); net.c = centrality(net.near); net.rank = Array.from(net.c.keys()).sort(function (a, b) { return net.c[b] - net.c[a]; }); settle(); weigh(); }
  function weigh() { net.w = weights(net, kappa()); start(); }

  // ---------- one outbreak, exactly ----------
  /* state: 0 can catch it, 1 has it, 2 recovered, 3 protected. Returns the events [day, person, new state]. */
  function outbreak(net, b, g, state, t, end, u) {
    var st = Uint8Array.from(state), press = new Float64Array(N), ill = [], ev = [], i, q;
    function push(i, sign) { var a = net.near[i], w = net.w[i]; for (q = 0; q < a.length; q++) press[a[q]] += sign * w[q]; }
    for (i = 0; i < N; i++) if (st[i] === 1) { ill.push(i); push(i, 1); }
    while (ill.length) {
      var tot = 0; for (i = 0; i < N; i++) if (st[i] === 0 && press[i] > 1e-9) tot += press[i];
      var rate = b * tot + g * ill.length; t += -Math.log(1 - u()) / rate; if (t > end) break;
      var r = u() * rate;
      if (r < b * tot) {
        r /= b; var pick = -1; for (i = 0; i < N; i++) if (st[i] === 0 && press[i] > 1e-9) { pick = i; r -= press[i]; if (r <= 0) break; }
        st[pick] = 1; ill.push(pick); push(pick, 1); ev.push([t, pick, 1]);
      } else { var z = Math.floor(u() * ill.length), p = ill[z]; ill[z] = ill[ill.length - 1]; ill.pop(); st[p] = 2; push(p, -1); ev.push([t, p, 2]); }
    }
    return ev;
  }
  function count(state) { var c = [0, 0, 0, 0]; state.forEach(function (s) { c[s] += 1; }); return c; }
  function walk(state, ev, grid, t0) { // S, I and R at each day of the grid
    var c = count(state), out = [], e = 0;
    grid.forEach(function (t) {
      if (t < t0) { out.push(null); return; }
      while (e < ev.length && ev[e][0] <= t) { if (ev[e][2] === 1) { c[0] -= 1; c[1] += 1; } else { c[1] -= 1; c[2] += 1; } e += 1; }
      out.push([c[0], c[1], c[2]]);
    });
    return out;
  }
  function begin(protect, how, seed) {
    var st = new Uint8Array(N), u = P.rng(seed * 9973 + 5), m = Math.round(protect * N), i, order = net.rank;
    if (how === 'random') { order = Array.from(Array(N).keys()); for (i = N - 1; i > 0; i--) { var j = Math.floor(u() * (i + 1)), x = order[i]; order[i] = order[j]; order[j] = x; } }
    for (i = 0; i < m; i++) st[order[i]] = 3;
    var left = SEEDS, u2 = P.rng(seed * 733 + 11); while (left) { i = Math.floor(u2() * N); if (st[i] === 0) { st[i] = 1; left -= 1; } }
    return st;
  }
  var size = function (ev) { return SEEDS + ev.reduce(function (a, e) { return a + (e[2] === 1 ? 1 : 0); }, 0); };
  function typical(protect, how, many) { var v = []; for (var r = 0; r < many; r++) v.push(size(outbreak(net, beta(), 1 / days(), begin(protect, how, 500 + r), 0, 1e9, P.rng(r * 77 + 13)))); v.sort(function (a, b) { return a - b; }); return v[Math.floor(many / 2)]; }

  // ---------- the equations, by centrality group ----------
  function groups(net, state) {
    var act = net.rank.filter(function (i) { return state[i] !== 3; }), g = new Int8Array(N).fill(-1), zero = function () { return new Array(K).fill(0); }, n = zero(), S = zero(), I = zero(), M = [];
    act.forEach(function (i, r) { var k = Math.min(K - 1, Math.floor(r / act.length * K)); g[i] = k; n[k] += 1; if (state[i] === 1) I[k] += 1; else S[k] += 1; });
    for (var k = 0; k < K; k++) M.push(zero());
    act.forEach(function (i) { net.near[i].forEach(function (j, q) { if (g[j] >= 0) M[g[i]][g[j]] += net.w[i][q]; }); });
    return { S: S, I: I, n: n, C: M.map(function (r, a) { return r.map(function (v, b) { return v / (n[a] * n[b]); }); }) };
  }
  var sum = function (v) { return v.reduce(function (a, x) { return a + x; }, 0); };
  function equations(q, b, g, grid, u) { // u: random numbers for the stochastic version, none for the average
    var S = q.S.slice(), I = q.I.slice(), R = 0, h = 0.05, t = 0, out = [], k, l;
    grid.forEach(function (to) {
      while (t < to - 1e-9) {
        // Rates use the positive part of each count ("full truncation", Lord, Koekkoek and van Dijk 2010),
        // which keeps the average right where a group has almost nobody ill.
        var J = I.map(function (v) { return Math.max(0, v); }), L = []; for (k = 0; k < K; k++) { var s = 0; for (l = 0; l < K; l++) s += q.C[k][l] * J[l]; L.push(b * Math.max(0, S[k]) * s); }
        for (k = 0; k < K; k++) {
          var a = L[k] * h, r = g * J[k] * h;
          if (u) { a += Math.sqrt(a) * u.normal(); r += Math.sqrt(r) * u.normal(); }
          S[k] -= a; I[k] += a - r; R += r;
        }
        t += h;
      }
      var ill = sum(I); out.push([sum(S), Math.max(0, ill), R + Math.min(0, ill)]);
    });
    return out;
  }

  // ---------- fitting ----------
  function evidence(net, state, ev, end) { // how many infections and recoveries, and how much chance there was for each
    var st = Uint8Array.from(state), t = 0, E = 0, F = 0, n = 0, m = 0, ill = 0, p = 0, i;
    var meet = function (i, s) { var v = 0; net.near[i].forEach(function (j, q) { if (st[j] === s) v += net.w[i][q]; }); return v; };
    for (i = 0; i < N; i++) if (st[i] === 1) { ill += 1; p += meet(i, 0); }
    for (var e = 0; e <= ev.length; e++) {
      var to = e < ev.length ? Math.min(ev[e][0], end) : end; E += p * (to - t); F += ill * (to - t); t = to;
      if (e === ev.length || ev[e][0] > end) break;
      i = ev[e][1]; if (ev[e][2] === 1) { p += meet(i, 0) - meet(i, 1); st[i] = 1; ill += 1; n += 1; } else { p -= meet(i, 0); st[i] = 2; ill -= 1; m += 1; }
    }
    return { n: n, m: m, E: E, F: F, state: st };
  }
  function gammaDraw(a, rate, u) { // Marsaglia and Tsang 2000
    if (a < 1) return gammaDraw(a + 1, rate, u) * Math.pow(u(), 1 / a);
    var d = a - 1 / 3, c = 1 / Math.sqrt(9 * d), x, v;
    for (;;) { do { x = u.normal(); v = 1 + c * x; } while (v <= 0); v = v * v * v; if (Math.log(u()) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v / rate; }
  }
  // What one might believe before any data: 8% a day, and 7 days to recover, both held loosely
  var PRIOR = { b: [2, 25], g: [2, 14] };

  // ---------- pictures ----------
  var pos = [], box = [0, 1, 0, 1], state = null, upTo = 0, shownAt = 0;
  function settle() {
    var u = P.rng(21), i, j, it, dx, dy, f; pos = [];
    for (i = 0; i < N; i++) { var a = kind === 'groups' ? (i % 5) / 5 * 6.283 + (u() - 0.5) * 0.9 : i / N * 6.283; pos.push([Math.cos(a) * 0.5 + (u() - 0.5) * 0.25, Math.sin(a) * 0.5 + (u() - 0.5) * 0.25, 0, 0]); }
    var pull = 0.05 * Math.min(1, 4 / links());
    for (it = 0; it < 260; it++) {
      var h = 1 - it / 280;
      for (i = 0; i < N; i++) for (j = i + 1; j < N; j++) { dx = pos[i][0] - pos[j][0]; dy = pos[i][1] - pos[j][1]; f = 0.00017 / (dx * dx + dy * dy + 0.0004) * h; pos[i][2] += dx * f; pos[i][3] += dy * f; pos[j][2] -= dx * f; pos[j][3] -= dy * f; }
      net.list.forEach(function (l) { var p = pos[l[0]], q = pos[l[1]], dx = q[0] - p[0], dy = q[1] - p[1], d = Math.sqrt(dx * dx + dy * dy) + 1e-6, f = (d - 0.06) * pull * h / d; p[2] += dx * f; p[3] += dy * f; q[2] -= dx * f; q[3] -= dy * f; });
      pos.forEach(function (p) { p[2] -= p[0] * 0.006 * h; p[3] -= p[1] * 0.006 * h; p[0] += p[2]; p[1] += p[3]; p[2] *= 0.76; p[3] *= 0.76; });
    }
    var xs = pos.map(function (p) { return p[0]; }), ys = pos.map(function (p) { return p[1]; }); box = [Math.min.apply(null, xs), Math.max.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, ys)];
  }
  var place = function (i) { var e = 18; return [e + (pos[i][0] - box[0]) / (box[1] - box[0]) * (W - 2 * e), e + (pos[i][1] - box[2]) / (box[3] - box[2]) * (H - 2 * e)]; };
  var radius = function (i) { return Math.max(2.4, (W < 420 ? 2.6 : 3.4) + (W < 420 ? 2.2 : 3.1) * Math.min(4, Math.sqrt(net.c[i]) - 0.4)); };
  function paint() {
    if (!W || !run) return; ctx.clearRect(0, 0, W, H);
    net.list.forEach(function (l) {
      var a = state[l[0]], b = state[l[1]], hot = (a === 1 && b === 0) || (a === 0 && b === 1), lit = hover === l[0] || hover === l[1], p = place(l[0]), q = place(l[1]);
      ctx.strokeStyle = lit ? C.ink : hot ? 'rgba(224,106,80,.55)' : 'rgba(36,36,74,.11)'; ctx.lineWidth = lit ? 1.6 : hot ? 1.3 : 1; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    });
    for (var i = 0; i < N; i++) { var p = place(i), s = state[i]; ctx.beginPath(); ctx.arc(p[0], p[1], radius(i), 0, 7); ctx.fillStyle = COL[s]; ctx.fill(); ctx.lineWidth = i === hover ? 2.5 : 1.2; ctx.strokeStyle = i === hover || s === 3 ? C.ink : '#fff'; ctx.stroke(); }
  }
  function at(t) { // forward one event at a time; back to the beginning only when asked to rewind
    if (!state || t < shownAt) { state = Uint8Array.from(run.state); upTo = 0; }
    while (upTo < run.ev.length && run.ev[upTo][0] <= t) { state[run.ev[upTo][1]] = run.ev[upTo][2]; upTo += 1; } shownAt = t;
  }

  var f = null, clip = null, NOTE = {
    sde: 'Faint lines: 25 runs of the stochastic equations below, for I. They mix people evenly inside each group, which a real town does not.',
    ode: 'Dashed: the same equations without the noise. One smooth answer, with no hint of how far luck can move it.',
    luck: 'Faint lines: 25 more outbreaks in this same town, for I. Only the luck of each meeting is different.'
  };
  function chart() {
    var bx = $('ep-sir'); f = P.frame(bx, { h: bx.clientWidth > 520 ? 360 : 290, x: [0, T], y: [0, N], yTicks: [0, 55, 110, 165, 220], m: { t: 34, l: 40 }, xLabel: 'day', yLabel: 'people', label: 'People who can catch it, have it, and have recovered, by day' });
    var line = function (rows, k, o, into) { P.el('path', Object.assign({ d: P.path(rows.map(function (r, i) { return [f.sx(run.grid[i]), f.sy(r[k])]; })), fill: 'none', 'stroke-linejoin': 'round' }, o), into || f.g); };
    var q = extra, b = beta(), g = 1 / days(); $('ep-behind').textContent = NOTE[behind];
    if (behind === 'ode') { var o = equations(q, b, g, run.grid); [0, 1, 2].forEach(function (k) { line(o, k, { stroke: COL[k], 'stroke-width': 2, 'stroke-dasharray': '5 5', opacity: 0.85 }); }); } else {
      for (var r = 0; r < 25; r++) line(behind === 'sde' ? equations(q, b, g, run.grid, P.rng(r * 91 + 7)) : walk(run.state, outbreak(net, b, g, run.state, 0, T, P.rng(r * 53 + 991)), run.grid, 0), 1, { stroke: C.redMark, 'stroke-width': 1, opacity: 0.3 });
    }
    clip = P.el('rect', { x: 0, y: 0, width: 0, height: f.h }, P.el('clipPath', { id: 'ep-clip' }, P.el('defs', {}, f.svg))); var go = P.el('g', { 'clip-path': 'url(#ep-clip)' }, f.g);
    [0, 2, 1].forEach(function (k) { line(run.rows, k, { stroke: COL[k], 'stroke-width': 3 }, go); });
    f.head = P.el('line', { y1: f.m.t, y2: f.h - f.m.b, stroke: C.ink, 'stroke-width': 1.2 }, f.g);
    P.hover(bx, f, function (x) { var i = Math.max(0, Math.min(run.grid.length - 1, Math.round(x / T * (run.grid.length - 1)))), r = run.rows[i]; return { html: 'Day ' + Math.round(run.grid[i]) + '<br><i class="c-blue"></i>S ' + r[0] + '<br><i class="c-red"></i>I ' + r[1] + '<br><i class="c-green"></i>R ' + r[2], x: f.sx(run.grid[i]), y: f.sy(Math.max(r[0], r[1], r[2])) }; });
    frame();
  }
  function frame() { at(now); if (clip) { clip.setAttribute('width', f.sx(now)); f.head.setAttribute('x1', f.sx(now)); f.head.setAttribute('x2', f.sx(now)); } dayIn.value = now / T; dayOut.textContent = String(Math.round(now)); paint(); }

  function start() {
    var b = beta(), g = 1 / days(), st = begin(share(), who, seed), ev = outbreak(net, b, g, st, 0, 1e9, P.rng(seed * 17 + 3)), i;
    var last = ev[ev.length - 1][0]; T = Math.max(20, Math.min(160, Math.ceil(last / 10) * 10)); var grid = []; for (i = 0; i <= 240; i++) grid.push(i / 240 * T);
    run = { state: st, ev: ev, grid: grid, rows: walk(st, ev, grid, 0) }; extra = groups(net, st); state = null; shownAt = 0; now = moving ? 0 : T; play(moving);
    var caught = size(ev), peak = run.rows.reduce(function (a, r, i) { return r[1] > a[0] ? [r[1], grid[i]] : a; }, [0, 0]);
    var free = net.w.map(function (r, i) { return r.map(function (v, q) { return st[i] === 3 || st[net.near[i][q]] === 3 ? 0 : v; }); }); // links to protected people carry nothing
    run.R0 = b * largest(net.near, free) / g; $('ep-r0').textContent = run.R0.toFixed(1); $('ep-r0w').textContent = run.R0 < 1 ? 'below 1, so it has to fade' : 'above 1, so it can take off';
    $('ep-size').textContent = pc(caught / N); $('ep-sizew').textContent = caught + ' of ' + N + ' people'; $('ep-peak').textContent = peak[0]; $('ep-peakw').textContent = 'on day ' + Math.round(peak[1]);
    var typ = typical(share(), who, 120); $('ep-typ').textContent = pc(typ / N);
    var say = caught < 0.08 * N ? 'This one burned out after <b>' + caught + ' people</b>' + (run.R0 > 1 && typ > 0.15 * N ? ', by luck. A typical outbreak in the same town reaches ' + pc(typ / N) + '.' : '.') : 'It starts with three people and reaches <b class="t-red">' + pc(caught / N) + '</b> of the town, with ' + peak[0] + ' ill at once on day ' + Math.round(peak[1]) + '.';
    if (share() > 0) { var a = who === 'random' ? typ : typical(share(), 'random', 120), c = who === 'central' ? typ : typical(share(), 'central', 120); say += ' Protecting ' + pc(share()) + ' at random leaves a typical outbreak at <b>' + pc(a / N) + '</b>. Protecting the most central ' + pc(share()) + ' leaves it at <b class="t-green">' + pc(c / N) + '</b>.'; } else say += ' Try protecting 10%: first at random, then the most central.';
    root.querySelector('.c-words').innerHTML = say; chart(); fit();
  }

  function fit() {
    if (!run) return; var d = Math.min(D(), T - 1), e = evidence(net, run.state, run.ev, d), u = P.rng(4242), b = beta(), g = 1 / days(), many = 4000, S = 200, i, draws = [[], []], up = function (x, y) { return x - y; };
    for (i = 0; i < many; i++) { draws[0].push(gammaDraw(PRIOR.b[0] + e.n, PRIOR.b[1] + e.E, u)); draws[1].push(gammaDraw(PRIOR.g[0] + e.m, PRIOR.g[1] + e.F, u)); }
    var range = function (v) { var s = v.slice().sort(up); return [s[Math.floor(0.025 * many)], s[Math.floor(0.5 * many)], s[Math.floor(0.975 * many)]]; }, one = function (v) { return (v * 100).toFixed(1) + '%'; };
    var ml = function (n, x) { return n < 1 ? 'not yet' : one(n / x) + '<small>' + one(Math.max(0, n / x * (1 - 1.96 / Math.sqrt(n)))) + ' to ' + one(n / x * (1 + 1.96 / Math.sqrt(n))) + '</small>'; }, by = function (p) { return one(p[1]) + '<small>' + one(p[0]) + ' to ' + one(p[2]) + '</small>'; };
    $('ep-est').innerHTML = '<tr><th>Per day, with a 95% range</th><th>Frequentist</th><th>Bayesian</th><th>Truth</th></tr><tr><td>Passed on per link, β</td><td>' + ml(e.n, e.E) + '</td><td>' + by(range(draws[0])) + '</td><td>' + one(b) + '</td></tr><tr><td>Recovers, γ</td><td>' + ml(e.m, e.F) + '</td><td>' + by(range(draws[1])) + '</td><td>' + one(g) + '</td></tr>';
    var grid = run.grid, rows = []; for (i = 0; i < S; i++) rows.push(walk(e.state, outbreak(net, draws[0][i], draws[1][i], e.state, d, T, P.rng(i * 19 + 5)), grid, d));
    var bx = $('ep-fit'), hi = [], lo = [], md = [], top = 10, L = Math.floor(0.05 * S), U = Math.floor(0.95 * S);
    grid.forEach(function (t, k) { if (t < d) return; var v = rows.map(function (r) { return r[k][1]; }).sort(up); lo.push([t, v[L]]); hi.push([t, v[U]]); md.push([t, v[S / 2]]); top = Math.max(top, v[U]); });
    run.rows.forEach(function (r) { top = Math.max(top, r[1]); });
    var F = P.frame(bx, { h: 280, x: [0, T], y: [0, Math.ceil(top / 10) * 10 + 5], m: { t: 34, l: 40 }, xLabel: 'day', yLabel: 'people ill', label: 'People ill each day: the data so far, the forecast range, and what happened' }), xy = function (v) { return v.map(function (p) { return [F.sx(p[0]), F.sy(p[1])]; }); };
    P.el('path', { d: P.path(xy(hi).concat(xy(lo).reverse())) + 'Z', fill: C.redMark, opacity: 0.2 }, F.g); P.el('path', { d: P.path(xy(md)), fill: 'none', stroke: C.redMark, 'stroke-width': 2 }, F.g);
    var real = grid.map(function (t, k) { return [t, run.rows[k][1]]; });
    P.el('path', { d: P.path(xy(real.filter(function (p) { return p[0] >= d; }))), fill: 'none', stroke: C.ink, 'stroke-width': 1.8, 'stroke-dasharray': '1.5 5', 'stroke-linecap': 'round' }, F.g);
    P.el('path', { d: P.path(xy(real.filter(function (p) { return p[0] <= d; }))), fill: 'none', stroke: C.ink, 'stroke-width': 3 }, F.g);
    P.refX(F, d, 'today', d > T * 0.6 ? 'left' : 'right');
    var pk = rows.map(function (r) { return r.reduce(function (a, v) { return v ? Math.max(a, v[1]) : a; }, 0); }).sort(up), ahead = real.reduce(function (a, p) { return p[0] >= d ? Math.max(a, p[1]) : a; }, 0);
    P.hover(bx, F, function (x) { var k = Math.max(0, Math.min(grid.length - 1, Math.round(x / T * (grid.length - 1)))), j = k - (grid.length - md.length), y = run.rows[k][1]; return { html: 'Day ' + Math.round(grid[k]) + '<br>Happened: ' + y + (j >= 0 ? '<br><i class="c-red"></i>Forecast: ' + lo[j][1] + ' to ' + hi[j][1] : ''), x: F.sx(grid[k]), y: F.sy(j >= 0 ? Math.max(hi[j][1], y) : y) }; });
    var s = function (n, w) { return '<b>' + n + '</b> ' + w + (n === 1 ? '' : 's'); };
    $('ep-fitw').innerHTML = 'By day ' + Math.round(d) + ' the records hold ' + s(e.n, 'infection') + ' and ' + (e.m === 1 ? '<b>1</b> recovery' : '<b>' + e.m + '</b> recoveries') + '. From here the fitted model expects a peak of <b>' + pk[L] + ' to ' + pk[U] + '</b> people ill at once. It turned out to be <b>' + ahead + '</b>.' + (e.n < 12 ? ' With so few cases, the prior still does much of the work.' : '');
  }

  // ---------- pointing at people ----------
  var tip = document.createElement('div'); tip.className = 'tip'; cv.parentNode.classList.add('holds-tip'); cv.parentNode.appendChild(tip);
  function leave() { if (hover < 0) return; hover = -1; tip.classList.remove('on'); paint(); }
  function point(e) {
    var b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, best = -1, far = 18 * 18;
    for (var i = 0; i < N; i++) { var p = place(i), d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y); if (d < far) { far = d; best = i; } }
    if (best < 0) { leave(); return; } if (best === hover) return; hover = best;
    var q = place(best), ev = run.ev.filter(function (v) { return v[1] === best && v[2] === 1; })[0], n = net.near[best].length;
    tip.innerHTML = n + (n === 1 ? ' link' : ' links') + ', centrality ' + net.c[best].toFixed(1) + '× average<br>' + (run.state[best] === 3 ? 'Protected' : run.state[best] === 1 ? 'One of the first three' : ev ? 'Caught it on day ' + Math.max(1, Math.round(ev[0])) : 'Never caught it');
    tip.style.left = Math.max(96, Math.min(W - 96, q[0])) + 'px'; tip.style.top = Math.max(62, q[1]) + 'px'; tip.classList.add('on'); paint();
  }
  cv.addEventListener('pointermove', point); cv.addEventListener('pointerdown', point); cv.addEventListener('pointerleave', leave);

  function sizeUp() { var b = cv.getBoundingClientRect(); if (!b.width) return; var d = Math.min(2, window.devicePixelRatio || 1); W = b.width; H = b.height; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); paint(); }
  var moving = !window.matchMedia('(prefers-reduced-motion: reduce)').matches; $('ep-play').hidden = !moving;
  window.EpidemicLab = { N: N, K: K, wire: wire, centrality: centrality, weights: weights, largest: largest, outbreak: outbreak, groups: groups, equations: equations, evidence: evidence, walk: walk, begin: begin, gammaDraw: gammaDraw, PRIOR: PRIOR, net: function () { return net; }, run: function () { return run; } };
  town();
  if (window.ResizeObserver) { new ResizeObserver(sizeUp).observe(cv); var w0 = 0; new ResizeObserver(function () { var w = Math.round(root.clientWidth); if (!w) return; if (w0 && Math.abs(w - w0) > 2) { chart(); fit(); } w0 = w; }).observe(root); } else sizeUp();
  P.animate(root.querySelector('.epi-views'), function (dt) { if (!playing) return; now = Math.min(T, now + dt * T / 14); if (now >= T) play(false); frame(); });
})();
