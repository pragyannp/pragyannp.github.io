/* consumer.js: the consumer's problem in 3D and 2D, with the Slutsky split of a price change.
   A is the choice before the price changes, C the choice after, and B the choice at the new
   price if income were topped up so that the consumer is exactly as happy as at A (Hicks). */
(function () {
  'use strict';
  var root = document.querySelector('[data-live="consumer"]');
  if (!root) return;
  var $ = function (q) { return root.querySelector(q); };
  var BLUE = PNP.C.blueMark, RED = PNP.C.redMark, INK = PNP.C.ink, GREY = PNP.C.ink2;
  var scene = new Surface($('.scene'), { zoom: 1.04, az: -0.66, el: 0.5 });
  var P0 = 1, num = function (v, d) { return (v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(d === undefined ? 2 : d); };

  var price = PNP.slider('c-price', function (v) { return v.toFixed(2); }, update);
  var income = PNP.slider('c-income', function (v) { return v.toFixed(1); }, update);
  var taste = PNP.slider('c-taste', function (v) { return v.toFixed(2); }, update);
  var sub = PNP.slider('c-sub', function (v) { return v.toFixed(1); }, update);
  PNP.segmented($('.seg'), function (v) { set('c-sub', v); });
  function set(id, v) { var i = document.getElementById(id); i.value = v; i.dispatchEvent(new Event('input')); }

  function solve() {
    var a = taste(), s = sub(), m = income(), p = price(), r = Surface.power(s);
    var A = Surface.demand(a, s, P0, 1, m), C = Surface.demand(a, s, p, 1, m);
    var u0 = Surface.utility(A.x, A.y, a, r), u1 = Surface.utility(C.x, C.y, a, r), e = Surface.expenditure(a, s, p, 1, u0);
    return { a: a, s: s, m: m, p: p, r: r, A: A, B: Surface.demand(a, s, p, 1, e), C: C, u0: u0, u1: u1, e: e };
  }

  function plane(k) {
    var box = $('.plane'), w = Math.max(280, box.clientWidth), h = window.innerWidth > 1060 ? Math.max(340, Math.min(560, box.clientHeight - 20)) : Math.round(Math.max(340, Math.min(480, w * 0.95))), m = { l: 34, r: 16, t: 16, b: 92 };
    box.textContent = '';
    var svg = PNP.el('svg', { viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': 'Budget lines and indifference curves with the choices A, B and C' }, box);
    var X = PNP.scale(0, 10, m.l, w - m.r), Y = PNP.scale(0, 10, h - m.b, m.t), id = 'clip-plane';
    var clip = PNP.el('clipPath', { id: id }, PNP.el('defs', {}, svg)); PNP.el('rect', { x: m.l, y: m.t, width: w - m.l - m.r, height: h - m.t - m.b }, clip);
    var g = PNP.el('g', { 'clip-path': 'url(#' + id + ')' }, svg);
    function curve(u, colour, width, op) {
      var pts = [];
      for (var i = 1; i <= 260; i++) {
        var x = 10.4 * Math.pow(i / 260, 1.7), y;
        if (Math.abs(k.r) < 1e-2) y = Math.pow(u / Math.pow(x, k.a), 1 / (1 - k.a));
        else { var q = (Math.pow(u, k.r) - k.a * Math.pow(x, k.r)) / (1 - k.a); if (q <= 0) { if (k.r > 0) break; continue; } y = Math.pow(q, 1 / k.r); }
        if (y < 40) pts.push([X(x), Y(y)]);
      }
      if (pts.length > 1) PNP.el('path', { d: PNP.path(pts), fill: 'none', stroke: colour, 'stroke-width': width, opacity: op || 1 }, g);
    }
    for (var n = 1; n < 10; n++) curve(n * 0.95, INK, 1, 0.12);
    function budget(p, inc, dash, width) { PNP.el('path', { d: 'M' + X(0) + ' ' + Y(inc) + 'L' + X(inc / p) + ' ' + Y(0), stroke: INK, 'stroke-width': width, 'stroke-dasharray': dash, fill: 'none' }, g); }
    PNP.el('path', { d: 'M' + X(0) + ' ' + Y(0) + 'L' + X(0) + ' ' + Y(k.m) + 'L' + X(k.m / k.p) + ' ' + Y(0) + 'Z', fill: BLUE, opacity: 0.06 }, g);
    budget(P0, k.m, null, 1.2); budget(k.p, k.e, '3 5', 1.6); budget(k.p, k.m, null, 2.4);
    curve(k.u0, BLUE, 2.6); curve(k.u1, RED, 2.6);
    PNP.el('path', { d: 'M' + X(0) + ' ' + m.t + 'V' + Y(0) + 'H' + (w - m.r), stroke: INK, 'stroke-width': 1.5, fill: 'none' }, svg);
    var t = PNP.el('text', { x: w - m.r, y: Y(0) + 17, 'text-anchor': 'end', class: 'lab-t' }, svg); t.textContent = 'good x';
    t = PNP.el('text', { x: 10, y: m.t + 4, class: 'lab-t', transform: 'rotate(-90 10 ' + (m.t + 4) + ')', 'text-anchor': 'end' }, svg); t.textContent = 'good y';
    [['A', k.A, BLUE], ['B', k.B, INK], ['C', k.C, RED]].forEach(function (p) {
      PNP.el('line', { x1: X(p[1].x), x2: X(p[1].x), y1: Y(p[1].y), y2: Y(0) + 26, stroke: p[2], 'stroke-width': 1, 'stroke-dasharray': '2 4' }, svg);
      PNP.el('circle', { cx: X(p[1].x), cy: Y(p[1].y), r: 11, fill: p[2], stroke: '#fff', 'stroke-width': 2 }, svg);
      var q = PNP.el('text', { x: X(p[1].x), y: Y(p[1].y) + 4.2, 'text-anchor': 'middle', fill: '#fff', 'font-weight': 700, 'font-size': 12 }, svg); q.textContent = p[0];
    });
    function arrow(from, to, y, colour, word) {
      var a = X(from), b = X(to), d = b < a ? -1 : 1, far = Math.abs(b - a) > 9;
      if (Math.abs(b - a) > 1) PNP.el('path', { d: 'M' + a + ' ' + y + 'H' + (far ? b - d * 7 : b), stroke: colour, 'stroke-width': 4, fill: 'none' }, svg);
      if (far) PNP.el('path', { d: 'M' + b + ' ' + y + 'l' + (-d * 10) + ' -6v12z', fill: colour }, svg);
      var mid = Math.max(a, b) + 10, tx = PNP.el('text', { x: mid > w - 130 ? Math.min(a, b) - 10 : mid, y: y + 4, 'text-anchor': mid > w - 130 ? 'end' : 'start', class: 'lab-t' }, svg); tx.textContent = word + ' ' + num(to - from);
    }
    arrow(k.A.x, k.B.x, Y(0) + 36, BLUE, 'Substitution'); arrow(k.B.x, k.C.x, Y(0) + 60, RED, 'Income');
  }

  function words(k) {
    // rounded parts first, so the numbers shown always add up
    var round = function (v, d) { return +v.toFixed(d); };
    var se = round(k.B.x - k.A.x, 2), ie = round(k.C.x - k.B.x, 2), d = se + ie, up = k.p > P0, out = $('.c-words');
    if (Math.abs(k.p - P0) < 0.005) { out.textContent = 'The price has not changed, so A, B and C are the same choice. Move the price of x.'; } else {
      out.innerHTML = 'The price of x ' + (up ? 'rises' : 'falls') + ' from 1.00 to ' + k.p.toFixed(2) + ', and the consumer buys <b>' + num(Math.abs(d)) + ' ' + (d < 0 ? 'fewer' : 'more') + '</b> units. <b class="t-blue">' + num(Math.abs(se)) + '</b> of that is because y now looks ' + (up ? 'cheaper' : 'dearer') + ' by comparison, and <b class="t-red">' + num(Math.abs(ie)) + '</b> because the same income buys ' + (up ? 'less' : 'more') + '. ' + (up ? 'Topping income up to ' : 'Cutting income to ') + k.e.toFixed(2) + ' would leave them exactly as well off as before.';
    }
    // the exact Slutsky equation, at the new choice C
    var share = k.p * k.C.x / k.m, base = k.C.x / k.p, S = -base * k.s * (1 - share), I = base * share;
    $('[data-n="total"]').textContent = num(round(S, 3) - round(I, 3), 3); $('[data-n="sub"]').textContent = num(S, 3); $('[data-n="inc"]').textContent = num(I, 3);
    $('[data-n="el"]').textContent = num((S - I) * k.p / k.C.x, 2);
  }

  function update() {
    var k = solve();
    if (scene.ok) {
      scene.state = { a: k.a, r: k.r, px: k.p, py: 1, m: k.m }; scene.best = k.u1;
      scene.points = Math.abs(k.p - P0) < 0.005 ? [{ x: k.C.x, y: k.C.y, name: 'C', colour: RED }] : [{ x: k.A.x, y: k.A.y, name: 'A', colour: BLUE }, { x: k.C.x, y: k.C.y, name: 'C', colour: RED }];
      scene.draw();
    }
    plane(k); words(k);
    document.querySelectorAll('.consumer .seg button').forEach(function (b) { b.setAttribute('aria-pressed', String(Math.abs(+b.dataset.value - k.s) < 0.01)); });
  }
  PNP.fit($('.plane'), update);
})();
