/* gap-live.js: the ETF project, to try out.
   See the trade     five steps from two funds to the bill, then the same picture with the visitor's own numbers
   Guess the gap     ten invented pairs of close twins. The visitor says higher or lower, the model gives a range, and the month passes
   Choose a market   what the model found in each market, and how much of a fund one can hold there */
(function () {
  'use strict';
  var G = window.PNP_GAP, T = window.PNP_GAP_DRAW, root = document.querySelector('[data-live="gap"]'); if (!G || !T || !root) return;
  var P = window.PNP, K = window.PNP_K, C = P.C, D = G.D, M = D.story.markets, one = function (q) { return root.querySelector(q); }, all = function (q) { return [].slice.call(root.querySelectorAll(q)); }, mode = 'trade', part = T.part, span = T.span, mix = T.mix, line = T.line, text = K.text, fade = T.fade;
  var num = function (v, d) { return (v < 0 && Number(v.toFixed(d)) !== 0 ? '−' : '') + Math.abs(v).toFixed(d); }, pc = function (v, d) { return num(100 * v, d === undefined ? 2 : d) + '%'; }, signed = function (v, d) { return (Number((100 * v).toFixed(d === undefined ? 2 : d)) > 0 ? '+' : '') + pc(v, d); }, usd = function (v) { return (Math.round(v) < 0 ? '−' : '') + '$' + P.fmt(Math.abs(Math.round(v))); };
  // runs step(seconds) while the canvas is in sight and wanted() says so
  function run(cv, wanted, step) { var seen = false, going = false, last = 0; var tick = function (t) { if (!seen || !wanted()) { going = false; return; } step(Math.min(0.06, (t - last) / 1000)); last = t; requestAnimationFrame(tick); }, wake = function () { if (going || !seen || !wanted()) return; going = true; last = performance.now(); requestAnimationFrame(tick); }; new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; wake(); }, { threshold: 0.25 }).observe(cv); return wake; }

  // ---------- 1. the trade ----------
  var MONTH = 365.25 / 12, N = 250, CASH = 1e4, LEN = [6.5, 7, 9, 13, 9], step = 0, clock = 0, on = !K.calm, year = 0, story = all('.gp-story li');
  var half = function (k) { return k === 25 ? D.close.half * MONTH : k < 25 ? 1.5 * Math.pow(D.close.half * MONTH / 1.5, k / 25) : D.close.half * MONTH * Math.pow(120 / (D.close.half * MONTH), (k - 25) / 35); }, wide = function (k) { return k === 14 ? D.close.stretch : k < 14 ? 0.0002 * Math.pow(D.close.stretch / 0.0002, k / 14) : D.close.stretch * Math.pow(0.02 / D.close.stretch, (k - 14) / 46); };
  var days = function (d) { return d < 14 ? num(d, 1) + ' days' : d < 60 ? num(d / 7, 1) + ' weeks' : num(d / MONTH, 1) + ' months'; };
  var gH = P.slider('gp-half', function (k) { return days(half(k)); }, later), gW = P.slider('gp-wide', function (k) { return pc(wide(k)); }, later), gC = P.slider('gp-cost', function (k) { return pc(k / 1e4); }, later), gF = P.slider('gp-fee', function (k) { return k ? pc(k / 2000) : 'nothing'; }, later);
  function bill(own) { var b = own ? G.band(half(gH()) / MONTH, wide(gW()), gC() / 1e4) : G.band(D.close.half, D.close.stretch, D.cost); b.s = own ? wide(gW()) : D.close.stretch; b.trades = 2 * b.rounds * (own ? gC() / 1e4 : D.cost); b.gross = b.year + b.trades; b.fee = own ? gF() / 2000 : D.fee; b.left = b.year - b.fee; return b; }
  // one year of the spring, day by day, and the days on which one would turn around
  function path(b, seed) { var u = T.dice(seed), keep = Math.exp(-b.pull / N), jump = b.s * Math.sqrt(1 - keep * keep), x = b.s * 0.5 * G.normal(u), y = [x], side = 0, turns = []; for (var i = 0; i < N; i++) { x = x * keep + jump * G.normal(u); y.push(x); } y.forEach(function (v, k) { var want = v <= -b.open ? 1 : v >= b.open ? -1 : side; if (want !== side) { turns.push([k, want, side]); side = want; } }); return { y: y, turns: turns }; }
  var BASE = bill(false), SEED = 1; // of the first few hundred years, one with as many swings as an average year has
  for (var z = 1; z < 600; z++) { var q = path(BASE, z), w = q.turns.length - 1; if (w === Math.round(2 * BASE.rounds) && q.turns[0][0] > 12 && q.turns[0][0] < 40 && q.turns[0][1] > 0 && q.turns[w][0] < 235) { SEED = z; break; } }
  var FIRST = path(BASE, SEED), market = (function () { var u = T.dice(77), v = 0, out = [0]; for (var i = 0; i < N; i++) { v += 0.00035 + 0.0085 * G.normal(u); out.push(v); } var end = out[N]; return out.map(function (x, i) { return 100 * Math.exp(x + (0.075 - end) * i / N); }); })();
  var low100 = Math.min.apply(null, market), top100 = Math.max.apply(null, market);

  // rows of coins: what the spring brings, what the trades and the lender take, and what stays
  function coins(ctx, x, y, w, h, b, a) {
    var g = b.gross * CASH, tr = b.trades * CASH, fe = b.fee * CASH, max = Math.max(g, tr, fe, 1), worth = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].find(function (v) { return max / v <= 22; }) || 5000, slim = w < 460, sz = slim ? 12.5 : 14.5, L = slim ? 112 : 150, rh = (h - 18) / 4, r = Math.min(rh * 0.36, (w - L - 62) / 46), n = function (v) { return Math.round(Math.abs(v) / worth); }, stay = g - tr - fe;
    text(ctx, 'On 10,000 dollars, in an average year. One coin is ' + (worth === 1 ? 'a dollar' : P.fmt(worth) + ' dollars'), x, y + 8, { size: sz - 1 });
    [['The spring brings', g, a[0], 1], ['The trades cost', -tr, a[1], 0], ['The lender takes', -fe, a[2], 0], ['What stays', stay, a[3], 1]].forEach(function (q, k) {
      var Y = y + 18 + rh * (k + 0.55), c = n(q[1]), bad = q[1] < 0; if (k === 3) line(ctx, [[x, Y - rh * 0.55], [x + w, Y - rh * 0.55]], C.ink, 1.4); text(ctx, q[0], x, Y + 5, { size: sz, weight: k === 3 ? 700 : 500, color: C.ink });
      for (var i = 0; i < c; i++) { var e = part(q[2], i / Math.max(c, 1) * 0.75, i / Math.max(c, 1) * 0.75 + 0.25); if (!e) break; var X = x + L + r + i * r * 2.08, up = K.ease(e); if (k === 3 && bad) { K.dot(ctx, X, Y, r * up, '#fff', C.redMark, 2); } else if (k === 1 || k === 2) { T.coin(ctx, X, mix(y + 18 + rh * 0.55, Y, up), r); if (e >= 1) line(ctx, [[X - r * 0.8, Y + r * 0.8], [X + r * 0.8, Y - r * 0.8]], C.redMark, 2); } else T.coin(ctx, X, Y, r * up); }
      if (q[2] > 0.85) text(ctx, (k === 1 || k === 2 ? '−' : '') + usd(k === 1 || k === 2 ? -q[1] : q[1]), x + w, Y + 5, { size: sz + 1, weight: 700, align: 'right', color: k === 3 ? (stay < -0.5 ? C.redInk : C.greenInk) : C.ink });
    });
  }

  var scene = K.board(one('.gp-scene'), function (ctx, W, H) {
    var own = step === 5, b = own ? bill(true) : BASE, s = own ? 3 : step, t = clock, slim = W < 480, sz = slim ? 12.5 : 14.5, p = own ? path(b, 5000 + 31 * year) : FIRST, floor = own ? H * 0.58 : H, u = step === 0 ? 0 : step === 1 ? span(t, 0.6, 2.6) : 1, zoom = step === 0 ? 0 : step === 1 ? span(t, 2.8, 5) : 1;
    if (step === 4) { coins(ctx, 4, H * 0.12, W - 8, H * 0.74, BASE, [part(t, 0.3, 2.4), part(t, 2.8, 4.4), part(t, 4.8, 6.4), part(t, 6.9, 7.8)]); return; }
    var spring = s >= 2 ? (step === 2 ? span(t, 0, 1) : 1) : 0, L = (slim ? 50 : 62) + spring * (slim ? 44 : 76), R = W - 14, top = 46, low = floor - 36, mid = (top + low) / 2, big = Math.max(3.4 * b.s, b.open * 1.25), X = function (d) { return L + (R - L) * d / N; }, Y = function (v) { return mid - v / big * (low - top) / 2; }, Y100 = function (v) { return low - (v - low100 + 2) / (top100 - low100 + 4) * (low - top); };
    var ends = [N * part(t, 0.5, 5.4), N, N * part(t, 1, 8.4), N * part(t, 1, 12)], d = own ? N * Math.min(1, t / 14) : K.calm ? N : ends[s], f = Math.floor(Math.min(d, N - 1e-6)), at = function (a) { return a[f] + (a[Math.min(N, f + 1)] - a[f]) * (d - f); }, gap = function (k) { return Y(p.y[k] * zoom); }, base = function (k) { return mix(Y100(market[k]), mid, u); }, fund = function (k) { return base(k) + (gap(k) - mid) * u - (u < 1 ? (1 - u) * p.y[k] * 100 * (low - top) / (top100 - low100 + 4) : 0); };
    // the ruler on the left
    if (step < 2) fade(ctx, 1 - u, function () { [90, 95, 100, 105, 110, 115, 120, 125].forEach(function (v) { if (v > low100 - 2 && v < top100 + 2) { line(ctx, [[L, Y100(v)], [R, Y100(v)]], T.THIN, 1); text(ctx, '$' + v, L - 8, Y100(v) + 5, { size: sz, align: 'right' }); } }); });
    if (step > 0) fade(ctx, step === 1 ? span(t, 3.4, 4.6) : 1, function () { var v = own || s === 3 ? b.open : 0.001, dg = v < 0.001 ? 3 : 2; [v, -v].forEach(function (q) { if (Math.abs(q) < big) { if (s !== 3) line(ctx, [[L, Y(q)], [R, Y(q)]], T.THIN, 1); text(ctx, signed(q, dg), L - 8 - spring * (slim ? 34 : 62), Y(q) + 5, { size: sz, align: 'right' }); } }); });
    var twins = [], me = [], k; for (k = 0; k <= f; k++) { twins.push([X(k), base(k)]); me.push([X(k), fund(k)]); } var hx = X(d), hy = mix(fund(f), fund(Math.min(N, f + 1)), d - f), hb = mix(base(f), base(Math.min(N, f + 1)), d - f); twins.push([hx, hb]); me.push([hx, hy]);
    if (u > 0) { ctx.save(); ctx.globalAlpha *= 0.75 * zoom * (s === 3 ? 0.45 : 1); ctx.fillStyle = '#ffe3a6'; ctx.beginPath(); me.forEach(function (q, i) { ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); twins.slice().reverse().forEach(function (q) { ctx.lineTo(q[0], q[1]); }); ctx.closePath(); ctx.fill(); ctx.restore(); }
    line(ctx, step === 0 ? twins : [[X(0), base(0)]].concat(twins), C.ink, step === 0 ? 5 : 2.6);
    if (s < 3) line(ctx, me, C.blueMark, step === 0 ? 2.6 : 2.4);
    else { // the days while the fund is held are green, the days while it is sold short are red
      [b.open, -b.open].forEach(function (v) { line(ctx, [[L, Y(v)], [R, Y(v)]], '#d99a1e', 2.2, [7, 6]); });
      var from = 0, side = 0, cut = p.turns.filter(function (q) { return q[0] <= d; }).concat([[f, 0, 0]]); cut.forEach(function (q) { line(ctx, me.slice(from, q[0] + 1), side > 0 ? C.greenMark : side < 0 ? C.redMark : T.GREY, 2.4); from = q[0]; if (q[1]) side = q[1]; }); line(ctx, me.slice(-2), side > 0 ? C.greenMark : side < 0 ? C.redMark : T.GREY, 2.4);
      [['too dear, sell', Y(b.open) - 8, C.redInk], ['too cheap, buy', Y(-b.open) + sz + 6, C.greenInk]].forEach(function (q) { ctx.save(); ctx.font = K.font(sz, 640); ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.strokeText(q[0], R, q[1]); ctx.restore(); text(ctx, q[0], R, q[1], { size: sz, align: 'right', weight: 640, color: q[2] }); });
      var hit = null; p.turns.forEach(function (q) { if (q[0] <= d) { K.dot(ctx, X(q[0]), fund(q[0]), 5, '#fff', C.ink, 2); hit = q; } }); var swings = Math.max(0, p.turns.filter(function (q) { return q[0] <= d; }).length - 1), won = swings * 2 * b.open * CASH;
      if (!own) { var head = slim ? 'earned' : 'earned with 10,000 dollars'; text(ctx, head, L, 18, { size: sz, color: C.ink }); ctx.font = K.font(sz); var cx = L + ctx.measureText(head).width + 14; for (k = 0; k < Math.round(won / 5); k++) T.coin(ctx, cx + k * (slim ? 8.4 : 15), 14, slim ? 5.4 : 7.4); if (won) text(ctx, usd(won), R, 19, { size: sz + 2, weight: 700, align: 'right', color: C.ink }); }
      if (hit && d - hit[0] < 16) fade(ctx, 1 - part(d - hit[0], 9, 16), function () { T.tag(ctx, hit[1] > 0 ? 'buy the fund, sell its twins' : 'sell the fund, buy its twins', X(hit[0]), fund(hit[0]) + (hit[1] > 0 ? 25 : -23), { size: sz, fill: hit[1] > 0 ? C.green : '#ffd9c7', color: hit[1] > 0 ? C.greenMark : C.redMark, inside: W }); });
    }
    if (spring) { // the ball that draws the line
      var bx = slim ? 72 : 100, r = slim ? 9 : 12; fade(ctx, spring, function () { line(ctx, [[bx - 24, mid], [L, mid]], C.ink, 2.6); T.coil(ctx, bx, mid, bx, hy, { turns: 6, wide: r * 0.6, w: 2.6 }); line(ctx, [[bx + r, hy], [hx, hy]], T.THIN, 1.4, [3, 5]); T.ball(ctx, bx, hy, r, C.blueMark); if (step === 2) { text(ctx, 'the pull', bx - r - 6, mid + (hy > mid ? 22 : -14), { size: sz, align: 'right', weight: 640, color: C.greenInk }); if (d < N && Math.abs(at(p.y) - p.y[Math.max(0, f - 4)]) > 0.55 * b.s) { var dir = at(p.y) > p.y[Math.max(0, f - 4)] ? -1 : 1; T.arrow(ctx, bx + r + 12, hy - dir * 24, bx + r + 12, hy - dir * 2, C.ink, 2.4); } } }); K.dot(ctx, hx, hy, 4.4, C.blueMark, '#fff', 1.5);
    } else { T.ball(ctx, hx, hb, slim ? 7 : 9, C.ink); T.ball(ctx, hx, hy, slim ? 6 : 7.5, C.blueMark); }
    if (step === 0) { // both baskets hold the same
      var tone = [C.redMark, '#e7a92c', C.greenMark, '#8b79d6', C.greyMark]; [['the fund', C.blueMark], ['its twins', C.ink]].forEach(function (q, i) { var x0 = L + i * (slim ? 128 : 178) * 1; text(ctx, q[0], x0, 18, { size: sz + 1, weight: 700, color: q[1] === C.ink ? C.ink : C.blueInk }); tone.forEach(function (c, j) { fade(ctx, span(t, 0.1 + 0.12 * j, 0.4 + 0.12 * j), function () { T.box(ctx, x0 + (slim ? 62 : 74) + j * (slim ? 11 : 16), slim ? 8 : 6, slim ? 9 : 13, slim ? 9 : 13, 2, c); }); }); }); }
    if (step === 1) { var words = zoom > 0.02 ? 'enlarged ' + Math.round(mix(1, 100, zoom)) + ' times' : 'minus the twins'; fade(ctx, span(t, 0.5, 1), function () { T.tag(ctx, words, R, 18, { size: sz, align: 'right', fill: C.straw, color: '#d99a1e' }); }); fade(ctx, span(t, 5.2, 5.8), function () { text(ctx, 'the gap', L, 22, { size: sz + 2, weight: 700, color: C.ink }); }); }
    if (step === 2) text(ctx, 'the gap hangs on a spring', L, 22, { size: sz + 1, weight: 700, color: C.ink });
    text(ctx, 'January', L, floor - 8, { size: sz }); text(ctx, 'December', R, floor - 8, { size: sz, align: 'right' });
    if (own) coins(ctx, 4, floor + 8, W - 8, H - floor - 12, b, [1, 1, 1, 1]);
  });
  function tell() {
    story.forEach(function (li, i) { li.classList.toggle('on', i === step); li.firstElementChild.setAttribute('aria-expanded', i === step ? 'true' : 'false'); }); one('.gp-on').textContent = step === 5 ? 'Another year' : step === 4 ? 'Change the numbers' : 'Next step'; one('.gp-hold-it').textContent = on ? 'Pause' : 'Play';
    one('.gp-bill').innerHTML = 'On 10,000 dollars a year of swings brings ' + usd(BASE.gross * CASH) + '. The trades cost ' + usd(BASE.trades * CASH) + ', and whoever lends the other fund takes ' + usd(BASE.fee * CASH) + '. So <strong>' + usd(-BASE.left * CASH) + ' are missing</strong>. The pull is real, and too weak to pay for itself.';
    var v = one('.gp-verdict'); v.hidden = step !== 5; if (step !== 5) return; var b = bill(true), start = gH() === 25 && gW() === 14 && gC() === 8 && gF() === 11;
    v.innerHTML = 'Turn around ' + pc(b.open, b.open < 0.001 ? 3 : 2) + ' away from the middle. ' + (b.left * CASH > 0.5 ? '<strong>' + usd(b.left * CASH) + ' stay with you.</strong> ' + (b.s > 0.0015 ? 'But between close twins the gap was never as wide as this. I measured 0.05%.' : 'Somebody with these costs could earn it.') : '<strong>Nothing stays with you.</strong> ' + (start ? 'These are the numbers that I measured. Try a cheaper broker, or a wider gap.' : 'The bills are larger than what the swings bring.'));
  }
  function go(i) { step = i; clock = K.calm ? (i === 5 ? 14 : LEN[i]) : 0; tell(); scene.soon(); play(); }
  var play = run(one('.gp-scene'), function () { return mode === 'trade' && on && !(step < 5 && clock > LEN[step] + 1.6 && step === 4); }, function (dt) { clock += dt; if (step < 4 && clock > LEN[step] + 1.6) go(step + 1); else if (step === 5 && clock > 15.5) { clock = 0; year++; } scene.draw(); });
  story.forEach(function (li, i) { li.firstElementChild.addEventListener('click', function () { if (i !== step) go(i); }); });
  one('.gp-on').addEventListener('click', function () { if (step === 5) { year++; clock = K.calm ? 14 : 0; scene.soon(); } else go(step + 1); if (!on && !K.calm) { on = true; tell(); play(); } });
  one('.gp-hold-it').addEventListener('click', function () { on = !on; if (on && step === 4 && clock > LEN[4]) clock = 0; tell(); play(); });

  // ---------- 2. ten gaps ----------
  var ROUNDS = 10, SEE = 12, CALM = 0.5, deck, turn, open, last, mine;
  function deal() { deck = []; mine = []; turn = 0; open = 0; for (var i = 0; i < ROUNDS; i++) { var p = G.pair(Math.random, 25), past = p.gaps.slice(0, 24), way = [0], y = 0, r = G.look(past, p.lastDay, 'EU', CALM, 1), next = p.gaps[24], daily = [0], v = 0, s = (r.high - r.low) * 0.09, j; past.slice(-SEE).forEach(function (g) { y += g; way.push(y); }); for (j = 0; j < 21; j++) { v += s * G.normal(Math.random); daily.push(v); } for (j = 0; j <= 21; j++) daily[j] += (next - v) * j / 21; deck.push({ way: way, range: r, next: next, daily: daily }); } }
  var hits = function () { return mine.filter(function (m, i) { return m * deck[i].next > 0; }).length; }, inside = function (d) { return d.next >= d.range.low && d.next <= d.range.high; }, held = function () { return mine.filter(function (_, i) { return inside(deck[i]); }).length; };
  function look() {
    var d = deck[turn], over = open >= 1, begun = open > 0, end = over && turn === ROUNDS - 1, n = mine.length - (begun && !over ? 1 : 0), told = mine.slice(0, n), r = told.filter(function (m, i) { return m * deck[i].next > 0; }).length, h = told.filter(function (_, i) { return inside(deck[i]); }).length, won = told.reduce(function (a, m, i) { return a + m * deck[i].next; }, 0) * CASH, cost = n * D.cost * CASH;
    one('.gp-step').textContent = 'Pair ' + (turn + 1) + ' of ' + ROUNDS; one('.gp-two').hidden = begun; var nx = one('.gp-next'); nx.hidden = !over; nx.textContent = end ? 'Ten new pairs' : 'The next pair';
    one('.gp-note').textContent = over ? 'It moved by ' + signed(d.next) + (mine[turn] * d.next > 0 ? '. You were right, ' : '. You were wrong, ') + (inside(d) ? 'and it stayed inside the range.' : 'and it left the range.') : begun ? 'A month passes …' : 'Compared with its twins. The whole market doesn’t matter here.';
    one('.gp-marks').innerHTML = '<p>' + Array.from({ length: ROUNDS }, function (_, i) { return '<i class="' + (i >= n ? '' : mine[i] * deck[i].next > 0 ? 'yes' : 'no') + '"></i>'; }).join('') + '</p>';
    one('.gp-told').innerHTML = !n ? 'You guess the direction, and my model only says how far it can go. Play ten pairs with 10,000 dollars on each.' : !end ? 'You were right in ' + r + ' of ' + n + ', and the range held in ' + h + ' of ' + n + '. Your guesses made ' + usd(won) + ', and the trades cost ' + usd(cost) + '.' : 'You were right in <strong>' + r + ' of 10</strong>, and the range held in <strong>' + h + ' of 10</strong>. ' + (r > 7 ? 'That is a lot. Yet one visitor in eighteen gets this far by tossing a coin, so play once more before you trust it.' : 'A coin gives about five. My forest, with 126 features, did no better in seven years.') + (h < 7 ? ' The range usually holds in eight, so this was a bad round for it.' : '') + ' Your guesses made ' + usd(won) + ', and the trades cost ' + usd(cost) + '.';
    game.soon(); strip.soon();
  }
  function say(m) { return function () { if (open) return; mine.push(m); open = K.calm ? 1 : 0.001; last = 0; look(); if (!K.calm) requestAnimationFrame(walk); }; }
  function walk(t) { if (!last) last = t; open = Math.min(1, open + (t - last) / 2100); last = t; if (open < 1) { game.draw(); requestAnimationFrame(walk); } else { look(); one('.gp-next').focus({ preventScroll: true }); } }
  one('.gp-up').addEventListener('click', say(1)); one('.gp-down').addEventListener('click', say(-1));
  one('.gp-next').addEventListener('click', function () { if (turn === ROUNDS - 1) deal(); else { turn++; open = 0; } look(); one('.gp-up').focus({ preventScroll: true }); });
  var game = K.board(one('.gp-game'), function (ctx, W, H) {
    if (!deck) return; var d = deck[turn], slim = W < 480, L = slim ? 48 : 58, R = W - 10, top = 16, low = H - 32, now = d.way[SEE], reach = d.daily.map(function (v) { return now + v; }), big = Math.max(0.004, Math.max.apply(null, d.way.concat(now + d.range.high, reach).map(Math.abs)), Math.abs(now + d.range.low)) * 1.1, END = SEE + 3.4;
    var X = function (m) { return L + (R - L) * (m < SEE ? m : SEE + (m - SEE) * 3) / END; }, Y = function (v) { return (top + low) / 2 - v / big * (low - top) / 2; }, st = big > 0.012 ? 0.01 : big > 0.006 ? 0.005 : 0.002, size = slim ? 12 : 13.5;
    for (var v = -Math.floor(big / st) * st; v <= big; v += st) { var zero = Math.abs(v) < 1e-9; line(ctx, [[L, Y(v)], [R, Y(v)]], zero ? C.ink : T.THIN, zero ? 2.6 : 1); text(ctx, zero ? '0' : signed(v, 1), L - 8, Y(v) + 4.5, { align: 'right', size: size }); }
    text(ctx, 'a year ago', L, H - 10, { size: size }); text(ctx, 'today', X(SEE), H - 10, { align: W < 460 ? 'right' : 'center', size: size }); text(ctx, 'in a month', R, H - 10, { align: 'right', size: size });
    var over = open >= 1, ok = inside(d), x0 = X(SEE), x1 = X(SEE + 1), hi = Y(now + d.range.high), lo = Y(now + d.range.low); ctx.fillStyle = over ? (ok ? '#bfe5d6' : '#ffd2c2') : '#ffe3a6'; ctx.beginPath(); ctx.moveTo(x0, Y(now)); for (var j = 0; j <= 12; j++) ctx.lineTo(mix(x0, x1, j / 12), mix(Y(now), hi, Math.sqrt(j / 12))); for (j = 12; j >= 0; j--) ctx.lineTo(mix(x0, x1, j / 12), mix(Y(now), lo, Math.sqrt(j / 12))); ctx.closePath(); ctx.fill();
    line(ctx, d.way.map(function (y, m) { return [X(m), Y(y)]; }), C.blueMark, 3); if (!open) T.box(ctx, x0 - 3.5, Math.min(Y(now), Y(0)), 7, Math.abs(Y(now) - Y(0)), 2, '#e7a92c');
    var f = open * 21, k = Math.floor(f), pts = d.daily.slice(0, k + 1).map(function (y, i) { return [mix(x0, x1, i / 21), Y(now + y)]; }), y = k < 21 ? mix(d.daily[k], d.daily[k + 1], f - k) : d.daily[21]; pts.push([mix(x0, x1, open), Y(now + y)]); if (open) line(ctx, pts, C.blueInk, 2.6); if (over) line(ctx, [[x1, hi], [x1, lo]], ok ? C.greenMark : C.redMark, 3); T.ball(ctx, mix(x0, x1, open), Y(now + y), slim ? 8 : 10, C.blueMark);
    if (!open) { fade(ctx, 0.9, function () { T.arrow(ctx, x0 + 22, Y(now) - 10, x0 + 22, Y(now) - 36, C.ink, 2.2); T.arrow(ctx, x0 + 22, Y(now) + 10, x0 + 22, Y(now) + 36, C.ink, 2.2); }); }
  });
  var strip = K.board(one('.gp-strip'), function (ctx, W, H) { // each gap measured with its own range
    var mid = W / 2, R = W * 0.3, y = H * 0.42, h = H * 0.5; T.box(ctx, mid - R, y - h / 2, 2 * R, h, 5, '#ffe3a6', '#d99a1e', 1.6); line(ctx, [[0, y], [W, y]], T.THIN, 1.2); text(ctx, 'inside the range', mid, H - 3, { size: 12.5, align: 'center' }); text(ctx, 'outside', 2, H - 3, { size: 12.5 }); text(ctx, 'outside', W - 2, H - 3, { size: 12.5, align: 'right' });
    if (deck) mine.forEach(function (_, i) { if (i === turn && open < 1) return; var d = deck[i], c = (d.range.high + d.range.low) / 2, s = (d.next - c) / ((d.range.high - d.range.low) / 2); T.ball(ctx, K.clamp(mid + s * R, 9, W - 9), y + (i % 3 - 1) * h * 0.2, 7.5, inside(d) ? C.blueMark : C.redMark); });
  });

  // ---------- 3. the markets ----------
  var place = 'US', roll = 0, crowd = [], keys = Object.keys(M).filter(function (k) { return T.PLACE ? T.PLACE[k] : false; }).sort(function (a, b) { return M[b].files - M[a].files; }), WORTH = {
    US: 'The largest market, and the best one for twins. Whoever has to replace a fund finds a substitute here, and the range says how far the two may drift apart in a month.',
    EU: 'Many exchanges sell the same index several times, so close twins are nearly as good as in the US. The market itself moves with the US in the same month.',
    CA: 'It moves almost like the US, so it adds little diversity. Only a few funds are traded enough here, and their twins are further away than in the large markets.',
    CN: 'It moves least with the US, and its funds are further apart from each other. The range is nearly twice as wide as in the US, so a desk has to hold less. My strategy can’t sell short here.',
    KR: 'It has many funds, but only a few are traded enough, so the model can’t be judged here. My strategy can’t sell short in this market either.',
    AU: 'A small market that moves with the US. The range holds, but there are too few funds to say anything about the direction.',
    JP: 'It closes before New York does, so a part of the news arrives in the next month. Too little is traded in the files to judge the model.',
    HK: 'It moves with China (' + num(D.story.hongkong, 2) + ') even more than with the US. Too little is traded in the files to judge the model.',
    TW: 'It moves closely with the US. Too little is traded in the files to judge the model.',
    IN: 'The news from the US arrives there within the same month. Too little is traded in the files to judge the model.',
    IL: 'A small market, with too few months to compare it with the others. Too little is traded in the files to judge the model.'
  };
  one('.gp-places').innerHTML = keys.map(function (k) { return '<button type="button" data-place="' + k + '"' + (M[k].inside === undefined ? ' class="dim"' : '') + '>' + M[k].name + '</button>'; }).join('');
  var gR = P.slider('gp-risk', function (k) { return pc(k / 2000) + ' of all I have'; }, later);
  function choose(k) { place = k; roll = 0; crowd = []; visit(); if (!K.calm) stroll(); }
  function visit() {
    var m = M[place], ok = m.inside !== undefined, risk = gR() / 2000; all('.gp-places button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.place === place ? 'true' : 'false'); }); one('.gp-name').textContent = m.name; one('.gp-worth').innerHTML = WORTH[place] || '';
    var rows = [['Funds in the files, 2022', P.fmt(m.files)]]; if (m.same !== undefined) rows.push(['Moves with the US in the same month', num(m.same, 2)]); if (ok) rows.push(['Variance that ten twins take away', pc(m.removed, 0)], ['Range held (80% was promised)', pc(m.inside, 1)], ['Direction foreseen?', m.ic === null || m.ic === undefined ? 'too few funds' : 'no (' + num(m.ic, 2) + ', t ' + num(m.t, 1) + ')']);
    one('.gp-note-m').hidden = !ok; one('.gp-facts').innerHTML = rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join(''); one('.gp-size').hidden = !ok; one('.gp-pair').textContent = ok ? 'A month in the life of twenty funds' : 'Not enough is traded here to judge the model'; one('.gp-roam').hidden = !ok;
    if (ok) { var share = Math.min(1, risk / m.half); one('.gp-most').innerHTML = 'Then at most <strong>' + pc(share, share < 0.1 ? 1 : 0) + '</strong> of it goes into one typical pair here, because its range is ' + pc(m.half, 1) + ' to each side.'; } world.soon(); roam.size(); roam.soon();
  }
  one('.gp-places').addEventListener('click', function (e) { var b = e.target.closest('[data-place]'); if (b) choose(b.dataset.place); });
  var spots = [], world = K.board(one('.gp-world'), function (ctx, W, H) {
    var at = T.world(W, H); T.map(ctx, at); spots = keys.map(function (k) { var p = at(T.PLACE[k][0], T.PLACE[k][1]), r = Math.max(4, Math.sqrt(M[k].files) * at.s * 0.3 + 2), ok = M[k].inside !== undefined; if (k === place) { K.dot(ctx, p[0], p[1], r + 7, 'rgba(255,213,126,.75)'); } K.dot(ctx, p[0], p[1], r, ok ? C.blueMark : '#9fa3c4', '#fff', 2); return [k, p[0], p[1], r]; }); var me = spots.find(function (q) { return q[0] === place; }); K.dot(ctx, me[1], me[2], me[3], M[place].inside !== undefined ? C.blueMark : '#9fa3c4', '#fff', 2); T.tag(ctx, M[place].name, me[1], me[2] + me[3] + 40 > H ? me[2] - me[3] - 18 : me[2] + me[3] + 24, { size: 14, inside: W, fill: C.straw, color: '#d99a1e' });
  });
  var near = function (e) { var p = K.at(e.currentTarget, e), best = null, d = 26; spots.forEach(function (s) { var x = Math.hypot(s[1] - p[0], s[2] - p[1]) - s[3] * 0.6; if (x < d) { d = x; best = s[0]; } }); return best; };
  one('.gp-world').addEventListener('click', function (e) { var k = near(e); if (k) choose(k); }); one('.gp-world').addEventListener('pointermove', function (e) { e.currentTarget.style.cursor = near(e) ? 'pointer' : ''; });
  // twenty funds of this market. Each month they start at their twins, and after it eight of ten are still inside the band
  function deal20() { var n = Math.round(20 * M[place].inside + (Math.random() - 0.5) * 3); crowd = Array.from({ length: 20 }, function (_, i) { var ok = i < n, v = ok ? (Math.random() * 2 - 1) * Math.pow(Math.random(), 0.35) * 0.97 : (Math.random() < 0.5 ? -1 : 1) * (1.08 + 0.75 * Math.random() * Math.random()); return [v, Math.random(), ok]; }); }
  var roam = K.board(one('.gp-roam'), function (ctx, W, H) {
    var m = M[place]; if (m.inside === undefined) return; if (!crowd.length) deal20(); var slim = W < 480, sz = slim ? 12.5 : 14, big = 0.05, X = function (v) { return W / 2 + v / big * W / 2 * 0.96; }, y0 = 30, y1 = H - 26, a = m.half, u = K.calm ? 1 : K.ease(part(roll, 0.2, 2.2));
    [-0.04, -0.02, 0, 0.02, 0.04].forEach(function (v) { line(ctx, [[X(v), y0], [X(v), y1]], v ? T.THIN : C.ink, v ? 1 : 2.4); text(ctx, v ? signed(v, 0) : 'its twins', X(v), H - 8, { size: sz, align: 'center' }); }); T.box(ctx, X(-a), y0, X(a) - X(-a), y1 - y0, 5, 'rgba(255,213,126,.55)', '#d99a1e', 1.8); line(ctx, [[X(0), y0], [X(0), y1]], C.ink, 2.4);
    crowd.forEach(function (q, i) { var w = u < 1 ? 0.12 * a * Math.sin(roll * 9 + i * 1.7) * (1 - u) : 0; T.ball(ctx, K.clamp(X(q[0] * a * u + w), 7, W - 7), y0 + 9 + (y1 - y0 - 18) * ((i * 0.618) % 1), slim ? 5.5 : 6.5, u > 0.98 && !q[2] ? C.redMark : C.blueMark); }); if (u > 0.98) T.tag(ctx, crowd.filter(function (q) { return q[2]; }).length + ' of 20 inside', X(0), 14, { size: sz, fill: C.straw, color: '#d99a1e' });
  });
  var stroll = run(one('.gp-roam'), function () { return mode === 'market' && !K.calm; }, function (dt) { roll += dt; if (roll > 4.6) { roll = 0; deal20(); } roam.draw(); });

  // ---------- together ----------
  var wait = 0; function later() { if (!wait) wait = requestAnimationFrame(function () { wait = 0; show(); }); }
  function show() { if (mode === 'trade') { tell(); scene.soon(); play(); } else if (mode === 'guess') look(); else { visit(); if (!K.calm) stroll(); } }
  var boards = [scene, game, strip, world, roam], fit = function () { boards.forEach(function (b) { b.size(); }); };
  P.segmented(one('.kind'), function (v) { mode = v; ['trade', 'guess', 'market'].forEach(function (m) { one('.for-' + m).hidden = m !== v; }); fit(); show(); });
  if (K.calm) { clock = LEN[0]; one('.gp-hold-it').hidden = true; } deal(); P.fit(root, function () { fit(); if (!root.dataset.ready) { root.dataset.ready = '1'; show(); } });
})();
