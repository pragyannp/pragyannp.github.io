/* lab-pricewar.js: two cards compete on fees with logit demand.
   Best reply: fee = cost + 100/(a(1-share)). Joint profit: fee = cost + 100/(a*share of neither).
   An agreement with punishment for ever holds if delta >= (cheat-keep)/(cheat-war). */
(function () {
  'use strict';
  var root = document.querySelector('[data-live="pricewar"]');
  if (!root) return;
  var P = window.PNP, BLUE = PNP.C.blueMark, RED = PNP.C.redMark, GREEN = PNP.C.greenMark, INK = PNP.C.ink, M = 1000;
  var usd = function (v) { return '$' + P.fmt(v); }, one = function (v) { return (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(1); };
  var a = P.slider('pw-a', function (v) { return v.toFixed(1); }, draw), d = P.slider('pw-d', one, draw), o = P.slider('pw-o', one, draw);
  var c = P.slider('pw-c', usd, draw), del = P.slider('pw-p', function (v) { return v.toFixed(2); }, draw);

  function model(al, dv, out, cost) {
    var V = [1 + dv / 2, 1 - dv / 2], O = Math.exp(out), m = {};
    m.shares = function (f) { var e = [Math.exp(V[0] - al * f[0] / 100), Math.exp(V[1] - al * f[1] / 100)], t = O + e[0] + e[1]; return [e[0] / t, e[1] / t, O / t]; };
    m.profit = function (f) { var s = m.shares(f); return [M * s[0] * (f[0] - cost), M * s[1] * (f[1] - cost)]; };
    m.reply = function (i, other) { var lo = cost, hi = cost + 5000; for (var k = 0; k < 60; k++) { var x = (lo + hi) / 2, f = i ? [other, x] : [x, other]; if (x - cost < 100 / (al * (1 - m.shares(f)[i]))) lo = x; else hi = x; } return (lo + hi) / 2; };
    m.war = function () { var f = [cost, cost]; for (var k = 0; k < 400; k++) f = [m.reply(0, f[1]), m.reply(1, f[0])]; return f; };
    m.pact = function () { var lo = 0, hi = 20000; for (var k = 0; k < 80; k++) { var x = (lo + hi) / 2; if (x < 100 / (al * m.shares([cost + x, cost + x])[2])) lo = x; else hi = x; } return [cost + lo, cost + lo]; };
    return m;
  }
  window.PriceWar = { model: model };

  var stepNow = 0, shown = null;
  function draw() {
    var cost = c(), m = model(a(), d(), o(), cost), war = m.war(), pact = m.pact(), pw = m.profit(war), pp = m.profit(pact);
    var cheat = [m.profit([m.reply(0, pact[1]), pact[1]])[0], m.profit([pact[0], m.reply(1, pact[0])])[1]];
    var need = [0, 1].map(function (i) { return pp[i] <= pw[i] ? 1.01 : (cheat[i] - pp[i]) / (cheat[i] - pw[i]); }), D = del();
    var lo = Math.max(0, Math.floor((cost - 10) / 20) * 20), hi = Math.ceil((Math.max(pact[0], war[0], war[1]) * 1.12) / 20) * 20;
    var box = document.getElementById('pw-reply'), f = P.frame(box, { h: 376, m: { l: 58, t: 32 }, x: [lo, hi], y: [lo, hi], xFmt: usd, yFmt: usd, xLabel: 'fee of card B', yn: 5, label: 'Best reply curves in fees' });
    var yl = P.el('text', { x: 4, y: 10, class: 'lab-t' }, f.svg); yl.textContent = 'fee of card A';
    var ra = [], rb = [], i; for (i = 0; i <= 120; i++) { var x = lo + (hi - lo) * i / 120, ya = m.reply(0, x), xb = m.reply(1, x); if (ya <= hi) ra.push([f.sx(x), f.sy(ya)]); if (xb <= hi) rb.push([f.sx(xb), f.sy(x)]); }
    P.el('path', { d: P.path(ra), fill: 'none', stroke: BLUE, 'stroke-width': 3 }, f.g); P.el('path', { d: P.path(rb), fill: 'none', stroke: RED, 'stroke-width': 3 }, f.g);
    var F = pact.slice(), steps = [[F[1], F[0]]]; for (i = 0; i < 12; i++) { if (i % 2) F[1] = m.reply(1, F[0]); else F[0] = m.reply(0, F[1]); steps.push([F[1], F[0]]); }
    var st = P.el('path', { fill: 'none', stroke: INK, 'stroke-width': 2, 'stroke-dasharray': '1 5', 'stroke-linecap': 'round' }, f.g);
    function dot(p, name, up) { P.el('circle', { cx: f.sx(p[1]), cy: f.sy(p[0]), r: 6.5, fill: INK, stroke: '#fff', 'stroke-width': 2 }, f.g); var t = P.el('text', { x: f.sx(p[1]) + (up ? -11 : 11), y: f.sy(p[0]) + (up ? -10 : 20), 'text-anchor': up ? 'end' : 'start', class: 'ref-t halo' }, f.g); t.textContent = name; }
    dot(pact, 'the agreement', true); dot(war, 'price war ends', false);
    shown = function (n) { var k = Math.floor(n), pts = steps.slice(0, k + 1); if (k < steps.length - 1) { var u = n - k; pts.push([steps[k][0] + (steps[k + 1][0] - steps[k][0]) * u, steps[k][1] + (steps[k + 1][1] - steps[k][1]) * u]); } st.setAttribute('d', P.path(pts.map(function (q) { return [f.sx(q[0]), f.sy(q[1])]; }))); };
    shown(moving ? stepNow : 12);

    var sh = [m.shares(war), m.shares(pact)], cell = function (v) { return '<td>' + v + '</td>'; };
    document.getElementById('pw-table').innerHTML = '<tr><th>Per 1,000 customers, each quarter</th><th>Fee A</th><th>Fee B</th><th>Profit A</th><th>Profit B</th><th>Have neither</th></tr>' +
      [['Price war', war, pw, sh[0]], ['Agreement', pact, pp, sh[1]]].map(function (r) { return '<tr><td>' + r[0] + '</td>' + cell(usd(r[1][0])) + cell(usd(r[1][1])) + cell(usd(r[2][0])) + cell(usd(r[2][1])) + cell(Math.round(r[3][2] * 100) + '%') + '</tr>'; }).join('');

    var keep = [], run = [], k1 = 0, k2 = 0, w = 1; for (i = 0; i <= 24; i++) { k1 += w * pp[0]; k2 += w * (i ? pw[0] : cheat[0]); w *= D; keep.push(k1); run.push(k2); }
    var box2 = document.getElementById('pw-repeat'), f2 = P.frame(box2, { h: 250, m: { l: 78 }, x: [0, 24], y: [0, Math.max(k1, k2) * 1.1], yFmt: usd, xLabel: 'quarters from now', label: 'Discounted profit of keeping and of breaking the agreement' });
    [[keep, INK], [run, GREEN]].forEach(function (q) { P.el('path', { d: P.path(q[0].map(function (v, j) { return [f2.sx(j), f2.sy(v)]; })), fill: 'none', stroke: q[1], 'stroke-width': 2.8 }, f2.g); });
    P.hover(box2, f2, function (x) { var j = Math.max(0, Math.min(24, Math.round(x))); return { html: 'After quarter ' + j + '<br>Keep: <b>' + usd(keep[j]) + '</b><br>Undercut: <b>' + usd(run[j]) + '</b>', x: f2.sx(j), y: f2.sy(Math.max(keep[j], run[j])) }; });

    var worst = Math.max(need[0], need[1]), holds = D >= worst;
    root.querySelector('.c-words').innerHTML = 'Competition brings the fees down from <b>' + usd(pact[0]) + '</b> to <b class="t-blue">' + usd(war[0]) + '</b> for A and <b class="t-red">' + usd(war[1]) + '</b> for B. ' +
      (worst > 1 ? 'One issuer earns more in the war than under equal mark-ups, so no such agreement could hold.' : 'An agreement to stay high holds only if both care enough about the future, &delta; of at least ' + worst.toFixed(2) + '. At ' + D.toFixed(2) + ' it ' + (holds ? '<b>would hold</b>, which is why regulators watch markets with few sellers and prices everyone can see.' : '<b>falls apart</b>.'));
  }
  document.getElementById('pw-go').addEventListener('click', function () { stepNow = 0; if (shown) shown(moving ? 0 : 12); });
  var moving = false;
  P.fit(root, draw);
  moving = P.animate(document.getElementById('pw-reply'), function (dt) { if (stepNow < 12) { stepNow = Math.min(12, stepNow + dt * 1.6); shown(stepNow); } });
})();
