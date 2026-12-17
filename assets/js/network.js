/* network.js: a social or economic network of 64 people, firms or banks.
   Influence: equilibrium effort x = (I - phi G)^-1 1 (Katz-Bonacich centrality), and the key
   player, whose removal lowers total activity most (Ballester, Calvo-Armengol, Zenou 2006).
   Contagion: a node fails once the failed share of its neighbours reaches a threshold. */
(function () {
  'use strict';
  var root = document.querySelector('[data-live="network"]');
  if (!root) return;
  var $ = function (q) { return root.querySelector(q); };
  var cv = $('canvas'), ctx = cv.getContext('2d'), N = 64, W = 0, H = 0;
  var C = PNP.C, GROUND = C.red, INK = C.ink;
  var mode = root.dataset.mode || 'influence', kind = 'hubs', seed = 4, nodes = [], links = [], hover = -1, picked = -1, wave = null, heat = 1;

  var phi = PNP.slider('n-phi', function (v) { return Math.round(v * 100) + '%'; }, refresh);
  var limit = PNP.slider('n-limit', function (v) { return Math.round(v * 100) + '%'; }, refresh);
  PNP.segmented($('.seg.mode'), function (v) { mode = v; root.dataset.mode = v; restore(); });
  PNP.segmented($('.seg.kind'), function (v) { kind = v; build(); });
  $('[data-do="key"]').addEventListener('click', function () { if (mode === 'influence') { restore(); picked = keyPlayer(); remove(picked); } else { restore(); fail(keyPlayer()); } });
  $('[data-do="reset"]').addEventListener('click', restore);

  function build() {
    var u = PNP.rng(seed * 101 + kind.length * 7), has = {}, i, j;
    nodes = []; links = [];
    for (i = 0; i < N; i++) { var t = i / N * 6.283; nodes.push({ i: i, x: Math.cos(t) * 0.4 + (u() - 0.5) * 0.2, y: Math.sin(t) * 0.4 + (u() - 0.5) * 0.2, vx: 0, vy: 0, on: true, bad: false, v: 1, near: [] }); }
    function join(a, b) { if (a === b) return false; var k = Math.min(a, b) + '-' + Math.max(a, b); if (has[k]) return false; has[k] = 1; links.push([a, b]); nodes[a].near.push(b); nodes[b].near.push(a); return true; }
    if (kind === 'hubs') {
      var bag = [0, 1, 2]; join(0, 1); join(1, 2); join(0, 2);
      for (i = 3; i < N; i++) { var m = i % 3 ? 1 : 2, tries = 0; while (m && tries < 60) { tries += 1; j = bag[Math.floor(u() * bag.length)]; if (join(i, j)) { bag.push(i, j, j); m -= 1; } } }
    } else if (kind === 'groups') {
      for (i = 0; i < N; i++) for (j = i + 1; j < N; j++) if (u() < (i % 4 === j % 4 ? 0.22 : 0.008)) join(i, j);
      for (i = 0; i < N; i++) if (!nodes[i].near.length) join(i, (i + 4) % N);
      for (i = 0; i < 4; i++) join(i, (i + 1) % 4);
    } else {
      for (i = 0; i < N; i++) { join(i, (i + 1) % N); if (u() < 0.12) join(i, Math.floor(u() * N)); else join(i, (i + 2) % N); }
    }
    for (i = 0; i < 420; i++) step(1 - i / 440);
    heat = 0.05; frame(true); restore();
  }

  function step(h) {
    var i, j, a, b, dx, dy, d;
    for (i = 0; i < N; i++) for (j = i + 1; j < N; j++) { a = nodes[i]; b = nodes[j]; dx = a.x - b.x; dy = a.y - b.y; d = dx * dx + dy * dy + 0.0006; var f = 0.00055 / d * h; a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f; }
    links.forEach(function (l) { a = nodes[l[0]]; b = nodes[l[1]]; dx = b.x - a.x; dy = b.y - a.y; d = Math.sqrt(dx * dx + dy * dy) + 1e-6; var f = (d - 0.13) * 0.055 * h; a.vx += dx / d * f; a.vy += dy / d * f; b.vx -= dx / d * f; b.vy -= dy / d * f; });
    nodes.forEach(function (n) { n.vx -= n.x * 0.006 * h; n.vy -= n.y * 0.011 * h; n.x += n.vx; n.y += n.vy; n.vx *= 0.78; n.vy *= 0.78; });
  }

  /* Largest eigenvalue of the full network, so the influence slider is a share of its limit */
  function lambda() {
    var v = nodes.map(function () { return 1; }), l = 1;
    for (var k = 0; k < 80; k++) { var w = nodes.map(function (n) { return n.near.reduce(function (s, j) { return s + v[j]; }, 0) + 1e-9; }); l = Math.sqrt(w.reduce(function (s, x) { return s + x * x; }, 0)); v = w.map(function (x) { return x / l; }); }
    return l;
  }
  var top = 1;
  function effort(gone) {
    var f = phi() / top, x = nodes.map(function () { return 1; });
    for (var k = 0; k < 260; k++) x = nodes.map(function (n, i) { if (i === gone || !n.on) return 0; return 1 + f * n.near.reduce(function (s, j) { return s + (j === gone || !nodes[j].on ? 0 : x[j]); }, 0); });
    return x;
  }
  var sum = function (x) { return x.reduce(function (a, b) { return a + b; }, 0); };
  function keyPlayer() { var all = sum(effort(-1)), best = 0, drop = -1; nodes.forEach(function (n, i) { if (!n.on) return; var d = all - sum(effort(i)); if (d > drop) { drop = d; best = i; } }); return best; }

  function restore() { nodes.forEach(function (n) { n.on = true; n.bad = false; }); picked = -1; wave = null; top = lambda(); refresh(); }
  function remove(i) { if (!nodes[i].on) { nodes[i].on = true; picked = -1; } else { nodes.forEach(function (n) { n.on = true; }); nodes[i].on = false; picked = i; } heat = Math.max(heat, 0.25); refresh(); }
  function fail(i) { nodes[i].bad = true; wave = { steps: 0, next: 0.45, first: i }; refresh(); if (!moving) { while (wave && spread()); refresh(); } }
  function spread() {
    var now = nodes.filter(function (n) { return !n.bad && n.near.length && n.near.filter(function (j) { return nodes[j].bad; }).length / n.near.length >= limit(); });
    if (!now.length) { wave.done = true; return false; }
    now.forEach(function (n) { n.bad = true; }); wave.steps += 1; return true;
  }

  function refresh() {
    var out = $('.c-words');
    if (mode === 'influence') {
      var x = effort(-1), most = Math.max.apply(null, x); nodes.forEach(function (n, i) { n.v = x[i]; n.share = x[i] / most; });
      if (picked >= 0) {
        var kept = nodes[picked]; kept.on = true; var full = sum(effort(-1)); kept.on = false;
        out.innerHTML = 'Without this one, total activity falls by <b>' + ((full - sum(x)) / full * 100).toFixed(0) + '%</b>. They had ' + kept.near.length + ' of the ' + links.length + ' links. Click another, or put everyone back.';
      } else out.innerHTML = 'Bigger circles do more, because the people around them do more. Click anyone to remove them, or find the <b>key player</b>.';
    } else {
      var bad = nodes.filter(function (n) { return n.bad; }).length;
      out.innerHTML = bad ? '<b>' + bad + ' of ' + N + '</b> have failed after ' + wave.steps + (wave.steps === 1 ? ' round' : ' rounds') + (wave.done ? '. The trouble has stopped spreading.' : '\u2026') : 'Everyone is healthy. Click one to make it fail, and watch whether the trouble spreads.';
    }
    draw();
  }

  var box = null;
  function frame(now) { // the frame that holds everyone, eased so that it never jumps
    var b = [1e9, -1e9, 1e9, -1e9]; nodes.forEach(function (n) { b[0] = Math.min(b[0], n.x); b[1] = Math.max(b[1], n.x); b[2] = Math.min(b[2], n.y); b[3] = Math.max(b[3], n.y); });
    box = !box || now ? b : box.map(function (v, i) { return v + (b[i] - v) * 0.15; });
  }
  function place(n) { var e = W < 500 ? 24 : 44; return [e + (n.x - box[0]) / (box[1] - box[0]) * (W - 2 * e), e + (n.y - box[2]) / (box[3] - box[2]) * (H - 2 * e)]; }
  function radius(n) { return mode === 'influence' ? (n.on ? (W < 500 ? 3.5 : 5) + (W < 500 ? 15 : 25) * Math.pow(n.share || 0, 1.25) : 7) : (W < 500 ? 5 : 7) + Math.sqrt(n.near.length) * (W < 500 ? 1.7 : 3); }
  function draw() {
    if (!W) return;
    ctx.fillStyle = GROUND; ctx.fillRect(0, 0, W, H);
    links.forEach(function (l) {
      var a = nodes[l[0]], b = nodes[l[1]]; if (!a.on || !b.on) return;
      var p = place(a), q = place(b), lit = hover === l[0] || hover === l[1];
      ctx.strokeStyle = mode === 'contagion' && a.bad && b.bad ? C.redMark : 'rgba(36,36,74,' + (lit ? 0.85 : 0.26) + ')'; ctx.lineWidth = lit ? 2.5 : mode === 'contagion' && a.bad && b.bad ? 2 : 1.2;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    });
    nodes.forEach(function (n, i) {
      var p = place(n), r = radius(n); ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7);
      if (!n.on) { ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.setLineDash([3, 4]); ctx.stroke(); ctx.setLineDash([]); return; }
      ctx.fillStyle = n.bad ? C.redMark : mode === 'influence' ? (n.share > 0.97 ? C.sun : C.blueMark) : '#fff'; ctx.fill();
      ctx.lineWidth = i === hover ? 3.5 : mode === 'influence' ? 2 : 1.6; ctx.strokeStyle = i === hover || (mode === 'contagion' && !n.bad) || n.share > 0.97 && mode === 'influence' ? INK : GROUND; ctx.stroke();
    });
  }
  function resize() { var b = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2); W = b.width; H = b.height; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); draw(); }
  function nearest(e) { var b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, best = -1, far = 26 * 26; nodes.forEach(function (n, i) { var p = place(n), d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y), r = Math.max(far, radius(n) * radius(n)); if (d < r && (best === -1 || d < best[1])) best = [i, d]; }); return best === -1 ? -1 : best[0]; }
  cv.addEventListener('pointermove', function (e) { var h = nearest(e); if (h !== hover) { hover = h; cv.style.cursor = h < 0 ? 'default' : 'pointer'; draw(); } });
  cv.addEventListener('pointerleave', function () { hover = -1; draw(); });
  cv.addEventListener('click', function (e) { var i = nearest(e); if (i < 0) return; if (mode === 'influence') remove(i); else if (!nodes[i].bad) fail(i); });

  build();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv); else { window.addEventListener('resize', resize); resize(); }
  var moving = PNP.animate(cv, function (dt) {
    heat = Math.max(0, heat - dt * 0.16);
    if (wave && !wave.done) { wave.next -= dt; if (wave.next <= 0) { spread(); wave.next = 0.5; refresh(); } }
    if (heat > 0.01) { step(heat); frame(); draw(); }
  });
})();
