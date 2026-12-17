/* lab-loops.js: stocks, flows, loops and delays.
   grow   a service that spreads by word of mouth. Seven stocks in months, solved with Runge-Kutta:
          N customers (thousand), A, B, E people in training (a delay of D months in three stages),
          S customers the staff can serve, Q service as people remember it, F the customers the managers planned for
   chain  the beer game: four firms, each ordering from the next with Sterman's rule (1989),
          order = expected demand + a (stock wanted - stock + owed + b (wanted on the way - on the way)) */
(function () {
  'use strict';
  var P = window.PNP, BASE = { D: 12, w: 0.5, ads: 0.5, c0: 0.02, c1: 0.9, tq: 2, M: 100, buf: 1.1, adj: 2, quit: 0.05, tf: 3, off: 3 };

  function rates(y, p, cut) {
    var N = y[0], S = Math.max(y[4], 1e-6), now = Math.pow(1 + Math.pow(N / S, 8), -1 / 8), Q = cut.quality ? 1 : y[5], join = (p.ads + (cut.word ? 0 : p.w) * N * Q) * (cut.market ? 1 : 1 - N / p.M), leave = N * (p.c0 + p.c1 * (1 - Q)), on = cut.hire ? 0 : 1, want = p.buf * y[6], d = p.D / 3;
    return [join - leave, on * Math.max(0, p.quit * S + (want - S) / p.adj) - y[1] / d, (y[1] - y[2]) / d, (y[2] - y[3]) / d, y[3] / d - on * (p.quit * S + Math.max(0, S - want) / p.off), (now - y[5]) / p.tq, (N - y[6]) / p.tf];
  }
  function grow(p, cut, months) { // one row a month: [customers, staff can serve, service]
    cut = cut || {}; var on = cut.hire ? 0 : 0.1 * p.D / 3, y = [4, on, on, on, 5, 1, 4], H = 0.05, out = [[4, 5, 1]], mix = function (a, b, h) { return a.map(function (v, i) { return v + h * b[i]; }); };
    for (var t = 1; t <= months; t++) { for (var k = 0; k < 20; k++) { var a = rates(y, p, cut), b = rates(mix(y, a, H / 2), p, cut), c = rates(mix(y, b, H / 2), p, cut), d = rates(mix(y, c, H), p, cut); y = y.map(function (v, i) { return v + H * (a[i] + 2 * b[i] + 2 * c[i] + d[i]) / 6; }); } out.push([y[0], y[4], y[5]]); }
    return out;
  }
  function chain(L, beta, weeks) {
    var FIRST = 10, AFTER = 12, KEEP = 15, ALPHA = 0.4, THETA = 0.3, f = [0, 1, 2, 3].map(function () { return { stock: KEEP, owed: 0, due: Array(L).fill(FIRST), way: FIRST * (L + 1), guess: FIRST, sent: FIRST, cost: 0, orders: [] }; }), bought = [];
    for (var t = 0; t < weeks; t++) {
      var demand = t < 5 ? FIRST : AFTER, asked = [demand, f[0].sent, f[1].sent, f[2].sent], ship = []; bought.push(demand);
      f.forEach(function (x, i) { var came = x.due.shift(); x.stock += came; x.way -= came; var all = asked[i] + x.owed; ship[i] = Math.min(x.stock, all); x.stock -= ship[i]; x.owed = all - ship[i]; x.cost += 0.5 * x.stock + x.owed; });
      f.forEach(function (x, i) { x.guess += THETA * (asked[i] - x.guess); var o = Math.max(0, x.guess + ALPHA * (KEEP - x.stock + x.owed + beta * (FIRST * (L + 1) - x.way))); x.orders.push(o); x.way += o; x.next = o; });
      // Goods leave the next firm up and arrive L weeks later. The factory makes what it ordered last week.
      f.forEach(function (x, i) { x.due.push(i < 3 ? ship[i + 1] : x.sent); }); f.forEach(function (x) { x.sent = x.next; });
    }
    return { bought: bought, firms: f.map(function (x) { return { orders: x.orders, cost: x.cost }; }) };
  }
  window.PNP_LOOPS = { BASE: BASE, grow: grow, chain: chain };

  // ---------- the figure ----------
  var root = document.querySelector('[data-live="loops"]'); if (!root) return;
  var C = P.C, $ = function (i) { return document.getElementById(i); }, mode = 'grow', cut = {}, wait = 0, VIOLET = '#9a7fd1', FIRMS = ['Shop', 'Wholesaler', 'Distributor', 'Factory'], TINT = [C.blueMark, C.greenMark, VIOLET, C.redMark];
  function later() { cancelAnimationFrame(wait); wait = requestAnimationFrame(show); }
  var months = function (v) { return v + (v === 1 ? ' month' : ' months'); }, weeks = function (v) { return v + (v === 1 ? ' week' : ' weeks'); }, delay = P.slider('lo-d', months, later), talk = P.slider('lo-w', function (v) { return (v / 10).toFixed(1).replace('.0', '') + ' in 10 bring a friend a month'; }, later), far = P.slider('lo-l', weeks, later), mind = P.slider('lo-b', function (v) { return v + '%'; }, later);
  P.segmented(root.querySelector('.kind'), function (v) { mode = v; show(); });
  root.querySelectorAll('[data-loop]').forEach(function (b) { b.addEventListener('click', function () { cut[b.dataset.loop] = !cut[b.dataset.loop]; b.setAttribute('aria-pressed', String(!cut[b.dataset.loop])); show(); }); });
  var thousand = function (v) { return P.fmt(Math.round(v * 10) * 100); };

  function map() {
    var box = $('lo-map'); box.querySelectorAll('svg').forEach(function (s) { s.remove(); }); var s = P.el('svg', { viewBox: '0 0 430 318', role: 'img', 'aria-label': 'Causal loops: new customers add customers, customers talk, crowd the service, trigger hiring and use up the market' }, box);
    var arrow = function (d, x, y, angle, loops, colour, sign, sx, sy, slow) { var off = loops.every(function (l) { return cut[l]; }) && loops.length > 0, g = P.el('g', { opacity: off ? 0.2 : 1 }, s); P.el('path', { d: d, fill: 'none', stroke: colour, 'stroke-width': 3.5, 'stroke-dasharray': off ? '4 6' : null }, g); P.el('path', { d: 'M0 0l-12 -6.5v13z', fill: colour, transform: 'translate(' + x + ' ' + y + ') rotate(' + angle + ')' }, g); var t = P.el('text', { x: sx, y: sy, class: 'ref-t halo', 'text-anchor': 'middle', 'font-size': 19 }, g); t.textContent = sign; if (slow) P.el('path', { d: slow, stroke: C.ink, 'stroke-width': 3 }, g); };
    arrow('M338 34C300 2 130 2 92 30', 88, 34, 140, ['word'], C.redMark, '+', 215, 30); arrow('M146 60H278', 286, 60, 0, [], C.ink, '+', 270, 50);
    arrow('M316 80C302 106 290 118 271 127', 261, 131, 154, ['market'], C.greyMark, '−', 308, 126); arrow('M170 133C140 122 118 104 108 88', 104, 81, 238, ['market'], C.greyMark, '+', 128, 127);
    arrow('M340 84C330 190 220 236 132 246', 124, 247, 174, ['quality'], C.blueMark, '−', 247, 226); arrow('M82 236V92', 82, 84, 270, ['quality'], C.ink, '+', 66, 170);
    arrow('M366 84V228', 366, 236, 90, ['hire'], C.greenMark, '+', 384, 218, 'M356 152h20M356 160h20'); arrow('M322 262H136', 128, 262, 180, ['hire'], C.greenMark, '+', 225, 283);
    [[82, 62, 'New customers', 128], [352, 62, 'Customers', 124], [82, 264, 'Service', 84], [366, 264, 'Staff', 76], [214, 148, 'Room left', 88]].forEach(function (n) { P.el('rect', { x: n[0] - n[3] / 2, y: n[1] - 19, width: n[3], height: 38, fill: n[2] === 'Customers' ? C.sun : '#fff', stroke: C.ink, 'stroke-width': 1.5 }, s); var t = P.el('text', { x: n[0], y: n[1] + 5.5, 'text-anchor': 'middle', class: 'ref-t', 'font-size': 15 }, s); t.textContent = n[2]; });
    var t = P.el('text', { x: 385, y: 161, class: 'lab-t halo', 'font-size': 14 }, s); t.textContent = 'delay';
  }
  function showGrow() {
    var p = Object.assign({}, BASE, { D: delay(), w: talk() / 100 }), run = grow(p, cut, 120), ideal = grow(p, Object.assign({}, cut, { quality: true }), 120), at = function (r, m) { return r[m][0]; }, none = !Object.keys(cut).some(function (k) { return cut[k]; }); map();
    var half = function (r) { for (var i = 0; i < r.length; i++) if (r[i][0] >= 50) return i; return null; }, a = half(run), b = half(ideal), worst = run.reduce(function (m, x) { return Math.min(m, x[2]); }, 1);
    root.querySelector('.c-words').innerHTML = none ? 'Customers bring customers, until there are more than the staff can serve. Service slips, people talk less and leave sooner, and new staff arrive <strong>' + months(p.D) + '</strong> late. ' + (a !== null && b !== null ? 'The business reaches 50,000 customers after <strong>' + a + ' months</strong>. If service never slipped, it would take ' + b + '.' : 'After ten years it has <strong>' + thousand(at(run, 120)) + '</strong> customers.') + (a !== null && a - b > 8 ? ' The demand was there. The staff weren’t.' : '')
      : cut.hire && !cut.quality ? 'Nobody is hired, so growth chokes itself. The business stays near <strong>' + thousand(at(run, 120)) + '</strong> customers, however many want to come.' : cut.market ? 'With no limit to the market, growth feeds growth. After ten years there would be <strong>' + thousand(at(run, 120)) + '</strong> customers. Any forecast that forgets its limits looks like this.' : cut.word ? 'Without word of mouth only advertising brings people in. After ten years there are <strong>' + thousand(at(run, 120)) + '</strong> customers. The loop was doing nearly all the work.' : 'With crowding cut, service no longer matters to anyone. The business reaches <strong>' + thousand(at(run, 120)) + '</strong> customers, and hiring makes no difference.';
    var top = Math.max(cut.market ? at(run, 120) : 105, 10) * 1.02, f = P.frame($('lo-time'), { h: 372, x: [0, 120], y: [0, top], xTicks: [0, 24, 48, 72, 96, 120], xFmt: function (v) { return v / 12; }, yFmt: function (v) { return v === 0 ? '0' : v >= 1000 ? P.fmt(v / 1000, v % 1000 ? 1 : 0) + 'm' : v + 'k'; }, xLabel: 'Years', m: { l: 52 }, label: 'Customers and staff capacity over ten years' }), path = function (r, k) { return P.path(r.map(function (x, i) { return [f.sx(i), f.sy(Math.min(top, x[k]))]; })); };
    P.el('path', { d: path(ideal, 0), fill: 'none', stroke: C.ink2, 'stroke-width': 2, 'stroke-dasharray': '6 5' }, f.g); P.el('path', { d: path(run, 1), fill: 'none', stroke: C.greenMark, 'stroke-width': 3 }, f.g); P.el('path', { d: path(run, 0), fill: 'none', stroke: C.ink, 'stroke-width': 3.5 }, f.g);
    P.hover($('lo-time'), f, function (v) { var i = Math.max(0, Math.min(120, Math.round(v))), x = run[i]; return { x: f.sx(i), y: f.sy(Math.min(top, x[0])), html: '<b>Month ' + i + '</b><br>Customers ' + thousand(x[0]) + '<br>Staff can serve ' + thousand(x[1]) + '<br>Service ' + Math.round(100 * x[2]) + '%' }; });
    var sum = function (r) { return r.reduce(function (s, x) { return s + x[0]; }, 0); }, zero = sum(grow(p, cut, 60)), tries = [['Hire and train faster', { D: p.D / 1.2 }], ['Keep more spare staff', { buf: 1 + (p.buf - 1) * 1.2 }], ['Plan on newer numbers', { tf: p.tf / 1.2 }], ['Fill gaps sooner', { adj: p.adj / 1.2 }], ['Give people more to talk about', { w: p.w * 1.2 }], ['Forgive bad service more', { c1: p.c1 / 1.2 }], ['Advertise more', { ads: p.ads * 1.2 }]].map(function (t) { return { n: t[0], v: sum(grow(Object.assign({}, p, t[1]), cut, 60)) / zero - 1 }; }).sort(function (x, y) { return y.v - x.v; });
    var hi = Math.max(0.02, tries[0].v) * 1.15, g = P.frame($('lo-push'), { h: 32 * tries.length + 62, x: [Math.min(0, tries[tries.length - 1].v * 1.15), hi], y: [0, 1], yTicks: [], xn: 5, xFmt: function (v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(Math.round(1000 * v) / 10) + '%'; }, xLabel: 'More customers, added up over five years', m: { l: 236, r: 56, t: 4 }, label: 'Effect of changing each lever by a fifth' }), slim = g.m.l < 150;
    tries.forEach(function (t, i) { var y = 6 + 32 * i, l = P.el('text', { x: 4, y: y + 16, class: 'ref-t' }, g.g); if (slim) { var w = t.n.split(' '); l.textContent = w.slice(0, 2).join(' '); l.setAttribute('y', y + 9); var m = P.el('text', { x: 4, y: y + 23, class: 'ref-t' }, g.g); m.textContent = w.slice(2).join(' '); } else l.textContent = t.n; P.el('rect', { x: Math.min(g.sx(0), g.sx(t.v)), y: y, width: Math.abs(g.sx(t.v) - g.sx(0)), height: 24, fill: i === 0 ? C.redMark : C.blueMark }, g.g); var n = P.el('text', { x: g.sx(Math.max(0, t.v)) + 7, y: y + 17, class: 'lab-t' }, g.g); n.textContent = Math.abs(t.v) < 0.0005 ? 'no effect' : (t.v >= 0 ? '+' : '−') + Math.abs(100 * t.v).toFixed(1) + '%'; });
  }
  function showChain() {
    var r = chain(far(), mind() / 100, 52), peaks = r.firms.map(function (x) { return Math.max.apply(null, x.orders); }), top = Math.max(16, Math.max.apply(null, peaks)) * 1.06, cost = r.firms.reduce(function (s, x) { return s + x.cost; }, 0), low = Math.min.apply(null, r.firms[3].orders.slice(5));
    root.querySelector('.c-words').innerHTML = 'In week 6 customers start buying 12 crates a week, up from 10, and that is the only thing that ever changes. The factory’s orders peak at <strong>' + P.fmt(peaks[3]) + '</strong> a week' + (low < 8 ? (low < 0.5 ? ' and later drop to <strong>nothing</strong>' : ' and later fall to <strong>' + P.fmt(low) + '</strong>') : '') + '. ' + (peaks[3] > 24 ? 'Each firm does something sensible for itself: it orders more while it waits, and forgets what is already on the way.' : 'Counting what is already on the way is enough to keep the chain calm.');
    var f = P.frame($('lo-orders'), { h: 372, x: [1, 52], y: [0, top], xTicks: [1, 13, 26, 39, 52], xLabel: 'Week', yLabel: 'Crates a week', m: { t: 28 }, label: 'Orders of each firm over a year' }), line = function (a, o) { P.el('path', Object.assign({ d: P.path(a.map(function (v, i) { return [f.sx(i + 1), f.sy(v)]; })), fill: 'none' }, o), f.g); };
    r.firms.forEach(function (x, i) { line(x.orders, { stroke: TINT[i], 'stroke-width': 3 }); }); line(r.bought, { stroke: C.ink, 'stroke-width': 2, 'stroke-dasharray': '6 5' });
    P.hover($('lo-orders'), f, function (v) { var i = Math.max(0, Math.min(51, Math.round(v) - 1)); return { x: f.sx(i + 1), y: f.sy(Math.max.apply(null, r.firms.map(function (x) { return x.orders[i]; }))), html: '<b>Week ' + (i + 1) + '</b><br>Customers ' + r.bought[i] + r.firms.map(function (x, k) { return '<br><i style="background:' + TINT[k] + '"></i>' + FIRMS[k] + ' ' + P.fmt(x.orders[i]); }).join('') }; });
    var most = Math.max(600, Math.max.apply(null, r.firms.map(function (x) { return x.cost; }))) * 1.2, g = P.frame($('lo-cost'), { h: 4 * 48 + 50, x: [0, most], y: [0, 1], yTicks: [], xn: 4, xFmt: function (v) { return '$' + P.fmt(v); }, m: { l: 104, r: 20, t: 4 }, label: 'Cost of stock and shortage at each firm' }); r.firms.forEach(function (x, i) { var y = 8 + 48 * i, t = P.el('text', { x: 4, y: y + 21, class: 'ref-t' }, g.g); t.textContent = FIRMS[i]; P.el('rect', { x: g.sx(0), y: y, width: g.sx(x.cost) - g.sx(0), height: 32, fill: TINT[i] }, g.g); var n = P.el('text', { x: g.sx(x.cost) + 7, y: y + 21, class: 'lab-t' }, g.g); n.textContent = '$' + P.fmt(x.cost); });
  }
  function show() { root.querySelectorAll('[data-for]').forEach(function (n) { n.hidden = n.dataset.for !== mode; }); (mode === 'grow' ? showGrow : showChain)(); root.dataset.ready = '1'; }
  P.fit(root, show);
})();
