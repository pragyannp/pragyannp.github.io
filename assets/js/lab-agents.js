/* lab-agents.js: discrete choice with social interactions (Brock and Durlauf 2001) on a 60 x 60 town.
   A person takes the card with probability 1/(1+exp(-(h + e_i + J*m_i))), where h = (100 - fee)/25,
   e_i is a fixed personal taste and m_i in [-1, 1] is what the people they see are doing.
   With "everyone" the crowd follows x = E[ s(h + e + J(2x-1)) ]. */
(function () {
  'use strict';
  var root = document.querySelector('[data-live="agents"]');
  if (!root) return;
  var P = window.PNP, BLUE = PNP.C.blueMark, RED = PNP.C.redMark, INK = PNP.C.ink, L = 60, N = L * L, see = 'near', seed = 3, u = P.rng(seed);
  var cv = root.querySelector('canvas'), ctx = cv.getContext('2d'), small = document.createElement('canvas'); small.width = small.height = L; var sctx = small.getContext('2d'), img = sctx.createImageData(L, L);
  var on = new Uint8Array(N), taste = new Float64Array(N), count = 0, trace = [], sweep = null, f = null, dots = null, here = null;
  var HAS = P.rgb(BLUE), NOT = P.rgb(P.C.pink);
  var sig = function (x) { return 1 / (1 + Math.exp(-x)); }, H = function (fee) { return (100 - fee) / 25; };
  var feeIn = document.getElementById('ag-f'), fee = P.slider('ag-f', function (v) { return '$' + Math.round(v); }, function () { sweep = null; change(); }), J = P.slider('ag-j', function (v) { return v.toFixed(1); }, reset), tau = P.slider('ag-t', function (v) { return v.toFixed(1); }, function () { tastes(); reset(); });
  P.segmented(root.querySelector('.seg'), function (v) { see = v; reset(); });

  function tastes() { var r = P.rng(77), t = tau(); for (var i = 0; i < N; i++) taste[i] = t * r.normal(); }
  function update(k) { // k people, picked at random, decide again
    var h = H(fee()), j = J();
    for (var n = 0; n < k; n++) {
      var i = Math.floor(u() * N), x = i % L, y = (i - x) / L, m;
      if (see === 'near') m = (on[y * L + (x + 1) % L] + on[y * L + (x + L - 1) % L] + on[((y + 1) % L) * L + x] + on[((y + L - 1) % L) * L + x]) / 2 - 1; else m = 2 * count / N - 1;
      var z = u() < sig(h + taste[i] + j * m) ? 1 : 0; count += z - on[i]; on[i] = z;
    }
  }
  var Z = []; (function () { for (var i = 0; i < 41; i++) { var z = -4 + 8 * i / 40; Z.push([z, P.phi(z) * 0.2]); } var s = Z.reduce(function (a, q) { return a + q[1]; }, 0); Z.forEach(function (q) { q[1] /= s; }); })();
  var alone = function (h, t) { return Z.reduce(function (s, q) { return s + q[1] * sig(h + t * q[0]); }, 0); };
  function hFor(x, j, t) { var lo = -60, hi = 60; for (var k = 0; k < 46; k++) { var m = (lo + hi) / 2; if (alone(m, t) < x) lo = m; else hi = m; } return (lo + hi) / 2 - j * (2 * x - 1); } // the h at which share x is an equilibrium
  window.AgentsLab = { alone: alone, hFor: hFor, sig: sig, run: function (opt) { see = opt.see; feeIn.value = opt.fee; document.getElementById('ag-j').value = opt.j; document.getElementById('ag-t').value = opt.t; tastes(); for (var i = 0; i < N; i++) on[i] = u() < opt.from ? 1 : 0; count = on.reduce(function (a, b) { return a + b; }, 0); update(N * (opt.rounds || 400)); var s = 0, K = 200; for (i = 0; i < K; i++) { update(N); s += count / N; } return s / K; } };

  function paint() {
    for (var i = 0; i < N; i++) { var c = on[i] ? HAS : NOT; img.data[i * 4] = c[0]; img.data[i * 4 + 1] = c[1]; img.data[i * 4 + 2] = c[2]; img.data[i * 4 + 3] = 255; }
    sctx.putImageData(img, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(small, 0, 0, cv.width, cv.height);
  }
  function curve() {
    var j = J(), t = tau(), box = document.getElementById('ag-curve'), pc = function (v) { return Math.round(v * 100) + '%'; }, i;
    f = P.frame(box, { h: Math.max(300, Math.min(430, box.clientWidth * 0.8)), x: [0, 200], y: [0, 1], yTicks: [0, 0.25, 0.5, 0.75, 1], xFmt: function (v) { return '$' + v; }, yFmt: pc, xLabel: 'fee', label: 'Share who hold the card at each fee' });
    var solo = [], avg = []; for (i = 0; i <= 100; i++) solo.push([f.sx(i * 2), f.sy(alone(H(i * 2), t))]);
    for (i = 1; i < 200; i++) { var x = i / 200, p = 100 - 25 * hFor(x, j, t); if (p >= 0 && p <= 200) avg.push([f.sx(p), f.sy(x)]); else if (avg.length && p < 0) break; }
    P.el('path', { d: P.path(solo), fill: 'none', stroke: INK, 'stroke-width': 3, opacity: 0.25 }, f.g); P.el('path', { d: P.path(avg), fill: 'none', stroke: INK, 'stroke-width': 1.8, 'stroke-dasharray': '6 4' }, f.g);
    dots = P.el('g', {}, f.g); trace.forEach(mark); here = P.el('circle', { r: 8, fill: PNP.C.sun, stroke: INK, 'stroke-width': 2.5 }, f.g); place();
  }
  function mark(q) { P.el('circle', { cx: f.sx(q[0]), cy: f.sy(q[1]), r: 3.4, fill: q[2] > 0 ? BLUE : RED }, dots); }
  function place() { if (here) { here.setAttribute('cx', f.sx(fee())); here.setAttribute('cy', f.sy(count / N)); } }
  function words(done) {
    var pc = function (v) { return Math.round(v * 100) + '%'; }, me = alone(H(fee()), tau()), w = root.querySelector('.c-words');
    if (done) { var mid = trace.filter(function (q) { return q[0] === 100; }), gap = mid.length > 1 ? Math.abs(mid[0][1] - mid[mid.length - 1][1]) : 0;
      w.innerHTML = gap > 0.15 ? 'The same fee, two different markets. At $100 on the way up, <b class="t-blue">' + pc(mid[0][1]) + '</b> held the card. At $100 on the way back, <b class="t-red">' + pc(mid[mid.length - 1][1]) + '</b>. Nobody’s tastes changed. The crowd remembers.' : 'The market came back the way it went. When people barely copy each other, adding up their choices one by one gives the right answer.'; return; }
    w.innerHTML = 'Left to themselves, <b>' + pc(me) + '</b> would take the card at $' + Math.round(fee()) + '. Watching ' + (see === 'near' ? 'their neighbours' : 'everyone') + ', <b class="t-blue">' + pc(count / N) + '</b> do.' + (Math.abs(me - count / N) > 0.1 ? ' The difference comes from the crowd, not from any one person.' : '');
  }
  function change() { if (!moving) settle(); place(); words(); paint(); }
  function settle() { update(N * 60); }
  function reset() { sweep = null; trace = []; var x = alone(H(fee()), tau()); for (var i = 0; i < N; i++) on[i] = u() < x ? 1 : 0; count = on.reduce(function (a, b) { return a + b; }, 0); if (!moving) settle(); curve(); words(); paint(); }
  document.getElementById('ag-new').addEventListener('click', reset);
  function setFee(v) { feeIn.value = v; document.querySelector('output[for="ag-f"]').textContent = '$' + Math.round(v); }
  document.getElementById('ag-sweep').addEventListener('click', function () {
    setFee(0); for (var i = 0; i < N; i++) on[i] = 1; count = N; update(N * 40); trace = []; curve(); sweep = { fee: 0, way: 1, wait: 0 };
    if (!moving) { while (sweep) leg(true); paint(); place(); }
  });
  function leg(now) { // let the town settle at this fee, note the share, move the fee
    if (now) update(N * 14); var q = [sweep.fee, count / N, sweep.way]; trace.push(q); mark(q); sweep.fee += 4 * sweep.way;
    if (sweep.fee > 200) { sweep.way = -1; sweep.fee = 200; } if (sweep.fee < 0) { sweep = null; setFee(0); words(true); return; } setFee(sweep.fee);
  }
  cv.addEventListener('click', function (e) { var b = cv.getBoundingClientRect(), x = Math.floor((e.clientX - b.left) / b.width * L), y = Math.floor((e.clientY - b.top) / b.height * L); for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var i = ((y + dy + L) % L) * L + (x + dx + L) % L; count += 1 - on[i]; on[i] = 1; } paint(); place(); words(); });

  function sizeUp() { var s = Math.round(cv.getBoundingClientRect().width * Math.min(2, window.devicePixelRatio || 1)); s = Math.max(L, Math.round(s / L) * L); if (cv.width !== s) { cv.width = cv.height = s; } paint(); curve(); }
  var moving = false; tastes(); reset(); if (window.ResizeObserver) { var w0 = 0; new ResizeObserver(function () { var w = Math.round(root.clientWidth); if (w && Math.abs(w - w0) > 2) { w0 = w; sizeUp(); } }).observe(root); } else sizeUp();
  var clock = 0; moving = P.animate(root, function (dt) {
    update(Math.round(N * Math.min(1.2, dt * (sweep ? 60 : 14)))); clock += dt; paint(); place();
    if (sweep) { sweep.wait += dt; if (sweep.wait > 0.11) { sweep.wait = 0; update(N * 8); leg(false); } } else if (clock > 0.5) { clock = 0; if (!trace.length) words(); }
  });
})();
