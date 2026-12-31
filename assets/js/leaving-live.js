/* leaving-live.js: the customer project, to try out. Three questions.
   Keep one customer     six answers, the hazard of the next 24 months, and whether a call is worth its price
   Choose a thousand     three real experiments and three ways of choosing whom to ask (Qini curves)
   Live through a year   the value at risk of a whole portfolio of customers */
(function () {
  'use strict';
  var L = window.PNP_LEAVING, root = document.querySelector('[data-live="leaving"]'); if (!L || !root) return;
  var P = window.PNP, K = window.PNP_K, C = P.C, D = L.D, one = function (q) { return root.querySelector(q); }, all = function (q) { return [].slice.call(root.querySelectorAll(q)); }, words = one('.c-words'), mode = 'one';
  var pc = function (v, d) { return (100 * v).toFixed(d === undefined ? (v < 0.0995 ? 1 : 0) : d) + '%'; }, usd = function (v) { return (v < 0 ? '−$' : '$') + (Math.abs(v) < 99.5 ? Math.abs(v).toFixed(2) : P.fmt(Math.round(Math.abs(v)))); }, big = function (v) { return v >= 1e6 ? '$' + (v / 1e6).toFixed(v >= 1e7 ? 1 : 2) + ' million' : '$' + P.fmt(Math.round(v / 100) * 100); }, months = function (v) { return v === 1 ? '1 month' : v + ' months'; };
  function line(ctx, pts, color, w, dash) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); pts.forEach(function (p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); ctx.stroke(); ctx.setLineDash([]); }
  var facts = function (rows) { return rows.map(function (v) { return '<div><dt>' + v[0] + '</dt><dd><b>' + v[1] + '</b></dd></div>'; }).join(''); };

  // ---------- 1. one customer ----------
  var get = { contract: P.slider('le-contract', months, later), handset: P.slider('le-handset', function (v) { return v ? (v === 1 ? '1 month old' : v + ' months old') : 'new'; }, later), bill: P.slider('le-bill', function (v) { return '$' + v + ' a month'; }, later), minutes: P.slider('le-minutes', function (v) { return v ? P.fmt(v) + ' minutes' : 'never'; }, later), now: P.slider('le-now', function (v) { return v === 1 ? 'as always' : v < 1 ? Math.round(100 - 100 * v) + '% less' : Math.round(100 * v - 100) + '% more'; }, later), help: P.slider('le-help', function (v) { return v ? v + ' a month' : 'none'; }, later) };
  var psi = P.slider('le-psi', function (v) { return v ? v + '%' : 'nothing'; }, later), cost = P.slider('le-cost', function (v) { return v ? '$' + v.toFixed(2) : 'nothing'; }, later), NEXT = 24, shown = null, goal = null, walking = false;
  var TRY = [{ contract: 20, handset: 4, bill: 55, minutes: 600, now: 1.1, help: 0 }, { contract: 11, handset: 11, bill: 75, minutes: 400, now: 0.8, help: 1 }, { contract: 11, handset: 10, bill: 100, minutes: 200, now: 0.75, help: 0 }];
  one('.le-tries').addEventListener('click', function (e) { var b = e.target.closest('button'), t = b && TRY[+b.dataset.try]; if (!t) return; Object.keys(t).forEach(function (k) { var i = one('#le-' + k); i.value = t[k]; i.dispatchEvent(new Event('input', { bubbles: true })); }); });
  function customer() {
    var who = {}; Object.keys(get).forEach(function (k) { who[k] = get[k](); });
    var way = L.path(who, NEXT), e = way[0], r = L.call(e, who.bill, 1 - psi() / 100, cost()), rank = L.place(e), pays = r.worth > 0, twelve = 1 - Math.exp(-way.slice(0, 12).reduce(function (a, v) { return a + Math.exp(v); }, 0));
    one('.le-card').classList.toggle('call', pays); one('.le-say').textContent = pays ? 'Pick up the phone!' : r.chance < 0.015 ? 'Let sleeping dogs lie' : 'Better not call';
    one('.le-why').textContent = 'A call saves ' + usd(r.worth + cost()) + ' of margin on average and costs ' + usd(cost()) + (pays ? ', so it earns ' + usd(r.worth) + '.' : r.chance < 0.015 ? '. They are fine. A call could only wake them up.' : '. The risk is there, but the offer is too weak for this bill.');
    words.innerHTML = 'This customer leaves in the coming month with a chance of <strong>' + pc(r.chance) + '</strong>, ' + (rank > 0.985 ? 'more than nearly anybody else' : rank < 0.03 ? 'less than nearly anybody else' : 'more than ' + Math.round(100 * rank) + ' of 100 others') + '. Within a year it would be <strong>' + pc(twelve, 0) + '</strong>, if nothing changed but the calendar. ' + (pays ? 'Move the last two sliders and see how good an offer has to be.' : 'Would a cheaper call change your mind, or a better offer?');
    one('.le-note').textContent = 'A small copy of my model, which knows six answers instead of all of them. If the offer worked only as well as the real calls in Belgium, hardly anybody would be worth $5.';
    goal = way; if (!shown || K.calm) { shown = way.slice(); path.soon(); crowd.soon(); } else if (!walking) { walking = true; requestAnimationFrame(walk); }
  }
  function walk() { var far = 0; shown = shown.map(function (v, i) { var d = goal[i] - v; far = Math.max(far, Math.abs(d)); return v + d * 0.18; }); if (far < 0.004) { shown = goal.slice(); walking = false; } path.draw(); crowd.draw(); if (walking) requestAnimationFrame(walk); }
  var path = K.board(one('.le-path'), function (ctx, W, H) {
    if (!shown) return; var h = shown.map(function (e) { return 1 - Math.exp(-Math.exp(e)); }), f = Math.exp(1.645 * D.copy.others), top = Math.max(0.045, Math.min(0.6, Math.max.apply(null, h) * f * 1.05)), x0 = 46, x1 = W - 10, y0 = H - 30, y1 = 14, X = function (k) { return x0 + (x1 - x0) * k / NEXT; }, Y = function (v) { return y0 - (y0 - y1) * Math.min(1, v / top); };
    var by = [0.01, 0.02, 0.05, 0.1, 0.2].filter(function (s) { return top / s <= 5.5; })[0] || 0.2; for (var v = 0; v <= top; v += by) { line(ctx, [[x0, Y(v)], [x1, Y(v)]], v ? 'rgba(36,36,74,.13)' : C.ink, v ? 1 : 1.6); K.text(ctx, Math.round(100 * v) + '%', x0 - 8, Y(v) + 4, { align: 'right', size: 12.5 }); }
    var steps = function (g) { var p = []; h.forEach(function (v, k) { p.push([X(k), Y(g(v))], [X(k + 1), Y(g(v))]); }); return p; }, up = steps(function (v) { return Math.min(1, v * f); }), low = steps(function (v) { return v / f; });
    ctx.fillStyle = 'rgba(100,116,229,.2)'; ctx.beginPath(); up.concat(low.reverse()).forEach(function (p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); ctx.closePath(); ctx.fill(); line(ctx, steps(function (v) { return v; }), C.blueMark, 3.6);
    (W < 420 ? [0, 12, 24] : [0, 6, 12, 18, 24]).forEach(function (k) { K.text(ctx, k ? 'in ' + k + ' months' : 'now', X(k), y0 + 20, { align: k === 24 ? 'right' : k ? 'center' : 'left', size: 12.5 }); }); K.dot(ctx, X(0.5), Y(h[0]), 6.5, C.redMark, '#fff', 2.5);
  });
  var LOW = -7, HIGH = -1, dens = (function () { var e = D.copy.everybody, n = 120, s = 0.13, out = []; for (var i = 0; i <= n; i++) { var x = LOW + (HIGH - LOW) * i / n, y = 0; e.forEach(function (v) { y += Math.exp(-0.5 * Math.pow((x - v) / s, 2)); }); out.push([x, y]); } var m = Math.max.apply(null, out.map(function (p) { return p[1]; })); return out.map(function (p) { return [p[0], p[1] / m]; }); })();
  var crowd = K.board(one('.le-all'), function (ctx, W, H) {
    if (!shown) return; var y0 = H - 26, X = function (v) { return 8 + (W - 16) * (v - LOW) / (HIGH - LOW); }, Y = function (v) { return y0 - (y0 - 38) * v; }, at = K.clamp(shown[0], LOW + 0.05, HIGH - 0.05), pts = dens.map(function (p) { return [X(p[0]), Y(p[1])]; }), shade = function (list, c) { if (list.length < 2) return; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(list[0][0], y0); list.forEach(function (p) { ctx.lineTo(p[0], p[1]); }); ctx.lineTo(list[list.length - 1][0], y0); ctx.closePath(); ctx.fill(); };
    shade(pts, '#c9d0f7'); shade(pts.filter(function (p) { return p[0] >= X(at) - 0.5; }), '#f3b6a6'); line(ctx, pts, C.blueMark, 2.4); line(ctx, [[8, y0], [W - 8, y0]], C.ink, 1.6); line(ctx, [[X(at), y0], [X(at), 20]], C.redMark, 2.6); var right = X(at) > W * 0.62; K.text(ctx, 'this customer, ' + pc(1 - Math.exp(-Math.exp(shown[0]))), X(at) + (right ? -8 : 8), 26, { align: right ? 'right' : 'left', size: 14, weight: 700, color: C.ink });
    [0.0025, 0.01, 0.04, 0.16].forEach(function (v) { K.text(ctx, pc(v, v < 0.01 ? 2 : 0), X(Math.log(v)), y0 + 19, { align: 'center', size: 12.5 }); });
  });

  // ---------- 2. a thousand ----------
  var which = 0, share = P.slider('le-share', function (v) { return v === 100 ? 'everybody' : v ? v * 10 + ' of 1,000' : 'nobody'; }, later), WHAT = [['visits', 'e-mail'], ['visits', 'e-mail'], ['customers kept', 'call']];
  P.segmented(one('.le-which'), function (v) { which = +v; later(); });
  var fair = function (c, k) { return c.listens[100] * k / 100; };
  function thousand() {
    var c = D.campaigns[which], k = share(), a = c.listens[k], b = c.risk[k], l = fair(c, k), w = WHAT[which], t = '', whole = c.listens[100], n1 = function (v) { var s = Math.abs(v).toFixed(1); return (v < -0.05 ? '−' : '') + s; };
    one('.le-gain').textContent = (which === 2 ? 'Customers kept' : 'Extra visits') + ' for every 1,000 on the list'; one('.le-got').innerHTML = facts([['Those who listen', n1(a)], ['The riskiest first', n1(b)], ['Draw lots', n1(l)]]);
    if (which === 0) t = k === 0 ? 'Nobody gets an e-mail, and nobody is annoyed. But nobody comes because of you, either.' : k === 100 ? 'Everybody gets the e-mail, and <strong>' + n1(whole) + '</strong> more of 1,000 come to the shop. Now try to stop half of it!' : 'If those who listen are asked first, ' + k * 10 + ' e-mails bring <strong>' + n1(a) + '</strong> extra visits. That’s ' + Math.round(100 * a / whole) + '% of what all 1,000 would bring. The usual list, the riskiest first, brings ' + n1(b) + ', and drawing lots ' + n1(l) + '.';
    else if (which === 1) t = 'This e-mail helps nearly everybody by about the same, so there is little to choose. The riskiest first is even worse than drawing lots here, ' + n1(b) + ' against ' + n1(l) + ' extra visits. People who are far gone don’t come back for trousers.';
    else t = 'A company called customers at risk, and it changed almost nothing, ' + n1(whole) + ' of 1,000 kept, give or take ' + Math.round(1960 * c.error) + '. The curves wobble around zero, mine too. <strong>What isn’t there can’t be ranked</strong>, and I’d rather show you that than hide it.';
    words.innerHTML = t; qini.soon();
  }
  var qini = K.board(one('.le-qini'), function (ctx, W, H) {
    var c = D.campaigns[which], k = share(), v = c.listens.concat(c.risk), hi = Math.max.apply(null, v) * 1.08, lo = Math.min(0, Math.min.apply(null, v) * 1.08), x0 = 46, x1 = W - 14, y0 = H - 32, y1 = 14, X = function (s) { return x0 + (x1 - x0) * s / 100; }, Y = function (g) { return y0 - (y0 - y1) * (g - lo) / (hi - lo); }, by = [1, 2, 5, 10, 20].filter(function (s) { return (hi - lo) / s <= 6; })[0] || 20;
    for (var g = Math.ceil(lo / by) * by; g <= hi; g += by) { line(ctx, [[x0, Y(g)], [x1, Y(g)]], g ? 'rgba(36,36,74,.13)' : C.ink, g ? 1 : 1.6); K.text(ctx, String(g).replace('-', '−'), x0 - 8, Y(g) + 4, { align: 'right', size: 12.5 }); }
    [0, 25, 50, 75, 100].forEach(function (s) { K.text(ctx, s ? s + '%' : 'nobody', X(s), y0 + 21, { align: s === 100 ? 'right' : s ? 'center' : 'left', size: 12.5 }); }); line(ctx, [[X(k), y1], [X(k), y0]], 'rgba(36,36,74,.35)', 1.5, [4, 5]);
    line(ctx, [[X(0), Y(0)], [X(100), Y(c.listens[100])]], C.ink, 1.8, [6, 6]); line(ctx, c.risk.map(function (g, s) { return [X(s), Y(g)]; }), C.redMark, 3); line(ctx, c.listens.map(function (g, s) { return [X(s), Y(g)]; }), C.blueMark, 4);
    K.dot(ctx, X(k), Y(fair(c, k)), 5, C.ink, '#fff', 2); K.dot(ctx, X(k), Y(c.risk[k]), 6.5, C.redMark, '#fff', 2.5); K.dot(ctx, X(k), Y(c.listens[k]), 7.5, C.blueMark, '#fff', 2.5);
  });

  // ---------- 3. a year ----------
  var SIZES = [500, 1000, 2500, 5000, 10000, 25000, 100000, 500000, 1000000], ONCE = [10, 20, 50, 100, 200], people = P.slider('le-people', function (v) { return P.fmt(SIZES[v]); }, later), churn = P.slider('le-churn', function (v) { return v.toFixed(1) + '%'; }, later), weather = P.slider('le-weather', function (v) { return v ? '± ' + v + '%' : 'never'; }, later), level = P.slider('le-level', function (v) { return ONCE[v] + ' years'; }, later), year = null;
  function whole() {
    var n = SIZES[people()], s = weather() / 100, q = ONCE[level()]; year = L.year(n, churn() / 100, s, 1 - 1 / q); var calm = L.year(n, churn() / 100, 0, 1 - 1 / q), more = year.risk / year.mean - 1;
    words.innerHTML = 'In a usual year <strong>' + big(year.mean) + '</strong> of margin walk out of the door. Only one year in ' + q + ' costs more than <strong>' + big(year.risk) + '</strong>, the value at risk, which is ' + Math.round(100 * more) + '% above the usual. ' + (s < 0.02 ? 'Without any weather only luck is left, and luck averages out. This is the lovely thin curve of a spreadsheet, and it gives a false sense of safety.' : 'If all left independently of each other it would be ' + big(calm.risk) + ', so ' + (n >= 10000 ? 'it’s the weather that makes a bad year, and hardly luck.' : 'with so few customers luck still has a word to say.'));
    one('.le-facts').innerHTML = facts([['Customers who leave', P.fmt(Math.round(year.left))], ['Value at risk', big(year.risk)], ['Average beyond it (CVaR)', big(year.tail)]]); hills.soon();
  }
  var hills = K.board(one('.le-year'), function (ctx, W, H) {
    if (!year) return; var y0 = H - 32, wide = year.high - year.low, a = Math.max(0, year.low - 0.06 * wide), b = year.high + 0.1 * wide, X = function (v) { return 10 + (W - 20) * (v - a) / (b - a); }, n = 220, pts = [], m = 0, i; for (i = 0; i <= n; i++) { var x = a + (b - a) * i / n, y = year.density(x); m = Math.max(m, y); pts.push([x, y]); }
    var Y = function (v) { return y0 - (y0 - 46) * v / m; }, xy = function (l) { return l.map(function (p) { return [X(p[0]), Y(p[1])]; }); }, cut = [year.risk, year.density(year.risk)], left = pts.filter(function (p) { return p[0] < year.risk; }).concat([cut]), right = [cut].concat(pts.filter(function (p) { return p[0] > year.risk; }));
    [[left, '#c9d0f7', C.blueMark], [right, '#f3b6a6', C.redMark]].forEach(function (s) { var l = xy(s[0]); ctx.fillStyle = s[1]; ctx.beginPath(); ctx.moveTo(l[0][0], y0); l.forEach(function (p) { ctx.lineTo(p[0], p[1]); }); ctx.lineTo(l[l.length - 1][0], y0); ctx.closePath(); ctx.fill(); line(ctx, l, s[2], 3); });
    line(ctx, [[10, y0], [W - 10, y0]], C.ink, 1.6); line(ctx, [[X(year.risk), y0], [X(year.risk), 34]], C.redMark, 2.4); var turn = X(year.risk) > W * 0.6; K.text(ctx, 'value at risk ' + big(year.risk), X(year.risk) + (turn ? -8 : 8), 30, { align: turn ? 'right' : 'left', size: 14.5, weight: 700, color: C.ink });
    var by = Math.pow(10, Math.floor(Math.log10(b - a))); by = [0.2, 0.5, 1, 2, 5].map(function (f) { return f * by; }).filter(function (s) { return (b - a) / s <= (W < 460 ? 4 : 7); })[0]; for (var v = Math.ceil(a / by) * by; v < b; v += by) if (X(v) > 24 && X(v) < W - 24) K.text(ctx, b >= 1e6 ? '$' + (v / 1e6).toFixed(by < 1e5 ? 2 : 1) + 'm' : '$' + P.fmt(Math.round(v)), X(v), y0 + 21, { align: 'center', size: 12.5 });
  });

  function choose(v) { mode = v; ['one', 'mail', 'year'].forEach(function (m) { all('.for-' + m).forEach(function (n) { n.hidden = m !== v; }); }); show(); boards(); }
  var boards = function () { [path, crowd, qini, hills].forEach(function (b) { b.size(); }); }, wait = 0;
  P.segmented(one('.kind'), choose);
  function later() { cancelAnimationFrame(wait); wait = requestAnimationFrame(show); }
  function show() { if (mode === 'one') customer(); else if (mode === 'mail') thousand(); else whole(); root.dataset.ready = '1'; }
  P.fit(root, function () { boards(); if (!root.dataset.ready) show(); });
})();
