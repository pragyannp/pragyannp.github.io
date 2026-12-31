/* gap-live.js: the ETF project, to try out. Three questions.
   Guess the gap       ten invented pairs of close twins. The visitor says up or down, the model gives a range, then the month passes
   Catch the spring    how fast, how wide, how dear: where one would turn around, and what a year leaves
   Hold it with twins  how far a fund may drift from its twins, and how much of it one can hold */
(function () {
  'use strict';
  var G = window.PNP_GAP, root = document.querySelector('[data-live="gap"]'); if (!G || !root) return;
  var P = window.PNP, K = window.PNP_K, C = P.C, D = G.D, SUN = '#ffe3a6', one = function (q) { return root.querySelector(q); }, all = function (q) { return [].slice.call(root.querySelectorAll(q)); }, words = one('.c-words'), mode = 'guess';
  var num = function (v, d) { return (v < 0 && Number(v.toFixed(d)) !== 0 ? '−' : '') + Math.abs(v).toFixed(d); }, pc = function (v, d) { return num(100 * v, d === undefined ? 2 : d) + '%'; }, signed = function (v, d) { return (Number((100 * v).toFixed(d === undefined ? 2 : d)) > 0 ? '+' : '') + pc(v, d); };
  var facts = function (node, rows) { node.innerHTML = rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd><b>' + r[1] + '</b></dd></div>'; }).join(''); };
  function line(ctx, pts, color, w, dash) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); pts.forEach(function (p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); ctx.stroke(); ctx.setLineDash([]); }
  function dice(seed) { var a = seed % 2147483646 + 1; return function () { a = a * 48271 % 2147483647; return (a - 1) / 2147483646; }; }

  // ---------- 1. ten gaps ----------
  var ROUNDS = 10, SEE = 12, CALM = 0.5, MOOD = 0.6, deck, at, open, last, mine;
  function deal() { deck = []; mine = []; at = 0; open = 0; for (var i = 0; i < ROUNDS; i++) { var p = G.pair(Math.random, 25), past = p.gaps.slice(0, 24), way = [0], y = 0; past.slice(-SEE).forEach(function (g) { y += g; way.push(y); }); deck.push({ way: way, range: G.look(past, p.lastDay, 'EU', CALM, 1), next: p.gaps[24], day: p.lastDay }); } }
  var right = function () { return mine.filter(function (m, i) { return m * deck[i].next > 0; }).length; }, held = function () { return mine.filter(function (_, i) { var d = deck[i]; return d.next >= d.range.low && d.next <= d.range.high; }).length; };
  function look() {
    var d = deck[at], done = open > 0, end = done && at === ROUNDS - 1, n = mine.length, r = right(), h = held(), won = mine.reduce(function (a, m, i) { return a + m * deck[i].next; }, 0) * 1e4, cost = n * D.cost * 1e4;
    one('.gp-step').textContent = 'Pair ' + (at + 1) + ' of ' + ROUNDS; one('.gp-two').hidden = done; var go = one('.gp-next'); go.hidden = !done; go.textContent = end ? 'Ten new pairs' : 'The next pair';
    one('.gp-note').textContent = done ? 'It moved by ' + signed(d.next) + (d.next >= d.range.low && d.next <= d.range.high ? ', inside the range.' : ', outside of the range!') : 'Against its twins, of course. The whole market may do what it likes.';
    one('.gp-marks').innerHTML = [['Direction', function (i) { return mine[i] * deck[i].next > 0; }], ['Range', function (i) { return deck[i].next >= deck[i].range.low && deck[i].next <= deck[i].range.high; }]].map(function (row) { var s = ''; for (var i = 0; i < ROUNDS; i++) s += '<i class="' + (i >= n ? '' : row[1](i) ? 'yes' : 'no') + '"></i>'; return '<p><span>' + row[0] + '</span>' + s + '</p>'; }).join('');
    facts(one('.gp-score'), [['You were right', n ? r + ' of ' + n : '…'], ['The range held', n ? h + ' of ' + n : '…'], ['Left after costs', n ? (won - cost < -0.5 ? '−' : '') + '$' + Math.abs(won - cost).toFixed(0) : '…']]);
    if (!n) words.innerHTML = 'Here is a fund, and how far it has moved away from ten funds that are nearly the same. <strong>Will it be higher or lower in a month?</strong> You guess the direction, and my model only says how far it can go. Ten pairs, 10,000 dollars on each. Good luck!';
    else if (!end) words.innerHTML = (d && done ? (mine[at] * d.next > 0 ? 'Right! ' : 'No, the other way. ') : '') + 'So far you’ve earned ' + num(won, 0) + ' dollars with your guesses, and the trades have cost ' + num(cost, 0) + '. ' + (n < 4 ? 'Do you see a pattern already? Everybody does.' : 'And the range has held in ' + h + ' of ' + n + '.');
    else words.innerHTML = 'You were right in <strong>' + r + ' of 10</strong>, and the range held in <strong>' + h + ' of 10</strong>. ' + (r > 7 ? 'Impressive! But one visitor in eighteen gets this far by tossing a coin, so please play once more before you call your bank.' : r > 3 ? 'That’s what a coin does, and my forest with its 126 features did no better in seven years.' : 'A coin would have done better. Don’t be sad, in the exam my forest lost against a coin as well.') + (h < 7 ? ' My range usually holds in eight, so today it had a bad day.' : '') + ' Your guesses made ' + num(won, 0) + ' dollars, and the trades cost ' + num(cost, 0) + '.';
    game.soon();
  }
  function say(m) { return function () { if (open) return; mine.push(m); open = K.calm ? 1 : 0.001; last = 0; look(); if (!K.calm) requestAnimationFrame(walk); one('.gp-next').focus({ preventScroll: true }); }; }
  function walk(t) { if (!last) last = t; open = Math.min(1, open + (t - last) / 900); last = t; game.draw(); if (open < 1) requestAnimationFrame(walk); }
  one('.gp-up').addEventListener('click', say(1)); one('.gp-down').addEventListener('click', say(-1));
  one('.gp-next').addEventListener('click', function () { if (at === ROUNDS - 1) deal(); else { at++; open = 0; } look(); one('.gp-up').focus({ preventScroll: true }); });
  var game = K.board(one('.gp-game'), function (ctx, W, H) {
    if (!deck) return; var d = deck[at], slim = W < 480, L = slim ? 48 : 58, R = W - 20, top = 16, low = H - 32, now = d.way[SEE], big = Math.max(0.004, Math.max.apply(null, d.way.concat(now + d.range.high, now + d.next).map(Math.abs)), Math.abs(now + d.range.low)) * 1.08;
    var X = function (m) { return L + (R - L) * m / (SEE + 1.25); }, Y = function (v) { return (top + low) / 2 - v / big * (low - top) / 2; }, step = big > 0.012 ? 0.01 : big > 0.006 ? 0.005 : 0.002, size = slim ? 12 : 13.5;
    for (var v = -Math.floor(big / step) * step; v <= big; v += step) { line(ctx, [[L, Y(v)], [R, Y(v)]], Math.abs(v) < 1e-9 ? C.ink : 'rgba(36,36,74,.14)', 1); K.text(ctx, Math.abs(v) < 1e-9 ? '0' : signed(v, 1), L - 8, Y(v) + 4.5, { align: 'right', size: size }); }
    K.text(ctx, 'twelve months ago', L, H - 10, { size: size }); K.text(ctx, 'today', X(SEE) - 4, H - 10, { align: 'right', size: size });
    ctx.fillStyle = SUN; K.round(ctx, X(SEE) + 5, Y(now + d.range.high), X(SEE + 1) - X(SEE) + 4, Y(now + d.range.low) - Y(now + d.range.high), 5); ctx.fill();
    line(ctx, d.way.map(function (y, m) { return [X(m), Y(y)]; }), C.ink, 3); K.dot(ctx, X(SEE), Y(now), 6, C.ink, '#fff', 2);
    if (open) { var u = K.ease(open), x = X(SEE + u), y = Y(now + d.next * u); line(ctx, [[X(SEE), Y(now)], [x, y]], C.redMark, 3.4); K.dot(ctx, x, y, 7.5, C.redMark, '#fff', 2.5); }
  });

  // ---------- 2. the spring ----------
  var year = 0;
  var MONTH = 365.25 / 12, half = function (k) { return k === 25 ? D.close.half * MONTH : k < 25 ? 1.5 * Math.pow(D.close.half * MONTH / 1.5, k / 25) : D.close.half * MONTH * Math.pow(120 / (D.close.half * MONTH), (k - 25) / 35); }, wide = function (k) { return k === 14 ? D.close.stretch : k < 14 ? 0.0002 * Math.pow(D.close.stretch / 0.0002, k / 14) : D.close.stretch * Math.pow(0.02 / D.close.stretch, (k - 14) / 46); };
  var days = function (d) { return d < 14 ? num(d, 1) + ' days' : d < 60 ? num(d / 7, 1) + ' weeks' : num(d / MONTH, 1) + ' months'; };
  var gH = P.slider('gp-half', function (k) { return days(half(k)); }, later), gW = P.slider('gp-wide', function (k) { return pc(wide(k)); }, later), gC = P.slider('gp-cost', function (k) { return pc(k / 1e4); }, later), gF = P.slider('gp-fee', function (k) { return k ? pc(k / 2000) : 'nothing'; }, later);
  function now() { var b = G.band(half(gH()) / MONTH, wide(gW()), gC() / 1e4); b.fee = gF() / 2000; b.left = b.year - b.fee; return b; }
  function catches() {
    var b = now(), start = gH() === 25 && gW() === 14 && gC() === 8 && gF() === 11, w = wide(gW());
    words.innerHTML = 'You buy the cheap one when it is <strong>' + pc(b.open, b.open < 0.001 ? 3 : 2) + '</strong> too cheap, and turn around on the other side. A year brings ' + pc(b.year) + ' after the costs of the trades, and borrowing takes ' + pc(b.fee) + '. ' + (b.left > 0.0005 ? '<strong>' + pc(b.left) + ' a year stay with you.</strong> ' + (w > 0.0015 ? 'A nice business! Only that the spring between close twins isn’t this wide. I’ve looked.' : 'So for somebody with your costs there’s something to earn. It takes a fast machine, though, and I had one evening a month.') : '<strong>Nothing stays with you.</strong> ' + (start ? 'This is what I measured. The spring is there, and it’s thinner than the fee at the door.' : b.year < 0.0002 ? 'One hardly ever gets to trade at all.' : 'The bank earns, and so does the lender.'));
    facts(one('.gp-year'), [['What stays, a year', signed(b.left)], ['Rounds in a year', b.rounds < 0.05 ? 'hardly any' : num(b.rounds, b.rounds < 10 ? 1 : 0)], ['Sharpe ratio without any costs', num(b.sharpe, 1)]]); spring.soon();
  }
  var spring = K.board(one('.gp-spring'), function (ctx, W, H) {
    var b = now(), s = wide(gW()), N = 500, u = dice(20161 + 97 * year), keep = Math.exp(-b.pull / N), jump = s * Math.sqrt(1 - keep * keep), x = s * G.normal(u), pts = [x], slim = W < 480, L = slim ? 50 : 62, R = W - 12, top = 12, low = H - 30, big = Math.max(3.4 * s, b.open * 1.15), size = slim ? 12 : 13.5;
    for (var i = 0; i < N; i++) { x = x * keep + jump * G.normal(u); pts.push(x); } var X = function (k) { return L + (R - L) * k / N; }, Y = function (v) { return (top + low) / 2 - v / big * (low - top) / 2; };
    line(ctx, [[L, Y(0)], [R, Y(0)]], 'rgba(36,36,74,.35)', 1); [b.open, -b.open].forEach(function (v) { line(ctx, [[L, Y(v)], [R, Y(v)]], '#d99a1e', 2, [6, 5]); K.text(ctx, signed(v), L - 7, Y(v) + 4.5, { align: 'right', size: size }); }); K.text(ctx, '0', L - 7, Y(0) + 4.5, { align: 'right', size: size });
    var side = 0, from = 0, flush = function (k) { if (k > from) line(ctx, pts.slice(from, k + 1).map(function (v, j) { return [X(from + j), Y(v)]; }), side > 0 ? C.greenMark || '#2b9b88' : side < 0 ? C.redMark : '#9b9cb8', 1.8); from = k; };
    pts.forEach(function (v, k) { var want = v <= -b.open ? 1 : v >= b.open ? -1 : side; if (want !== side) { flush(k); side = want; K.dot(ctx, X(k), Y(v), 4.5, '#fff', C.ink, 1.8); } }); flush(N);
    K.text(ctx, 'January', L, H - 9, { size: size }); K.text(ctx, 'December', R, H - 9, { align: 'right', size: size });
  });
  one('.gp-again').addEventListener('click', function () { year++; spring.soon(); });

  // ---------- 3. holding ----------
  var tightOf = function (k) { return 0.001 * Math.pow(80, k / 60); }, USUAL = 0.7;
  var gT = P.slider('gp-tight', function (k) { return pc(tightOf(k), 1); }, later), gL = P.slider('gp-last', function (k) { return pc(k / 10 * tightOf(gT ? gT() : 24)); }, later), gD = P.slider('gp-day', function (k) { return k ? k + '%' : 'nothing'; }, later), gR = P.slider('gp-risk', function (k) { return pc(k / 2000) + ' of all I have'; }, later);
  one('#gp-place').addEventListener('change', later);
  function range(t, lastGap, day, place) { var own = lastGap / t, h = G.half(t, [own, (own + 2 * USUAL) / 3, (own + 11 * USUAL) / 12], MOOD, day, 1, place), kind = G.kindOf(t), noise = D.back[kind] * day; return { kind: kind, half: h, noise: noise }; }
  function hold() {
    var t = tightOf(gT()), gap = gL() / 10 * t, day = gap * gD() / 100, r = range(t, gap, day, one('#gp-place').value), risk = gR() / 2000, share = risk / r.half, odd = Math.abs(gap - r.noise) > r.half; one('output[for="gp-last"]').textContent = pc(gap);
    words.innerHTML = 'These are <strong>' + r.kind + '</strong>. In eight months out of ten the fund ends between <strong>' + signed(-r.half - r.noise) + ' and ' + signed(r.half - r.noise) + '</strong> of them. ' + (day && Math.abs(r.noise) > 0.00005 ? pc(r.noise) + ' of last month’s gap was probably only the closing price, so the range has moved down. ' : '') + (odd ? 'And last month’s gap was so large that somebody should look at it: a payout, a split, or simply a wrong price?' : share >= 1 ? 'With such good twins you could put everything on this pair, but please don’t.' : 'So with your nerves it may be ' + pc(share, share < 0.1 ? 1 : 0) + ' of all you have.');
    one('.gp-most').innerHTML = '<div class="tf-line"><span>This pair</span><i style="width:' + (62 * Math.min(1, share)).toFixed(1) + '%;background:' + C.blueMark + '"></i><b>' + (share >= 1 ? 'all of it' : pc(share, share < 0.1 ? 1 : 0)) + '</b></div>'; stay.soon();
  }
  var stay = K.board(one('.gp-hold'), function (ctx, W, H) {
    var place = one('#gp-place').value, t = tightOf(gT()), gap = gL() / 10 * t, day = gap * gD() / 100, me = range(t, gap, day, place), rows = [['Close', 0.003], ['Middling', 0.01], ['Distant', 0.035]].map(function (k) { var r = range(k[1], USUAL * k[1], 0, place); return [k[0], -r.half, r.half, '#c9cadb']; }); rows.push(['Yours', -me.half - me.noise, me.half - me.noise, C.blueMark]);
    var slim = W < 480, size = slim ? 13 : 14.5, L = slim ? 72 : 92, R = W - 14, big = Math.max.apply(null, rows.map(function (r) { return Math.max(-r[1], r[2]); })) * 1.06, X = function (v) { return (L + R) / 2 + v / big * (R - L) / 2; }, h = (H - 34) / rows.length, step = big > 0.12 ? 0.1 : big > 0.05 ? 0.04 : 0.02;
    for (var v = -Math.floor(big / step) * step; v <= big; v += step) { line(ctx, [[X(v), 6], [X(v), H - 28]], Math.abs(v) < 1e-9 ? C.ink : 'rgba(36,36,74,.14)', 1); K.text(ctx, Math.abs(v) < 1e-9 ? '0' : signed(v, 0), X(v), H - 9, { align: 'center', size: size - 1 }); }
    rows.forEach(function (r, i) { var y = 6 + h * i; K.text(ctx, r[0], L - 10, y + h / 2 + 5, { align: 'right', size: size, weight: i === 3 ? 700 : 400, color: C.ink }); ctx.fillStyle = r[3]; K.round(ctx, X(r[1]), y + h * 0.2, Math.max(4, X(r[2]) - X(r[1])), h * 0.6, 6); ctx.fill(); });
  });

  var wait = 0; function later() { if (!wait) wait = requestAnimationFrame(function () { wait = 0; show(); }); }
  function show() { if (mode === 'guess') look(); else if (mode === 'spring') catches(); else hold(); }
  P.segmented(one('.kind'), function (v) { mode = v; ['guess', 'spring', 'hold'].forEach(function (m) { one('.for-' + m).hidden = m !== v; }); [game, spring, stay].forEach(function (b) { b.size(); }); show(); });
  deal(); P.fit(root, function () { [game, spring, stay].forEach(function (b) { b.size(); }); if (!root.dataset.ready) { show(); root.dataset.ready = '1'; } });
})();
