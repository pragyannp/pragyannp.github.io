/* lab-games.js: any two-by-two game. Nash equilibria are found exactly. Players who respond
   with logit noise settle on a quantal response equilibrium (McKelvey and Palfrey 1995):
   p = 1/(1+exp(-l*gain)). p is the chance the row player picks the first row, q the first column. */
(function () {
  'use strict';
  var root = document.querySelector('[data-live="games"]');
  if (!root) return;
  var P = window.PNP, BLUE = PNP.C.blueMark, RED = PNP.C.redMark, INK = PNP.C.ink;
  var GAMES = {
    fees: { who: ['Bank A', 'Bank B'], r: ['Keep the fee', 'Cut the fee'], c: ['Keep the fee', 'Cut the fee'], A: [[3, 0], [5, 1]], B: [[3, 5], [0, 1]], start: [0.9, 0.9],
      say: 'Both banks do best when neither cuts. Yet each gains by cutting, whatever the other does, so both cut and both lose. This is the prisoner’s dilemma.' },
    standard: { who: ['Bank A', 'Bank B'], r: ['Join', 'Go alone'], c: ['Join', 'Go alone'], A: [[5, 0], [3, 3]], B: [[5, 3], [0, 3]], start: [0.45, 0.55],
      say: 'A shared payment network pays only if the other bank joins too. Two outcomes can last, and one is better for everybody. Trust decides which one they reach.' },
    entry: { who: ['Lender A', 'Lender B'], r: ['Enter', 'Stay out'], c: ['Enter', 'Stay out'], A: [[-2, 4], [0, 0]], B: [[-2, 0], [4, 0]], start: [0.55, 0.45],
      say: 'The market has room for one lender. Whoever commits first wins it, so being seen to commit is worth money.' },
    fraud: { who: ['Bank', 'Fraudster'], r: ['Check', 'Wave through'], c: ['Cheat', 'Be honest'], A: [[1, -1], [-5, 0]], B: [[-4, 0], [3, 0]], start: [0.85, 0.8],
      say: 'Nobody can settle on one choice here: each wants to be unpredictable. Try raising the fraudster’s penalty from \u22124 to \u22128. At the equilibrium fraud stays as common as before, and the bank checks less.' }
  };
  var g, at, kind = 'fees', run = 0;
  var lam = P.slider('ga-l', function (v) { return v >= 60 ? 'no mistakes' : rate(v).toFixed(2); }, function () { draw(); });
  function rate(v) { return v >= 60 ? 1e4 : 6 * Math.pow(v / 59, 2); }
  var sig = function (x) { return x > 40 ? 1 : x < -40 ? 0 : 1 / (1 + Math.exp(-x)); };

  // Gain from the first choice over the second
  var gainR = function (G, q) { return q * (G.A[0][0] - G.A[1][0]) + (1 - q) * (G.A[0][1] - G.A[1][1]); };
  var gainC = function (G, p) { return p * (G.B[0][0] - G.B[0][1]) + (1 - p) * (G.B[1][0] - G.B[1][1]); };
  function nash(G) {
    var out = [], i, j, A = G.A, B = G.B;
    for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) if (A[i][j] >= A[1 - i][j] && B[i][j] >= B[i][1 - j]) out.push({ p: 1 - i, q: 1 - j, pure: [i, j] });
    var dq = gainR(G, 1) - gainR(G, 0), dp = gainC(G, 1) - gainC(G, 0), q = -gainR(G, 0) / dq, p = -gainC(G, 0) / dp;
    if (dq !== 0 && dp !== 0 && p > 0 && p < 1 && q > 0 && q < 1) out.push({ p: p, q: q });
    return out;
  }
  function quantal(G, l) { // every crossing of the two smooth reply curves
    var h = function (p) { return sig(l * gainR(G, sig(l * gainC(G, p)))) - p; }, out = [], K = 2000, a = 0, fa = h(0);
    for (var i = 1; i <= K; i++) {
      var b = i / K, fb = h(b);
      if (fa === 0 || fa * fb < 0) { var lo = a, hi = b, fl = fa; for (var k = 0; k < 50 && fa !== 0; k++) { var mid = (lo + hi) / 2, fm = h(mid); if (fl * fm <= 0) hi = mid; else { lo = mid; fl = fm; } } out.push({ p: fa === 0 ? a : (lo + hi) / 2 }); }
      a = b; fa = fb;
    }
    if (fa === 0) out.push({ p: 1 });
    out.forEach(function (e) { e.q = sig(l * gainC(G, e.p)); });
    return out;
  }
  window.GamesLab = { nash: nash, quantal: quantal, GAMES: GAMES };

  function load(name) { kind = name; g = JSON.parse(JSON.stringify(GAMES[name])); at = g.start.slice(); table(); draw(); }
  function table() {
    var t = root.querySelector('.matrix');
    t.innerHTML = '<tr><td></td><td></td><th colspan="2" class="t-red">' + g.who[1] + '</th></tr><tr><td></td><td></td><th>' + g.c[0] + '</th><th>' + g.c[1] + '</th></tr>' + [0, 1].map(function (i) {
      return '<tr>' + (i ? '' : '<th rowspan="2" class="t-blue side"><span>' + g.who[0] + '</span></th>') + '<th>' + g.r[i] + '</th>' + [0, 1].map(function (j) {
        var box = function (w) { return '<input type="number" min="-9" max="9" step="1" data-w="' + w + '" data-i="' + i + '" data-j="' + j + '" value="' + g[w][i][j] + '" aria-label="' + (w === 'A' ? g.who[0] : g.who[1]) + ' gets, if ' + g.who[0] + ' plays ' + g.r[i] + ' and ' + g.who[1] + ' plays ' + g.c[j] + '">'; };
        return '<td class="cell" data-cell="' + i + j + '">' + box('A') + box('B') + '</td>'; }).join('') + '</tr>'; }).join('');
    t.querySelectorAll('input').forEach(function (x) { x.addEventListener('input', function () { var v = Number(x.value); if (x.value === '' || !isFinite(v)) return; g[x.dataset.w][x.dataset.i][x.dataset.j] = Math.max(-9, Math.min(9, v)); draw(); }); });
  }

  var F = null, walker = null, trail = null, pts = [];
  function draw() {
    var l = rate(lam()), eq = nash(g), qre = quantal(g, l), box = document.getElementById('ga-plane'), i, j;
    for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) {
      var a = g.A[i][j] >= g.A[1 - i][j], b = g.B[i][j] >= g.B[i][1 - j], cell = root.querySelector('[data-cell="' + i + j + '"]');
      cell.children[0].className = a ? 'best-a' : ''; cell.children[1].className = b ? 'best-b' : ''; cell.classList.toggle('both', a && b);
    }
    var side = Math.max(280, Math.min(560, box.clientWidth || 480)), pc = function (v) { return Math.round(v * 100) + '%'; };
    F = P.frame(box, { h: side * 0.94, m: { l: 52, t: 30, r: 16 }, x: [0, 1], y: [0, 1], xTicks: [0, 0.5, 1], yTicks: [0, 0.5, 1], xFmt: pc, yFmt: pc, xLabel: 'how often ' + g.who[1] + ' picks “' + g.c[0] + '”', label: 'Reply curves of the two players' });
    var yl = P.el('text', { x: 4, y: 14, class: 'lab-t' }, F.svg); yl.textContent = 'how often ' + g.who[0] + ' picks “' + g.r[0] + '”';
    var gr = P.el('g', { stroke: INK, opacity: 0.2, 'stroke-width': 1.4, fill: 'none' }, F.g);
    for (i = 0.5; i < 10; i++) for (j = 0.5; j < 10; j++) { var q0 = i / 10, p0 = j / 10, dq = sig(l * gainC(g, p0)) - q0, dp = sig(l * gainR(g, q0)) - p0, d = Math.sqrt(dq * dq + dp * dp) || 1, L = 4 + 11 * Math.min(1, d), x = F.sx(q0), y = F.sy(p0), ux = dq / d, uy = -dp / d; P.el('path', { d: 'M' + x + ' ' + y + 'l' + ux * L + ' ' + uy * L + 'm' + (-ux * 4 - uy * 3) + ' ' + (-uy * 4 + ux * 3) + 'l' + (ux * 4 + uy * 3) + ' ' + (uy * 4 - ux * 3) + 'l' + (-ux * 4 + uy * 3) + ' ' + (-uy * 4 - ux * 3) }, gr); }
    var R = [], C = []; for (i = 0; i <= 400; i++) { var t = i / 400; R.push([F.sx(t), F.sy(sig(l * gainR(g, t)))]); C.push([F.sx(sig(l * gainC(g, t))), F.sy(t)]); }
    P.el('path', { d: P.path(R), fill: 'none', stroke: BLUE, 'stroke-width': 3 }, F.g); P.el('path', { d: P.path(C), fill: 'none', stroke: RED, 'stroke-width': 3 }, F.g);
    eq.forEach(function (e) { P.el('circle', { cx: F.sx(e.q), cy: F.sy(e.p), r: 9, fill: 'none', stroke: INK, 'stroke-width': 2, 'stroke-dasharray': '3 3' }, F.g); });
    qre.forEach(function (e) { P.el('circle', { cx: F.sx(e.q), cy: F.sy(e.p), r: 5.5, fill: INK, stroke: '#fff', 'stroke-width': 1.5 }, F.g); });
    trail = P.el('path', { fill: 'none', stroke: INK, 'stroke-width': 2, 'stroke-dasharray': '1 5', 'stroke-linecap': 'round' }, F.g); walker = P.el('circle', { r: 7, fill: PNP.C.sun, stroke: INK, 'stroke-width': 2 }, F.g);
    F.svg.style.cursor = 'crosshair';
    F.svg.addEventListener('click', function (e) { var r = F.svg.getBoundingClientRect(), x = F.sx.inv((e.clientX - r.left) * F.w / r.width), y = F.sy.inv((e.clientY - r.top) * F.h / r.height); at = [Math.max(0, Math.min(1, y)), Math.max(0, Math.min(1, x))]; go(); });
    words(eq, qre); go();
  }
  function go() { pts = [at.slice()]; run += 1; if (!moving) for (var i = 0; i < 4000; i++) step(0.01); place(); }
  function step(dt) { var l = rate(lam()), last = pts[pts.length - 1], k = Math.min(1, dt * 1.1), n = [last[0] + k * (sig(l * gainR(g, last[1])) - last[0]), last[1] + k * (sig(l * gainC(g, last[0])) - last[1])]; pts.push(n); if (pts.length > 4200) pts.shift(); }
  function place() { var e = pts[pts.length - 1]; walker.setAttribute('cx', F.sx(e[1])); walker.setAttribute('cy', F.sy(e[0])); trail.setAttribute('d', P.path(pts.filter(function (_, i) { return i % 3 === 0; }).map(function (q) { return [F.sx(q[1]), F.sy(q[0])]; }))); }

  function words(eq, qre) {
    var pc = function (v) { return Math.round(v * 100) + '%'; }, pure = eq.filter(function (e) { return e.pure; }), mix = eq.filter(function (e) { return !e.pure; });
    var say = JSON.stringify([g.A, g.B]) === JSON.stringify([GAMES[kind].A, GAMES[kind].B]) ? g.say : '';
    var names = pure.map(function (e) { return '<b>' + g.r[e.pure[0]] + ' / ' + g.c[e.pure[1]] + '</b>'; });
    var text = names.length ? 'Nash equilibri' + (names.length + mix.length > 1 ? 'a' : 'um') + ': ' + names.join(' and ') : 'No pair of fixed choices is stable';
    if (mix.length) text += (names.length ? ', and one in' : '. The only equilibrium is in') + ' mixed habits: ' + g.r[0] + ' ' + pc(mix[0].p) + ' of the time, ' + g.c[0] + ' ' + pc(mix[0].q);
    var best = -1e9, total = function (e) { return e.p * e.q * (g.A[0][0] + g.B[0][0]) + e.p * (1 - e.q) * (g.A[0][1] + g.B[0][1]) + (1 - e.p) * e.q * (g.A[1][0] + g.B[1][0]) + (1 - e.p) * (1 - e.q) * (g.A[1][1] + g.B[1][1]); };
    [0, 1].forEach(function (i) { [0, 1].forEach(function (j) { best = Math.max(best, g.A[i][j] + g.B[i][j]); }); });
    var got = Math.max.apply(null, eq.map(total));
    root.querySelector('.c-words').innerHTML = (say ? say + ' ' : '') + text + '.' + (kind !== 'fraud' && eq.length && best - got > 0.05 ? ' Together they end with ' + (+got.toFixed(1)) + ', when ' + best + ' was possible.' : '');
  }
  P.segmented(root.querySelector('.seg.kind'), load);
  load('fees');
  var moving = P.animate(root, function (dt) { if (!walker) return; for (var i = 0; i < 3; i++) step(dt * 0.6); place(); });
  if (moving) go();
  if (window.ResizeObserver) { var w0 = 0; new ResizeObserver(function () { var w = root.clientWidth; if (!w) return; if (w0 && Math.abs(w - w0) > 2) draw(); w0 = w; }).observe(root); }
})();
